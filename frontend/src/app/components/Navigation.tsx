import { useNavigate } from 'react-router';

export function Navigation() {
  const navigate = useNavigate();

  return (
    <nav className="border-b border-gray-100 bg-white/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 py-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 cursor-pointer hover:opacity-85 transition-opacity"
          >
            <div className="w-8 h-8 bg-[#1E3A8A] rounded flex items-center justify-center">
              <img src="/logo-512.png" alt="DataLense logo" className="h-8 w-8" />
            </div>
            <span className="text-xl font-semibold text-[#1E3A8A]">DataLense</span>
          </button>

          {/* <div className="hidden md:flex items-center gap-8">
            <a href="#platform" className="text-sm text-gray-600 hover:text-[#1E3A8A] transition-colors">Platform</a>
            <a href="#solutions" className="text-sm text-gray-600 hover:text-[#1E3A8A] transition-colors">Solutions</a>
            <a href="#pricing" className="text-sm text-gray-600 hover:text-[#1E3A8A] transition-colors">Pricing</a>
            <a href="#docs" className="text-sm text-gray-600 hover:text-[#1E3A8A] transition-colors">Docs</a>
          </div> */}

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('/workspace')}
              className="text-sm text-gray-600 hover:text-[#1E3A8A] transition-colors cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => navigate('/workspace')}
              className="px-4 py-2 bg-[#3B82F6] text-white text-sm rounded hover:bg-[#1E3A8A] transition-colors cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
