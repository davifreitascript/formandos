
import { Link } from 'react-router-dom'

function Footer() {
  return (
    <footer className="bg-[#171614] px-6 py-12 text-center text-white/40">
      <Link
        to="/"
        className="font-serif text-2xl tracking-[0.15em] text-[#c6a66a]"
      >
        FORMATURA.
      </Link>

      <p className="mt-4 text-[10px] uppercase tracking-[0.2em]">
        Uma conquista. Muitas histórias.
      </p>

      <div className="mt-7 flex flex-wrap justify-center gap-x-6 gap-y-3 text-xs">
        <Link to="/turma" className="transition hover:text-[#c6a66a]">
          A turma
        </Link>
        <Link to="/eventos" className="transition hover:text-[#c6a66a]">
          Eventos
        </Link>
        <Link to="/galeria" className="transition hover:text-[#c6a66a]">
          Galeria
        </Link>
        <Link to="/presentes" className="transition hover:text-[#c6a66a]">
          Presentes
        </Link>
      </div>

      <p className="mt-9 text-xs">
        © {new Date().getFullYear()} — Todos os direitos reservados.
      </p>
    </footer>
  )
}

export default Footer