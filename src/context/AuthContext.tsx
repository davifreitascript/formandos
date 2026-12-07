
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

interface AuthContextType {
  session: Session | null
  loading: boolean
  isAdmin: boolean
  adminLoading: boolean
  isFormando: boolean
  formandoId: string | null
  formandoLoading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  const [isAdmin, setIsAdmin] = useState(false)
  const [adminLoading, setAdminLoading] = useState(true)

  const [isFormando, setIsFormando] = useState(false)
  const [formandoId, setFormandoId] = useState<string | null>(null)
  const [formandoLoading, setFormandoLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession()

      if (!mounted) return

      if (error) {
        console.error('Erro ao recuperar sessão:', error.message)
      }

      setSession(data.session)
      setLoading(false)
    }

    loadSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      setLoading(false)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let active = true

    async function checkAdmin() {
      if (!session) {
        setIsAdmin(false)
        setAdminLoading(false)
        return
      }

      setAdminLoading(true)

      const { data, error } = await supabase.rpc('is_admin')

      if (!active) return

      if (error) {
        console.error('Erro ao verificar administrador:', error.message)
        setIsAdmin(false)
      } else {
        setIsAdmin(data === true)
      }

      setAdminLoading(false)
    }

    checkAdmin()

    return () => {
      active = false
    }
  }, [session])

  useEffect(() => {
    let active = true

    async function checkFormando() {
      if (!session) {
        setIsFormando(false)
        setFormandoId(null)
        setFormandoLoading(false)
        return
      }

      setFormandoLoading(true)

      const { data, error } = await supabase
        .from('formandos')
        .select('id')
        .eq('auth_user_id', session.user.id)
        .maybeSingle()

      if (!active) return

      if (error) {
        console.error('Erro ao verificar formando:', error.message)
        setIsFormando(false)
        setFormandoId(null)
      } else if (data) {
        setIsFormando(true)
        setFormandoId(data.id)
      } else {
        setIsFormando(false)
        setFormandoId(null)
      }

      setFormandoLoading(false)
    }

    checkFormando()

    return () => {
      active = false
    }
  }, [session])

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      throw error
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      throw error
    }
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        isAdmin,
        adminLoading,
        isFormando,
        formandoId,
        formandoLoading,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider')
  }

  return context
}