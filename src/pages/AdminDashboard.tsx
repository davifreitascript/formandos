
import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

interface DashboardCounts {
  formandos: number
  eventos: number
  convidados: number
  convites: number
}

interface LinkCadastro {
  id: string
  created_at: string
  expira_em: string
  usado_em: string | null
}

export default function AdminDashboard() {
  const { signOut } = useAuth()
  const navigate = useNavigate()

  const [counts, setCounts] = useState<DashboardCounts>({
    formandos: 0,
    eventos: 0,
    convidados: 0,
    convites: 0,
  })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [gerandoLink, setGerandoLink] = useState(false)
  const [linkGerado, setLinkGerado] = useState('')
  const [erroLink, setErroLink] = useState('')

  const [linksCadastro, setLinksCadastro] = useState<LinkCadastro[]>([])
  const [loadingLinks, setLoadingLinks] = useState(true)

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true)
      setError('')

      const [formandos, eventos, convidados, convites] =
        await Promise.all([
          supabase.from('formandos').select('*', {
            count: 'exact',
            head: true,
          }),
          supabase.from('eventos').select('*', {
            count: 'exact',
            head: true,
          }),
          supabase.from('convidados').select('*', {
            count: 'exact',
            head: true,
          }),
          supabase.from('convites').select('*', {
            count: 'exact',
            head: true,
          }),
        ])

      const results = [formandos, eventos, convidados, convites]

      if (results.some((result) => result.error)) {
        setError('Não foi possível carregar os indicadores.')
        setLoading(false)
        return
      }

      setCounts({
        formandos: formandos.count ?? 0,
        eventos: eventos.count ?? 0,
        convidados: convidados.count ?? 0,
        convites: convites.count ?? 0,
      })

      setLoading(false)
    }

    loadDashboard()
  }, [])

  async function loadLinksCadastro() {
    setLoadingLinks(true)

    const { data, error } = await supabase
      .from('links_cadastro_formandos')
      .select('id, created_at, expira_em, usado_em')
      .order('created_at', { ascending: false })
      .limit(20)

    if (error) {
      console.error('Erro ao carregar links:', error)
    } else {
      setLinksCadastro(data ?? [])
    }

    setLoadingLinks(false)
  }

  useEffect(() => {
    loadLinksCadastro()
  }, [])

  async function handleLogout() {
    try {
      await signOut()
      navigate('/admin/login', { replace: true })
    } catch {
      setError('Não foi possível encerrar a sessão.')
    }
  }

  async function handleGerarLink() {
    setGerandoLink(true)
    setErroLink('')
    setLinkGerado('')

    try {
      const { data, error } = await supabase.functions.invoke(
        'gerar-link-cadastro',
        {
          body: {},
        }
      )

      if (error) {
        throw error
      }

      if (!data?.token) {
        throw new Error('A função não retornou um token válido.')
      }

      const link = `${window.location.origin}/cadastro-formando/${data.token}`

      setLinkGerado(link)
      await loadLinksCadastro()
    } catch (error) {
      console.error('Erro ao gerar link:', error)
      setErroLink(
        'Não foi possível gerar o link. Verifique sua sessão e tente novamente.'
      )
    } finally {
      setGerandoLink(false)
    }
  }

  async function handleCopiarLink() {
    try {
      await navigator.clipboard.writeText(linkGerado)
    } catch {
      setErroLink('Não foi possível copiar o link automaticamente.')
    }
  }

  const cards = [
    { label: 'Formandos', value: counts.formandos },
    { label: 'Eventos', value: counts.eventos },
    { label: 'Convidados', value: counts.convidados },
    { label: 'Convites emitidos', value: counts.convites },
  ]

  return (
    <div className="min-h-screen bg-[#111111] text-white flex">

      <aside className="w-64 bg-[#181818] border-r border-[#c5a46d]/20 p-6 hidden md:flex flex-col">
        <div className="mb-12">
          <p className="text-[#c5a46d] uppercase tracking-[0.3em] text-xs">
            Administração
          </p>
          <h1 className="text-2xl font-serif mt-3">
            Formatura
          </h1>
        </div>

        <nav className="space-y-4 text-sm">
          <p className="text-[#c5a46d]">Visão geral</p>
          <Link
            to="/admin/formandos"
            className="text-gray-400 hover:text-[#c5a46d] transition"
          >
            Formandos
          </Link>
          <p className="text-gray-400">Eventos</p>
          <p className="text-gray-400">Convidados</p>
          <p className="text-gray-400">Convites</p>
          <p className="text-gray-400">Confirmações</p>
          <p className="text-gray-400">Lista de presentes</p>
        </nav>

        <div className="mt-auto">
          <button
            onClick={handleLogout}
            className="text-gray-400 hover:text-[#c5a46d] text-sm"
          >
            Sair da administração
          </button>
        </div>
      </aside>

      <main className="flex-1 p-6 md:p-10">

        <header className="flex flex-wrap justify-between items-center gap-4 mb-12">
          <div>
            <p className="text-[#c5a46d] text-xs uppercase tracking-widest">
              Painel administrativo
            </p>
            <h2 className="text-3xl font-serif mt-2">
              Visão geral
            </h2>
          </div>

          <button
            onClick={handleLogout}
            className="md:hidden text-sm text-[#c5a46d]"
          >
            Sair
          </button>
        </header>

        {error && (
          <p className="text-red-400 mb-6">{error}</p>
        )}

        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">

          {cards.map((card) => (
            <div
              key={card.label}
              className="bg-[#1b1b1b] border border-[#c5a46d]/20 p-6 rounded-sm"
            >
              <p className="text-gray-400 text-sm">
                {card.label}
              </p>

              <p className="text-[#c5a46d] text-4xl font-serif mt-4">
                {loading ? '...' : card.value}
              </p>
            </div>
          ))}

        </section>

        <section className="mt-10 border border-[#c5a46d]/20 bg-[#181818] p-6">
          <h3 className="text-xl font-serif mb-6">
            Histórico de links de cadastro
          </h3>

          {loadingLinks ? (
            <p className="text-gray-400 text-sm">
              Carregando histórico...
            </p>
          ) : linksCadastro.length === 0 ? (
            <p className="text-gray-400 text-sm">
              Nenhum link foi gerado ainda.
            </p>
          ) : (
            <div className="space-y-4">
              {linksCadastro.map((link) => {
                const expirado = new Date(link.expira_em) <= new Date()

                const status = link.usado_em
                  ? 'Utilizado'
                  : expirado
                    ? 'Expirado'
                    : 'Disponível'

                const statusColor = link.usado_em
                  ? 'text-blue-400'
                  : expirado
                    ? 'text-red-400'
                    : 'text-green-400'

                return (
                  <div
                    key={link.id}
                    className="border-b border-[#c5a46d]/10 pb-4 last:border-0"
                  >
                    <div className="flex flex-wrap justify-between gap-3">
                      <div>
                        <p className="text-gray-300 text-sm">
                          Gerado em: {new Date(link.created_at).toLocaleString('pt-BR')}
                        </p>

                        <p className="text-gray-400 text-sm mt-1">
                          Expira em: {new Date(link.expira_em).toLocaleString('pt-BR')}
                        </p>

                        {link.usado_em && (
                          <p className="text-gray-400 text-sm mt-1">
                            Utilizado em: {new Date(link.usado_em).toLocaleString('pt-BR')}
                          </p>
                        )}
                      </div>

                      <span className={`text-sm font-medium ${statusColor}`}>
                        {status}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section className="mt-10 border border-[#c5a46d]/20 bg-[#181818] p-6">
          <h3 className="text-xl font-serif mb-3">
            Cadastro individual de formandos
          </h3>

          <p className="text-gray-400 text-sm leading-7 mb-6">
            Gere um link exclusivo para que um formando preencha
            seus próprios dados e envie sua fotografia.
            O link expira em 7 dias e só pode ser utilizado uma vez.
          </p>

          <button
            onClick={handleGerarLink}
            disabled={gerandoLink}
            className="bg-[#c5a46d] text-[#111111] px-6 py-3 text-sm font-medium hover:bg-[#d6b982] transition disabled:opacity-50"
          >
            {gerandoLink ? 'Gerando link...' : 'Gerar link de cadastro'}
          </button>

          {erroLink && (
            <p className="text-red-400 text-sm mt-4">
              {erroLink}
            </p>
          )}

          {linkGerado && (
            <div className="mt-6 border border-[#c5a46d]/30 p-5">
              <p className="text-[#c5a46d] text-sm mb-3">
                Link gerado com sucesso
              </p>

              <p className="text-gray-300 text-sm break-all mb-5">
                {linkGerado}
              </p>

              <button
                onClick={handleCopiarLink}
                className="border border-[#c5a46d] text-[#c5a46d] px-5 py-2 text-sm hover:bg-[#c5a46d]/10 transition"
              >
                Copiar link
              </button>
            </div>
          )}
        </section>

        <section className="mt-10 border border-[#c5a46d]/20 bg-[#181818] p-6">
          <h3 className="text-xl font-serif mb-3">
            Bem-vindo à administração
          </h3>

          <p className="text-gray-400 text-sm leading-7">
            Aqui você poderá administrar os formandos, organizar
            os eventos, controlar os convidados, acompanhar os
            convites e gerenciar as contribuições da formatura.
          </p>
        </section>

      </main>
    </div>
  )
}