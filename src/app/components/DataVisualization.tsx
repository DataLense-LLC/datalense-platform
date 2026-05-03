import { motion } from 'motion/react';
import { Database, Cloud, Cpu, Network } from 'lucide-react';

export function DataVisualization() {
  const nodes = [
    { id: 1, icon: Database, label: 'Data Sources', x: 20, y: 30, delay: 0 },
    { id: 2, icon: Cloud, label: 'Ingestion', x: 70, y: 20, delay: 0.1 },
    { id: 3, icon: Cpu, label: 'AI/ML Engine', x: 70, y: 70, delay: 0.2 },
    { id: 4, icon: Network, label: 'Insights', x: 40, y: 75, delay: 0.3 },
  ];

  return (
    <div className="relative w-full aspect-square max-w-lg mx-auto">
      <div className="absolute inset-0 bg-gradient-to-br from-[#3B82F6]/10 to-[#1E3A8A]/10 rounded-2xl"></div>

      <svg className="absolute inset-0 w-full h-full">
        <motion.line
          x1="20%" y1="30%" x2="70%" y2="20%"
          stroke="#3B82F6"
          strokeWidth="2"
          strokeDasharray="4 4"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 0.3 }}
          transition={{ duration: 1, delay: 0.5 }}
        />
        <motion.line
          x1="70%" y1="20%" x2="70%" y2="70%"
          stroke="#3B82F6"
          strokeWidth="2"
          strokeDasharray="4 4"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 0.3 }}
          transition={{ duration: 1, delay: 0.7 }}
        />
        <motion.line
          x1="70%" y1="70%" x2="40%" y2="75%"
          stroke="#3B82F6"
          strokeWidth="2"
          strokeDasharray="4 4"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 0.3 }}
          transition={{ duration: 1, delay: 0.9 }}
        />
        <motion.line
          x1="40%" y1="75%" x2="20%" y2="30%"
          stroke="#3B82F6"
          strokeWidth="2"
          strokeDasharray="4 4"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 0.3 }}
          transition={{ duration: 1, delay: 1.1 }}
        />
      </svg>

      {nodes.map((node) => {
        const Icon = node.icon;
        return (
          <motion.div
            key={node.id}
            className="absolute"
            style={{ left: `${node.x}%`, top: `${node.y}%`, transform: 'translate(-50%, -50%)' }}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, delay: node.delay }}
          >
            <div className="relative">
              <motion.div
                className="w-16 h-16 bg-white rounded-xl shadow-lg flex items-center justify-center border border-gray-100"
                whileHover={{ scale: 1.1 }}
                transition={{ type: 'spring', stiffness: 300 }}
              >
                <Icon className="w-8 h-8 text-[#3B82F6]" />
              </motion.div>
              <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs text-gray-600">
                {node.label}
              </div>

              <motion.div
                className="absolute inset-0 bg-[#3B82F6]/20 rounded-xl blur-xl"
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 2, repeat: Infinity, delay: node.delay }}
              />
            </div>
          </motion.div>
        );
      })}

      <div className="absolute bottom-4 right-4 px-3 py-1.5 bg-white/80 backdrop-blur-sm rounded-lg border border-gray-100">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          <span className="text-xs text-gray-600">Live Processing</span>
        </div>
      </div>
    </div>
  );
}
