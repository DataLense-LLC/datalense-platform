import type { HarvardResumeData } from './types';

export const HARVARD_SAMPLE_RESUME: HarvardResumeData = {
  fullName: 'ALEX MORGAN',
  location: 'Cambridge, MA',
  phone: '(617) 555-0194',
  email: 'alex.morgan@college.harvard.edu',
  links: 'linkedin.com/in/alexmorgan • github.com/alexmorgan',
  education: [
    {
      id: 'edu-1',
      institution: 'Harvard University',
      location: 'Cambridge, MA',
      degree: 'Bachelor of Arts in Computer Science & Statistics, Magna Cum Laude',
      date: 'May 2026',
      details: [
        'GPA: 3.88 / 4.00 • Dean’s List (All Semesters)',
        'Relevant Coursework: Algorithms & Complexity, Data Mining, Statistical Inference, Machine Learning, Databases',
      ],
    },
  ],
  experience: [
    {
      id: 'exp-1',
      organization: 'Northstar Analytics',
      location: 'Boston, MA',
      role: 'Data Engineering Intern',
      date: 'June 2025 – August 2025',
      bullets: [
        'Built automated ETL pipelines in Python and PostgreSQL processing 4.2M+ daily transaction records, reducing refresh latency by 43%.',
        'Designed executive KPI dashboards tracking revenue, profit ratio, and fulfillment velocity adopted by 18 regional managers.',
        'Partnered with product managers to isolate discounting anomalies, identifying $280K in recoverable annual margin.',
      ],
    },
    {
      id: 'exp-2',
      organization: 'Harvard Data Science Initiative',
      location: 'Cambridge, MA',
      role: 'Undergraduate Research Assistant',
      date: 'September 2024 – May 2025',
      bullets: [
        'Evaluated gradient-boosted forecasting models on multi-year retail datasets, improving quarterly MAPE from 11.4% to 7.8%.',
        'Co-authored reproducible Jupyter notebooks and automated benchmark visualizations for a team of 6 researchers.',
      ],
    },
  ],
  projects: [
    {
      id: 'proj-1',
      organization: 'DataLense BI Workspace',
      location: 'React, TypeScript, Spring Boot, PostgreSQL',
      role: 'Lead Developer',
      date: 'January 2026 – Present',
      bullets: [
        'Engineered a browser-based analytics workspace with drag-and-drop visual mapping, cross-filtering, and live Excel/CSV parsing.',
        'Implemented export pipelines generating Tableau (.twb), Power BI (.pbit), and runnable Jupyter Notebook (.ipynb) artifacts.',
      ],
    },
  ],
  skills: [
    {
      id: 'sk-1',
      label: 'Languages',
      items: 'Python, TypeScript, Java, SQL, R, HTML/CSS',
    },
    {
      id: 'sk-2',
      label: 'Frameworks & Tools',
      items: 'React, Spring Boot, PostgreSQL, Pandas, Matplotlib, Tableau, Power BI, Docker, Git',
    },
    {
      id: 'sk-3',
      label: 'Interests',
      items: 'Quantitative Analytics, Open-Source Tooling, Distance Running, Chess',
    },
  ],
  style: {
    fontSizePt: 10,
    marginIn: 0.6,
    sectionOrder: 'education-first',
  },
};
