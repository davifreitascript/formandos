
import { useEffect, useState, type SyntheticEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function AdminLogin() {
  const { signIn, isAdmin } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      await signIn(email, password)

      navigate('/admin', { replace: true })
    } catch {
      setError('E-mail ou senha inválidos.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
  if (isAdmin) {
    navigate('/admin', { replace: true })
  }
}, [isAdmin, navigate])

  return (
    <main className="min-h-screen bg-[#111111] flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">

        <div className="text-center mb-10">
          <p className="text-[#c5a46d] uppercase tracking-[0.35em] text-xs mb-4">
            Administração
          </p>

          <h1 className="text-white text-4xl font-serif mb-3">
            Área restrita
          </h1>

          <p className="text-gray-400 text-sm">
            Acesse sua conta para administrar a formatura.
          </p>
        </div>

        <div className="border border-[#c5a46d]/30 rounded-sm p-8 bg-[#181818]">

          <form onSubmit={handleSubmit} className="space-y-6">

            <div>
              <label className="block text-gray-300 text-sm mb-2">
                E-mail
              </label>

              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full bg-[#222222] border border-gray-700 text-white px-4 py-3 outline-none focus:border-[#c5a46d]"
                placeholder="Seu e-mail"
              />
            </div>

            <div>
              <label className="block text-gray-300 text-sm mb-2">
                Senha
              </label>

              <input
                type="password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full bg-[#222222] border border-gray-700 text-white px-4 py-3 outline-none focus:border-[#c5a46d]"
                placeholder="Sua senha"
              />
            </div>

            {error && (
              <p className="text-red-400 text-sm">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#c5a46d] text-[#111111] py-3 uppercase tracking-widest text-sm font-semibold hover:bg-[#d7ba85] transition disabled:opacity-50"
            >
              {loading ? 'Entrando...' : 'Entrar'}
            </button>

          </form>
        </div>

        <div className="text-center mt-8">
          <Link
            to="/"
            className="text-gray-400 text-sm hover:text-[#c5a46d] transition"
          >
            Voltar ao site
          </Link>
        </div>

      </div>
    </main>
  )
}