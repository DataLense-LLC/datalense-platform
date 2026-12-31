import { motion } from 'motion/react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router';

export function Hero() {
  const navigate = useNavigate();

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white to-gray-50 dark:from-slate-950 dark:to-slate-900 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-3 py-12 md:py-16">
        <div className="grid lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.22fr)] gap-10 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            {/* <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#3B82F6]/10 rounded-full mb-6">
              <Sparkles className="w-4 h-4 text-[#3B82F6]" />
              <span className="text-sm text-[#1E3A8A]">Powered by Advanced AI & ML Algorithms</span>
            </div> */}

            <h1 className="text-5xl md:text-6xl lg:text-7xl text-[#1E3A8A] dark:text-white mb-6 leading-tight">
              Keep it Fast, Simple, Precise
            </h1>

            <p className="text-xl text-gray-600 dark:text-slate-300 mb-8 leading-relaxed">
              Connect any data source—CSV, Excel, databases, documents—and get accurate,
              actionable analytics delivered to Power BI, Tableau, Jupyter, and more.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <button
                type="button"
                onClick={() => navigate('/workspace')}
                className="px-6 py-3 bg-[#3B82F6] text-white rounded hover:bg-[#1E3A8A] transition-colors flex items-center justify-center gap-2 group cursor-pointer"
              >
                To Dashboard
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
              {/* <button className="px-6 py-3 border border-gray-300 text-[#1E3A8A] rounded hover:border-[#3B82F6] transition-colors">
                Watch Demo
              </button> */}
            </div>

            {/* <div className="mt-12 flex items-center gap-8">
              <div>
                <div className="text-2xl text-[#1E3A8A]">50+ Sources</div>
                <div className="text-sm text-gray-500">Data Connectors</div>
              </div>
              <div className="w-px h-12 bg-gray-200"></div>
              <div>
                <div className="text-2xl text-[#1E3A8A]">10x Faster</div>
                <div className="text-sm text-gray-500">Time to Insights</div>
              </div>
            </div> */}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 24, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="relative lg:-mr-10 xl:-mr-16"
          >
            {/* Subtle dotted-grid accent matching the Databricks reference */}
            <div
              aria-hidden="true"
              className="hidden sm:block absolute -left-8 bottom-6 w-28 h-48 pointer-events-none opacity-45"
              style={{
                backgroundImage:
                  'radial-gradient(#94A3B8 1.25px, transparent 1.25px)',
                backgroundSize: '12px 12px',
              }}
            />

            {/* Elevated app window frame */}
            <div className="relative rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.14)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.65)] overflow-hidden">
              <img
                src={`${import.meta.env.BASE_URL}home-image.png`}
                alt="DataLense workspace showing Orders, People, and Returns relationships and data preview"
                className="w-full h-auto block object-cover transition-transform duration-500 ease-out hover:scale-[1.03]"
              />
            </div>
          </motion.div>
        </div>
      </div>

      <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-[#3B82F6]/5 dark:from-[#3B82F6]/10 to-transparent pointer-events-none"></div>
    </section>
  );
}
