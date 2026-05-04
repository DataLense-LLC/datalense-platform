import { motion } from 'motion/react';
import { Workflow, Brain, Lock, Gauge, Code2, BarChart3 } from 'lucide-react';

export function Features() {
  const features = [
    {
      icon: Workflow,
      title: 'Universal Data Ingestion',
      description: 'Connect to any data source—CSV, Excel, Google Sheets, SQL databases, NoSQL, APIs, and documents—with automated schema detection.',
    },
    {
      icon: Brain,
      title: 'AI-Powered Analysis',
      description: 'Advanced ML algorithms automatically detect patterns, anomalies, and insights across fragmented datasets.',
    },
    {
      icon: Lock,
      title: 'Enterprise-Grade Security',
      description: 'End-to-end encryption, role-based access control, and compliance with GDPR, HIPAA, and SOC 2 standards.',
    },
    {
      icon: Gauge,
      title: 'Intelligent Transformation',
      description: 'Automated data cleaning, normalization, and enrichment using smart algorithms to ensure accuracy.',
    },
    {
      icon: Code2,
      title: 'Multi-Format Output',
      description: 'Export insights to Power BI, Tableau, Jupyter notebooks, custom dashboards, or via API integrations.',
    },
    {
      icon: BarChart3,
      title: 'Actionable Insights',
      description: 'Get real-time, business-ready analytics with natural language summaries and visualization recommendations.',
    },
  ];

  return (
    <section className="py-24 bg-gray-50">
      <div className="max-w-7xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl text-[#1E3A8A] mb-4">
            From Chaos to Clarity in Minutes
          </h2>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Connect fragmented data from any source, apply intelligent algorithms, and deliver
            accurate insights to your favorite analytics platform.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="bg-white p-8 rounded-xl border border-gray-100 hover:border-[#3B82F6]/30 hover:shadow-lg transition-all duration-300 group"
              >
                <div className="w-12 h-12 bg-gradient-to-br from-[#3B82F6]/10 to-[#1E3A8A]/10 rounded-lg flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <Icon className="w-6 h-6 text-[#3B82F6]" />
                </div>
                <h3 className="text-xl text-[#1E3A8A] mb-3">{feature.title}</h3>
                <p className="text-gray-600 leading-relaxed">{feature.description}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
