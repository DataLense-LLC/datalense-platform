import { motion } from 'motion/react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router';
import { DataVisualization } from './DataVisualization';

export function Hero() {
  const navigate = useNavigate();

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white to-gray-50">
      <div className="max-w-7xl mx-auto px-6 py-24 md:py-32">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#3B82F6]/10 rounded-full mb-6">
              <Sparkles className="w-4 h-4 text-[#3B82F6]" />
              <span className="text-sm text-[#1E3A8A]">Powered by Advanced AI & ML Algorithms</span>
            </div>

            <h1 className="text-5xl md:text-6xl lg:text-7xl text-[#1E3A8A] mb-6 leading-tight">
              Transform Fragmented Data Into Actionable Insights
            </h1>

            <p className="text-xl text-gray-600 mb-8 leading-relaxed">
              Connect any data source—CSV, Excel, databases, documents—and get accurate,
              actionable analytics delivered to Power BI, Tableau, Jupyter, and more.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <button
                type="button"
                onClick={() => navigate('/workspace')}
                className="px-6 py-3 bg-[#3B82F6] text-white rounded hover:bg-[#1E3A8A] transition-colors flex items-center justify-center gap-2 group cursor-pointer"
              >
                Start Free Trial
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
              <button className="px-6 py-3 border border-gray-300 text-[#1E3A8A] rounded hover:border-[#3B82F6] transition-colors">
                Watch Demo
              </button>
            </div>

            <div className="mt-12 flex items-center gap-8">
              <div>
                <div className="text-2xl text-[#1E3A8A]">50+ Sources</div>
                <div className="text-sm text-gray-500">Data Connectors</div>
              </div>
              <div className="w-px h-12 bg-gray-200"></div>
              <div>
                <div className="text-2xl text-[#1E3A8A]">10x Faster</div>
                <div className="text-sm text-gray-500">Time to Insights</div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="relative"
          >
            <DataVisualization />
          </motion.div>
        </div>
      </div>

      <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-[#3B82F6]/5 to-transparent pointer-events-none"></div>
    </section>
  );
}
