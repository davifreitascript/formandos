
export interface Formando {
  id: number
  nome: string
  curso: string
  mensagem: string
  foto: string
}

export const formandos: Formando[] = [
  {
    id: 1,
    nome: 'Nome do formando',
    curso: 'Nome do curso',
    mensagem: 'Uma jornada de dedicação que ficará para sempre na memória.',
    foto: '',
  },
  {
    id: 2,
    nome: 'Nome do formando',
    curso: 'Nome do curso',
    mensagem: 'Cada desafio fez parte da construção deste sonho.',
    foto: '',
  },
  {
    id: 3,
    nome: 'Nome do formando',
    curso: 'Nome do curso',
    mensagem: 'O fim de uma etapa é o começo de novas possibilidades.',
    foto: '',
  },
  {
    id: 4,
    nome: 'Nome do formando',
    curso: 'Nome do curso',
    mensagem: 'Uma conquista construída com esforço e determinação.',
    foto: '',
  },
]