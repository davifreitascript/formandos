
import { useState } from 'react'

interface PagamentoPixProps {
  valor: number
  qrCode: string
  qrCodeBase64: string
}

function PagamentoPix({
  valor,
  qrCode,
  qrCodeBase64,
}: PagamentoPixProps) {
  const [copiado, setCopiado] = useState(false)
  const [erro, setErro] = useState('')

  async function copiarPix() {
    try {
      await navigator.clipboard.writeText(qrCode)
      setCopiado(true)
      setErro('')
    } catch {
      setErro('Não foi possível copiar o código Pix.')
    }
  }

  return (
    <section className="mx-auto w-full max-w-md rounded-2xl border border-[#ded8cd] bg-white p-6 text-center shadow-sm sm:p-8">

      <span className="text-xs uppercase tracking-[0.2em] text-[#a68a54]">
        Pagamento via Pix
      </span>

      <h2 className="mt-3 text-2xl font-semibold text-[#201e1a]">
        Finalize sua contribuição
      </h2>

      <p className="mt-5 text-sm text-gray-500">
        Valor da contribuição
      </p>

      <p className="mt-1 text-4xl font-semibold text-[#201e1a]">
        {valor.toLocaleString('pt-BR', {
          style: 'currency',
          currency: 'BRL',
        })}
      </p>

      {qrCodeBase64 && (
        <div className="mx-auto my-6 w-full max-w-[240px] rounded-xl border border-gray-200 bg-white p-3">
          <img
            src={`data:image/png;base64,${qrCodeBase64}`}
            alt="QR Code para pagamento via Pix"
            className="h-auto w-full"
          />
        </div>
      )}

      <p className="my-4 text-sm leading-relaxed text-gray-500">
        Abra o aplicativo do seu banco e escaneie
        o QR Code ou utilize o Pix Copia e Cola.
      </p>

      <div className="rounded-lg border border-gray-200 bg-[#f5f1e9] p-3">
        <p className="truncate text-xs text-gray-600">
          {qrCode}
        </p>
      </div>

      <button
        type="button"
        onClick={copiarPix}
        disabled={!qrCode}
        className="mt-3 w-full rounded-lg bg-[#201e1a] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#38342d] disabled:opacity-50"
      >
        {copiado ? 'Código copiado!' : 'Copiar código Pix'}
      </button>

      {erro && (
        <p className="mt-3 text-sm text-red-600">
          {erro}
        </p>
      )}

      <div className="mt-6 flex items-center justify-center gap-2">
        <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />

        <p className="text-sm text-amber-700">
          Aguardando pagamento
        </p>
      </div>

    </section>
  )
}

export default PagamentoPix
