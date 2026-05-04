import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router';

export function CTA() {
  const navigate = useNavigate();
  const benefits = [
    'Free 14-day trial',
    'No credit card required',
    'Full platform access',
    '24/7 support included',
  ];

  return (
    <section className="py-24 bg-gray-50">
      <div className="max-w-4xl mx-auto px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <h2 className="text-4xl md:text-5xl text-[#1E3A8A] mb-6">
            Turn Data Into Insights Today
          </h2>
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            Join hundreds of organizations using DataLense to transform fragmented data
            into accurate, actionable insights.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <button
              type="button"
              onClick={() => navigate('/workspace')}
              className="px-8 py-4 bg-[#3B82F6] text-white rounded-lg hover:bg-[#1E3A8A] transition-colors flex items-center justify-center gap-2 group cursor-pointer"
            >
              Get Started Free
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
            <button className="px-8 py-4 border border-gray-300 text-[#1E3A8A] rounded-lg hover:border-[#3B82F6] transition-colors">
              Contact Sales
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {benefits.map((benefit, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: index * 0.1 }}
                className="flex items-center gap-2 text-gray-600"
              >
                <CheckCircle2 className="w-5 h-5 text-[#3B82F6] flex-shrink-0" />
                <span className="text-sm">{benefit}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>

      <footer className="max-w-7xl mx-auto px-6 mt-24 pt-12 border-t border-gray-200">
        <div className="text-center text-sm text-gray-500">
          <p>© 2026 DataLense. All rights reserved.</p>
        </div>
      </footer>
    </section>
  );
}
