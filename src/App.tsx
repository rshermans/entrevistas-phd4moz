import { BrowserRouter as Router, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import Schedule from './pages/Schedule';
import AdminDashboard from './pages/AdminDashboard';
import InterviewDetail from './pages/InterviewDetail';
import Login from './pages/Login';
import { Calendar, LayoutDashboard, LogOut } from 'lucide-react';

function Navigation() {
  const location = useLocation();
  const navigate = useNavigate();
  const hasToken = !!localStorage.getItem('adminToken');

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    navigate('/login');
  };

  return (
    <nav className="bg-white border-b border-stone-200 sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex">
            <div className="flex-shrink-0 flex items-center">
              <Link to="/" className="text-xl font-bold tracking-tight text-emerald-700">PhD4Moz</Link>
            </div>
            {hasToken && (
              <div className="hidden sm:ml-6 sm:flex sm:space-x-8">
                <Link
                  to="/admin"
                  className="border-transparent text-stone-500 hover:border-emerald-500 hover:text-emerald-700 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4 mr-2" />
                  Dashboard
                </Link>
              </div>
            )}
          </div>
          <div className="flex items-center">
            {!hasToken ? (
              <Link
                to="/login"
                className="text-stone-300 hover:text-stone-500 text-xs font-medium transition-colors"
                title="Acesso Restrito"
              >
                Admin
              </Link>
            ) : (
              <button
                onClick={handleLogout}
                className="text-stone-500 hover:text-stone-700 inline-flex items-center text-sm font-medium transition-colors"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Sair
              </button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

export default function App() {
  return (
    <Router>
      <div className="min-h-screen bg-stone-50 text-stone-900 font-sans">
        <Navigation />
        <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <Routes>
            <Route path="/" element={<Schedule />} />
            <Route path="/login" element={<Login />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/interview/:id" element={<InterviewDetail />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}
