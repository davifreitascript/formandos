export interface ContribuicaoPix {
  contribuicao_id: string
  ambiente: 'teste' | 'producao'
  status: 'aguardando_pagamento'
  valor: string
  qr_code: string
  qr_code_base64: string | null
  pix_expira_em: string
}