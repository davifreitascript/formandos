
interface ProgressoArrecadacaoProps {
  meta: number
  arrecadado: number
  disponivel: number
  percentual: number
}

function formatarMoeda(valor: number) {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

export default function ProgressoArrecadacao({
  meta,
  arrecadado,
  disponivel,
  percentual,
}: ProgressoArrecadacaoProps) {
  const progresso = Math.min(100, Math.max(0, percentual))
  const restante = Math.max(0, meta - arrecadado)
  const metaAtingida = arrecadado >= meta

  return (
    <div className="mt-5 border-t border-[#e2dbcf] pt-4">

      <p className="text-xs uppercase tracking-widest text-[#686157]">
        Meta de arrecadação
      </p>

      <p className="mt-1 font-serif text-2xl text-[#201d19]">
        {formatarMoeda(meta)}
      </p>

      <div className="mt-4 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#686157]">
          {formatarMoeda(arrecadado)} arrecadados
        </span>

        <span className="text-sm font-semibold text-[#92743e]">
          {progresso.toLocaleString('pt-BR', {
            maximumFractionDigits: 2,
          })}%
        </span>
      </div>

      <div
        role="progressbar"
        aria-label="Progresso da arrecadação"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progresso}
        className="mt-2 h-2 overflow-hidden rounded-full bg-[#eae4d9]"
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            metaAtingida ? 'bg-[#64816a]' : 'bg-[#b99a60]'
          }`}
          style={{ width: `${progresso}%` }}
        />
      </div>

      {metaAtingida ? (
        <p className="mt-3 text-xs font-medium text-[#64816a]">
          Meta atingida!
        </p>
      ) : (
        <p className="mt-3 text-xs text-[#686157]">
          Faltam {formatarMoeda(restante)} para atingir a meta.
        </p>
      )}

      {!metaAtingida && disponivel < restante && (
        <p className="mt-2 text-xs text-[#92743e]">
          {disponivel > 0
            ? `Disponível para contribuir: ${formatarMoeda(disponivel)}`
            : 'Saldo temporariamente reservado.'}
        </p>
      )}

    </div>
  )
}