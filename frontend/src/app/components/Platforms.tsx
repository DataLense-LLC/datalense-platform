import { motion } from 'motion/react';
import { FileSpreadsheet, Database, FileText, BarChart } from 'lucide-react';

export function Platforms() {
  const sources = [
    {
      icon: FileSpreadsheet,
      name: 'Files & Spreadsheets',
      description: 'CSV, Excel, Google Sheets, JSON, XML, and more',
    },
    {
      icon: Database,
      name: 'Databases',
      description: 'MySQL, PostgreSQL, MongoDB, SQL Server, Oracle',
    },
    {
      icon: FileText,
      name: 'Documents & APIs',
      description: 'PDFs, Word docs, REST APIs, webhooks, cloud storage',
    },
  ];

  const outputs = [
    {
      icon: BarChart,
      name: 'Power BI',
      description: 'Direct integration with Microsoft Power BI',
    },
    {
      icon: BarChart,
      name: 'Tableau',
      description: 'Export to Tableau dashboards and workbooks',
    },
    {
      icon: BarChart,
      name: 'Jupyter & Custom',
      description: 'Notebooks, APIs, and custom visualization tools',
    },
  ];

  return (
    <section className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl text-[#1E3A8A] mb-4">
            Connect Any Source
          </h2>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Seamlessly ingest data from databases, files, documents, and APIs—no matter the format or location.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-8 mb-16">
          {sources.map((source, index) => {
            const Icon = source.icon;
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="bg-gradient-to-br from-gray-50 to-white p-8 rounded-xl border border-gray-100 text-center hover:border-[#3B82F6]/30 hover:shadow-lg transition-all duration-300"
              >
                <div className="inline-flex items-center justify-center w-16 h-16 bg-[#3B82F6]/10 rounded-full mb-4">
                  <Icon className="w-8 h-8 text-[#3B82F6]" />
                </div>
                <h3 className="text-xl text-[#1E3A8A] mb-2">{source.name}</h3>
                <p className="text-gray-600">{source.description}</p>
              </motion.div>
            );
          })}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl text-[#1E3A8A] mb-4">
            Deliver Insights Everywhere
          </h2>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Export analytics to your preferred visualization and business intelligence platforms.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-8 mb-16">
          {outputs.map((output, index) => {
            const Icon = output.icon;
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="bg-gradient-to-br from-gray-50 to-white p-8 rounded-xl border border-gray-100 text-center hover:border-[#3B82F6]/30 hover:shadow-lg transition-all duration-300"
              >
                <div className="inline-flex items-center justify-center w-16 h-16 bg-[#3B82F6]/10 rounded-full mb-4">
                  <Icon className="w-8 h-8 text-[#3B82F6]" />
                </div>
                <h3 className="text-xl text-[#1E3A8A] mb-2">{output.name}</h3>
                <p className="text-gray-600">{output.description}</p>
              </motion.div>
            );
          })}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="bg-gradient-to-br from-[#1E3A8A] to-[#3B82F6] rounded-2xl p-12 text-center text-white"
        >
          <Database className="w-12 h-12 mx-auto mb-6 opacity-90" />
          <h3 className="text-3xl mb-4">Intelligent Data Pipeline</h3>
          <p className="text-lg opacity-90 max-w-2xl mx-auto mb-8">
            Our AI-powered engine automatically cleanses, transforms, and analyzes your data—
            turning scattered information into unified, accurate insights.
          </p>
          <button className="px-6 py-3 bg-white text-[#1E3A8A] rounded hover:bg-gray-100 transition-colors">
            See How It Works
          </button>
        </motion.div>
      </div>
    </section>
  );
}
