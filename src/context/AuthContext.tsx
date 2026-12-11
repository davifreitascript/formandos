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
  signInWithGoogle: (area: 'admin' | 'formando') => Promise<void>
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
  const [adminVerificadoId, setAdminVerificadoId] =
    useState<string | null>(null)

  const [formandoVerificadoId, setFormandoVerificadoId] =
    useState<string | null>(null)

  const usuarioId = session?.user.id ?? null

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
      setIsAdmin(false)
      setAdminVerificadoId(null)

      if (!usuarioId) {
        setAdminLoading(false)
        return
      }

      setAdminLoading(true)

      const { data, error } = await supabase.rpc('is_admin')

      if (!active) return

      if (error) {
        console.error(
          'Erro ao verificar administrador:',
          error.message
        )
      }

      setIsAdmin(!error && data === true)
      setAdminVerificadoId(usuarioId)
      setAdminLoading(false)
    }

    checkAdmin()

    return () => {
      active = false
    }
  }, [usuarioId])

  useEffect(() => {
    let active = true

    async function checkFormando() {
      setIsFormando(false)
      setFormandoId(null)
      setFormandoVerificadoId(null)

      if (!usuarioId) {
        setFormandoLoading(false)
        return
      }

      setFormandoLoading(true)

      try {
        const { data, error } = await supabase
          .from('formandos')
          .select('id')
          .eq('auth_user_id', usuarioId)
          .maybeSingle()

        if (!active) return

        if (error) {
          throw error
        }

        if (data) {
          setIsFormando(true)
          setFormandoId(data.id)
        }
      } catch (error) {
        if (!active) return

        console.error('Erro ao verificar formando:', error)

        setIsFormando(false)
        setFormandoId(null)
      } finally {
        if (active) {
          setFormandoVerificadoId(usuarioId)
          setFormandoLoading(false)
        }
      }
    }

    checkFormando()

    return () => {
      active = false
    }
  }, [usuarioId])

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      throw error
    }
  }

  async function signInWithGoogle(area: 'admin' | 'formando') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/${area}/login`,
        queryParams: {
          prompt: 'select_account',
        },
      },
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

        isAdmin:
          !!usuarioId &&
          adminVerificadoId === usuarioId &&
          isAdmin,

        adminLoading:
          loading ||
          adminLoading ||
          adminVerificadoId !== usuarioId,

        isFormando:
          !!usuarioId &&
          formandoVerificadoId === usuarioId &&
          isFormando,

        formandoId:
          usuarioId && formandoVerificadoId === usuarioId
            ? formandoId
            : null,

        formandoLoading:
          loading ||
          formandoLoading ||
          formandoVerificadoId !== usuarioId,

        signIn,
        signInWithGoogle,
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