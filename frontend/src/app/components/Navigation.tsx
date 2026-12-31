import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Briefcase, ChevronDown, Code2, Crosshair, FileSpreadsheet, FileStack, FileText, Gamepad2, Globe, Laptop, LayoutDashboard, LogOut, Rocket, Sigma } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { useAuth } from './auth';

export function Navigation() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [productOpen, setProductOpen] = useState(false);
  const [rndOpen, setRndOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const rndDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setProductOpen(false);
      }
      if (
        rndDropdownRef.current &&
        !rndDropdownRef.current.contains(event.target as Node)
      ) {
        setRndOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProductOpen(false);
        setRndOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <nav className="border-b border-gray-100 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 backdrop-blur-sm sticky top-0 z-50 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-6 py-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 cursor-pointer hover:opacity-85 transition-opacity"
          >
            <div className="w-8 h-8 bg-[#1E3A8A] rounded flex items-center justify-center">
              <img src={`${import.meta.env.BASE_URL}logo-512.png`} alt="DataLense logo" className="h-8 w-8" />
            </div>
            <span className="text-xl font-semibold text-[#1E3A8A] dark:text-white">DataLense</span>
          </button>

          {/* Product Dropdown */}
          <div className="flex items-center gap-8">
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setRndOpen(false);
                  setProductOpen((prev) => !prev);
                }}
                aria-expanded={productOpen}
                aria-haspopup="menu"
                className="flex items-center gap-1 text-sm font-medium text-gray-700 dark:text-slate-200 hover:text-[#1E3A8A] dark:hover:text-blue-400 transition-colors cursor-pointer py-1"
              >
                <span>Product</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    productOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {productOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-full mt-2 w-[260px] bg-white dark:bg-slate-900 rounded-lg border border-gray-200 dark:border-slate-700 shadow-[0_12px_32px_rgba(15,23,42,0.16)] p-2 z-50"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProductOpen(false);
                      navigate('/workspace');
                    }}
                    className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-md bg-[#EFF6FF] dark:bg-blue-950/60 text-[#1E3A8A] dark:text-blue-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <LayoutDashboard className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                        DataLense Workspace
                      </div>
                      <div className="text-[11.5px] text-gray-500 dark:text-slate-400">
                        Connect data and build dashboards
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProductOpen(false);
                      navigate('/pdf-converters');
                    }}
                    className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-md bg-[#FDECEC] dark:bg-red-950/60 text-[#E5322D] dark:text-red-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <FileStack className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                        PDF Converters
                      </div>
                      <div className="text-[11.5px] text-gray-500 dark:text-slate-400">
                        Merge and organize PDFs in browser
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProductOpen(false);
                      navigate('/jupyter-lab');
                    }}
                    className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-md bg-[#FFF3EB] dark:bg-orange-950/60 text-[#F37626] dark:text-orange-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Code2 className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                        JupyterLab
                      </div>
                      <div className="text-[11.5px] text-gray-500 dark:text-slate-400">
                        Run Python notebooks in browser
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProductOpen(false);
                      navigate('/excel-editor');
                    }}
                    className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-md bg-[#E8F3EC] dark:bg-emerald-950/60 text-[#217346] dark:text-emerald-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <FileSpreadsheet className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                        Excel Editor
                      </div>
                      <div className="text-[11.5px] text-gray-500 dark:text-slate-400">
                        Edit spreadsheets and formulas online
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProductOpen(false);
                      navigate('/resume-editor');
                    }}
                    className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-md bg-[#FDF2F4] dark:bg-rose-950/60 text-[#A51C30] dark:text-rose-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <FileText className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                        Resume Editor
                      </div>
                      <div className="text-[11.5px] text-gray-500 dark:text-slate-400">
                        Harvard template with PDF &amp; DOCX export
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProductOpen(false);
                      navigate('/latex-editor');
                    }}
                    className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-md bg-[#ECFDF5] dark:bg-green-950/60 text-[#138A07] dark:text-green-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Sigma className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                        LaTeX Editor
                      </div>
                      <div className="text-[11.5px] text-gray-500 dark:text-slate-400">
                        Write and compile LaTeX like Overleaf
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProductOpen(false);
                      navigate('/job-tracker');
                    }}
                    className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-md bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Briefcase className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                        Job Tracker
                      </div>
                      <div className="text-[11.5px] text-gray-500 dark:text-slate-400">
                        Track applications like Simplify
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <div ref={rndDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProductOpen(false);
                  setRndOpen((prev) => !prev);
                }}
                aria-expanded={rndOpen}
                aria-haspopup="menu"
                className="flex items-center gap-1 text-sm font-medium text-gray-700 dark:text-slate-200 hover:text-[#1E3A8A] dark:hover:text-blue-400 transition-colors cursor-pointer py-1"
              >
                <span>Research &amp; Development</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    rndOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {rndOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-full mt-2 w-[260px] bg-white dark:bg-slate-900 rounded-lg border border-gray-200 dark:border-slate-700 shadow-[0_12px_32px_rgba(15,23,42,0.16)] p-2 z-50"
                >
                  <div className="px-3 pt-1 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                    Gaming
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setRndOpen(false);
                      navigate('/rnd/gaming/mech-game');
                    }}
                    className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-md bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Gamepad2 className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                        Mech Game
                      </div>
                      <div className="text-[11.5px] text-gray-500 dark:text-slate-400">
                        AirMech jet 3D flight sandbox
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setRndOpen(false);
                      navigate('/rnd/gaming/tank-game');
                    }}
                    className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-md bg-[#ECFCCB] dark:bg-lime-950/60 text-[#4D7C0F] dark:text-lime-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Crosshair className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                        Tank Game
                      </div>
                      <div className="text-[11.5px] text-gray-500 dark:text-slate-400">
                        100m War Thunder tank simulator
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setRndOpen(false);
                      navigate('/rnd/gaming/moon-colony');
                    }}
                    className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-md bg-[#FFF7ED] dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Rocket className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                        Moon Colony
                      </div>
                      <div className="text-[11.5px] text-gray-500 dark:text-slate-400">
                        3-stage lunar mission simulator
                      </div>
                    </div>
                  </button>

                  <div className="my-1.5 border-t border-gray-100 dark:border-slate-800" />
                  <div className="px-3 pt-1 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                    Web Engineering
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setRndOpen(false);
                      navigate('/rnd/web-builder');
                    }}
                    className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-md bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Globe className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                        Web Builder
                      </div>
                      <div className="text-[11.5px] text-gray-500 dark:text-slate-400">
                        Visual builder with 5 templates
                      </div>
                    </div>
                  </button>

                  <div className="my-1.5 border-t border-gray-100 dark:border-slate-800" />
                  <div className="px-3 pt-1 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                    Hardware 3D
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setRndOpen(false);
                      navigate('/rnd/macbook-repair');
                    }}
                    className="w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-md bg-[#F1F5F9] dark:bg-slate-800 text-[#0F172A] dark:text-sky-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Laptop className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                        M1 MacBook Repair
                      </div>
                      <div className="text-[11.5px] text-gray-500 dark:text-slate-400">
                        Interactive 3D A2337 teardown
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* <a href="#solutions" className="text-sm text-gray-600 hover:text-[#1E3A8A] transition-colors">Solutions</a>
            <a href="#pricing" className="text-sm text-gray-600 hover:text-[#1E3A8A] transition-colors">Pricing</a>
            <a href="#docs" className="text-sm text-gray-600 hover:text-[#1E3A8A] transition-colors">Docs</a> */}
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/workspace')}
                  className="px-3.5 py-2 bg-[#3B82F6] text-white text-sm rounded hover:bg-[#1E3A8A] dark:hover:bg-[#2563EB] transition-colors cursor-pointer"
                >
                  Open Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  title={`Sign out (${user.email})`}
                  className="p-2 rounded border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/auth?mode=login')}
                  className="text-sm text-gray-600 dark:text-slate-300 hover:text-[#1E3A8A] dark:hover:text-white transition-colors cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/workspace')}
                  className="px-4 py-2 bg-[#3B82F6] text-white text-sm rounded hover:bg-[#1E3A8A] dark:hover:bg-[#2563EB] transition-colors cursor-pointer"
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
