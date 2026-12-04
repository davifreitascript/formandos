
import { Outlet } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'

function Layout() {
  return (
    <div className="min-h-screen">
      <Header />

      <div className="pt-[76px]">
        <Outlet />
      </div>

      <Footer />
    </div>
  )
}

export default Layout