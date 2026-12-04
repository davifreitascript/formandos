import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(
  supabaseUrl,
  supabaseKey
)

export async function testarConexao() {
  const { error } = await supabase
    .from('formandos')
    .select('id')
    .limit(1)

  if (error) {
    console.error('Erro na conexão:', error.message)
    return false
  }

  console.log('Supabase conectado com sucesso!')
  return true
}