import { motion } from 'motion/react';
import { TrendingUp, Zap, Shield, Globe } from 'lucide-react';

export function Stats() {
  const stats = [
    { icon: TrendingUp, value: '1B+ Rows', label: 'Data Processed Daily', color: '#3B82F6' },
    { icon: Zap, value: '95%', label: 'Accuracy Rate', color: '#1E3A8A' },
    { icon: Shield, value: 'Enterprise', label: 'Security & Compliance', color: '#3B82F6' },
    { icon: Globe, value: '50+ Formats', label: 'Data Sources Supported', color: '#1E3A8A' },
  ];

  return (
    <section className="py-16 bg-white border-y border-gray-100">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="text-center"
              >
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-gradient-to-br from-[#3B82F6]/10 to-[#1E3A8A]/10 mb-4">
                  <Icon className="w-6 h-6" style={{ color: stat.color }} />
                </div>
                <div className="text-3xl text-[#1E3A8A] mb-1">{stat.value}</div>
                <div className="text-sm text-gray-600">{stat.label}</div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
