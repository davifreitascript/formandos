
import { useEffect, useState, type SyntheticEvent, type ChangeEvent } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'

function CadastroFormando() {
  const { token } = useParams()

  const [nome, setNome] = useState('')
  const [curso, setCurso] = useState('')
  const [email, setEmail] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [foto, setFoto] = useState<File | null>(null)
  const [fotoPreview, setFotoPreview] = useState('')
  const [aviso, setAviso] = useState('')
  const [validando, setValidando] = useState(true)
  const [linkValido, setLinkValido] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [concluido, setConcluido] = useState(false)

  useEffect(() => {
    let ativo = true

    async function validarLink() {
      if (!token) {
        setLinkValido(false)
        setValidando(false)
        return
      }

      try {
        const { data, error } = await supabase.functions.invoke(
          'validar-link-cadastro',
          {
            body: { token },
          },
        )

        if (error) throw error

        if (ativo) {
          setLinkValido(data?.valido === true)

          if (data?.valido !== true) {
            setAviso('Este link é inválido, expirou ou já foi utilizado.')
          }
        }
      } catch (error) {
        console.error('Erro ao validar link:', error)

        if (ativo) {
          setLinkValido(false)
          setAviso('Não foi possível validar seu link. Tente novamente.')
        }
      } finally {
        if (ativo) setValidando(false)
      }
    }

    validarLink()

    return () => {
      ativo = false
    }
  }, [token])

  function handleFoto(event: ChangeEvent<HTMLInputElement>) {
    const arquivo = event.target.files?.[0]

    if (!arquivo) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) {
      setAviso('Utilize uma imagem JPG, PNG ou WebP.')
      event.target.value = ''
      return
    }

    if (arquivo.size > 5 * 1024 * 1024) {
      setAviso('A imagem deve ter no máximo 5 MB.')
      event.target.value = ''
      return
    }

    if (fotoPreview) URL.revokeObjectURL(fotoPreview)

    setFoto(arquivo)
    setFotoPreview(URL.createObjectURL(arquivo))
    setAviso('')
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!token || !linkValido) {
      setAviso('Link de cadastro inválido.')
      return
    }

    if (!email.trim()) {
      setAviso('Informe seu endereço de e-mail.')
      return
    }

    if (!foto) {
      setAviso('Envie uma fotografia para continuar.')
      return
    }

    setEnviando(true)
    setAviso('')

    try {
      const formData = new FormData()

      formData.append('token', token)
      formData.append('nome', nome.trim())
      formData.append('curso', curso.trim())
      formData.append('email', email.trim().toLowerCase())
      formData.append('mensagem', mensagem.trim())
      formData.append('foto', foto)

      const { data, error } = await supabase.functions.invoke(
        'finalizar-cadastro-formando',
        {
          body: formData,
        },
      )

      if (error) throw error

      if (!data?.sucesso) {
        throw new Error(data?.erro || 'Não foi possível concluir o cadastro.')
      }

      setConcluido(true)
      setLinkValido(false)
    } catch (error) {
      console.error('Erro ao enviar cadastro:', error)

      setAviso(
        error instanceof Error
          ? error.message
          : 'Ocorreu um erro ao enviar seu cadastro.',
      )
    } finally {
      setEnviando(false)
    }
  }

  if (validando) {
    return (
      <main className="min-h-screen bg-[#f5f1e9] flex items-center justify-center px-6">
        <p className="text-sm text-[#686157]">Validando seu link...</p>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#f5f1e9] px-6 py-16 lg:py-24">
      <div className="mx-auto max-w-3xl">
        <div className="mb-12 text-center">
          <p className="text-xs uppercase tracking-[0.3em] text-[#a1844f]">
            Faça parte dessa história
          </p>

          <h1 className="mt-5 font-serif text-4xl text-[#201d19] sm:text-5xl">
            Seu momento, sua história.
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-[#686157]">
            Preencha seus dados e compartilhe um pouco da sua trajetória
            para fazer parte da nossa celebração.
          </p>
        </div>

        {concluido ? (
          <div className="border border-[#e2dbcf] bg-white p-10 text-center shadow-sm">
            <h2 className="font-serif text-3xl text-[#201d19]">
              Cadastro recebido!
            </h2>

            <p className="mt-5 text-sm leading-7 text-[#686157]">
              Seus dados foram enviados com sucesso. Enviaremos um convite
              para o endereço de e-mail informado, onde você poderá definir
              sua senha de acesso à plataforma.
            </p>

            <p className="mt-4 text-sm leading-7 text-[#686157]">
              Caso não encontre o convite, verifique também sua caixa de spam.
            </p>
          </div>
        ) : !linkValido ? (
          <div className="border border-[#e2dbcf] bg-white p-10 text-center shadow-sm">
            <h2 className="font-serif text-2xl text-[#201d19]">
              Link indisponível
            </h2>

            <p className="mt-4 text-sm leading-7 text-[#686157]">
              {aviso || 'Este link não pode ser utilizado.'}
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="border border-[#e2dbcf] bg-white p-6 shadow-sm sm:p-10"
          >
            <div className="mb-9 border-b border-[#e9e3d9] pb-6">
              <h2 className="font-serif text-2xl text-[#201d19]">
                Dados pessoais
              </h2>

              <p className="mt-2 text-xs text-[#8b8377]">
                Preencha as informações solicitadas.
              </p>
            </div>

            <div className="space-y-7">
              <div>
                <label
                  htmlFor="nome"
                  className="mb-2 block text-xs uppercase tracking-[0.15em] text-[#686157]"
                >
                  Nome completo
                </label>

                <input
                  id="nome"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={nome}
                  onChange={(event) => setNome(event.target.value)}
                  placeholder="Digite seu nome completo"
                  className="w-full border border-[#d8d0c2] bg-[#fdfcf9] px-5 py-4 text-sm outline-none transition focus:border-[#a1844f]"
                />
              </div>

              <div>
                <label
                  htmlFor="curso"
                  className="mb-2 block text-xs uppercase tracking-[0.15em] text-[#686157]"
                >
                  Curso
                </label>

                <input
                  id="curso"
                  type="text"
                  required
                  minLength={2}
                  maxLength={150}
                  value={curso}
                  onChange={(event) => setCurso(event.target.value)}
                  placeholder="Digite o nome do seu curso"
                  className="w-full border border-[#d8d0c2] bg-[#fdfcf9] px-5 py-4 text-sm outline-none transition focus:border-[#a1844f]"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-xs uppercase tracking-[0.15em] text-[#686157]"
                >
                  E-mail de acesso
                </label>

                <input
                  id="email"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Digite seu melhor endereço de e-mail"
                  className="w-full border border-[#d8d0c2] bg-[#fdfcf9] px-5 py-4 text-sm outline-none transition focus:border-[#a1844f]"
                />

                <p className="mt-2 text-xs leading-6 text-[#8b8377]">
                  Você receberá neste endereço o convite para criar sua senha
                  e acessar sua conta.
                </p>
              </div>

              <div>
                <label
                  htmlFor="mensagem"
                  className="mb-2 block text-xs uppercase tracking-[0.15em] text-[#686157]"
                >
                  Sua mensagem
                </label>

                <textarea
                  id="mensagem"
                  rows={5}
                  maxLength={500}
                  value={mensagem}
                  onChange={(event) => setMensagem(event.target.value)}
                  placeholder="Compartilhe uma mensagem sobre sua trajetória..."
                  className="w-full resize-y border border-[#d8d0c2] bg-[#fdfcf9] px-5 py-4 text-sm outline-none transition focus:border-[#a1844f]"
                />

                <p className="mt-2 text-right text-xs text-[#a49c90]">
                  {mensagem.length}/500 caracteres
                </p>
              </div>

              <div>
                <label
                  htmlFor="foto"
                  className="mb-3 block text-xs uppercase tracking-[0.15em] text-[#686157]"
                >
                  Sua fotografia
                </label>

                <div className="border border-dashed border-[#c6a66a] bg-[#fdfcf9] p-6 text-center">
                  {fotoPreview ? (
                    <img
                      src={fotoPreview}
                      alt="Prévia da fotografia selecionada"
                      className="mx-auto mb-5 h-48 w-40 object-cover"
                    />
                  ) : (
                    <div className="mb-4 flex justify-center">
                      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#eee7db] font-serif text-2xl text-[#a1844f]">
                        +
                      </div>
                    </div>
                  )}

                  <p className="text-sm text-[#201d19]">
                    {foto ? foto.name : 'Selecione uma fotografia'}
                  </p>

                  <p className="mt-2 text-xs text-[#8b8377]">
                    JPG, PNG ou WebP, até 5 MB.
                  </p>

                  <label
                    htmlFor="foto"
                    className="mt-5 inline-block cursor-pointer border border-[#a1844f] px-6 py-3 text-xs uppercase tracking-[0.12em] text-[#201d19] transition hover:bg-[#a1844f] hover:text-white"
                  >
                    Escolher fotografia
                  </label>

                  <input
                    id="foto"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFoto}
                    className="hidden"
                  />
                </div>
              </div>

              {aviso && (
                <div
                  role="alert"
                  className="border border-[#c6a66a]/50 bg-[#f5f1e9] p-4 text-sm leading-6 text-[#686157]"
                >
                  {aviso}
                </div>
              )}

              <button
                type="submit"
                disabled={enviando}
                className="w-full bg-[#201e1a] px-8 py-5 text-xs uppercase tracking-[0.18em] text-white transition hover:bg-[#a1844f] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {enviando ? 'Enviando cadastro...' : 'Enviar meu cadastro'}
              </button>

              <p className="text-center text-xs leading-6 text-[#a49c90]">
                Confira suas informações antes de enviar.
              </p>
            </div>
          </form>
        )}

        <p className="mt-8 text-center font-serif text-lg tracking-[0.12em] text-[#a1844f]">
          FORMATURA.
        </p>
      </div>
    </main>
  )
}

export default CadastroFormando