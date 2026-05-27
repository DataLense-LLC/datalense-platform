import type { LatexProject } from './types';

export const ARTICLE_TEMPLATE: LatexProject = {
  id: 'latex-article-default',
  title: 'DataLense Research Paper',
  updatedAt: new Date().toISOString(),
  files: [
    {
      id: 'file-main',
      name: 'main.tex',
      content: `\\documentclass{article}
\\usepackage{amsmath}

\\title{Fast Visual Exploration Over Tabular Datasets}
\\author{Alex Morgan \\\\ DataLense Research Lab}
\\date{December 2026}

\\begin{document}

\\maketitle

\\begin{abstract}
We present a lightweight browser-native analytics architecture enabling real-time drag-and-drop visual mapping, cross-filtering, and reproducible notebook exports with zero backend latency for exploratory workflows.
\\end{abstract}

\\input{sections/intro.tex}

\\section{Mathematical Formulation}
Given a dataset $D = \\{(x_i, y_i)\\}_{i=1}^{n}$, we define the profit ratio for a filtered slice $S \\subseteq D$ as:
\\begin{equation}
R(S) = \\frac{\\sum_{i \\in S} \\text{Profit}_i}{\\sum_{i \\in S} \\text{Sales}_i}
\\end{equation}

The ordinary least-squares slope used in our prescriptive trendline minimizes the squared residual error:
$$\\hat{\\beta}_1 = \\frac{\\sum_{i=1}^{n}(x_i - \\bar{x})(y_i - \\bar{y})}{\\sum_{i=1}^{n}(x_i - \\bar{x})^2}$$

\\section{Benchmark Summary}
\\begin{tabular}{l r r}
\\hline
Operation & Dataset Size & Latency (ms) \\\\
\\hline
Excel Parse & 10,000 rows & 142 \\\\
Cross-Filter & 10,000 rows & 4.8 \\\\
Bar Aggregation & 10,000 rows & 2.1 \\\\
PDF Merge (3 files) & 24 pages & 88 \\\\
\\hline
\\end{tabular}

\\section{Related Work}
Our approach builds on grammar-of-graphics interaction models \\cite{wilkinson2005} and modern web-based literate computing environments \\cite{kluyver2016}.

\\bibliography{references}

\\end{document}
`,
    },
    {
      id: 'file-intro',
      name: 'sections/intro.tex',
      content: `\\section{Introduction}
Interactive data exploration depends on keeping the feedback loop between hypothesis and visual update below human perception thresholds. Key design goals include:

\\begin{itemize}
  \\item \\textbf{Immediate feedback:} Dragging a field onto an axis updates marks in real time.
  \\item \\textbf{Linked slicing:} Clicking a bar or scatter point cross-filters the rest of the view.
  \\item \\textbf{Portability:} Projects export cleanly to \\textit{Tableau}, \\textit{Power BI}, and \\textit{Jupyter}.
\\end{itemize}
`,
    },
    {
      id: 'file-bib',
      name: 'references.bib',
      content: `@book{wilkinson2005,
  title = {The Grammar of Graphics},
  author = {Leland Wilkinson},
  year = {2005},
  publisher = {Springer}
}

@article{kluyver2016,
  title = {Jupyter Notebooks - a publishing format for reproducible computational workflows},
  author = {Thomas Kluyver and Benjamin Ragan-Kelley and Fernando Perez},
  year = {2016},
  journal = {Positioning and Power in Academic Publishing}
}
`,
    },
  ],
};

export const PROBLEM_SET_TEMPLATE: LatexProject = {
  id: 'latex-pset',
  title: 'Algorithms Problem Set',
  updatedAt: new Date().toISOString(),
  files: [
    {
      id: 'pset-main',
      name: 'main.tex',
      content: `\\documentclass{article}
\\title{Homework 4: Dynamic Programming \& Graphs}
\\author{Student Name}
\\date{Fall 2026}

\\begin{document}
\\maketitle

\\section{Problem 1: Recurrence Relation}
Solve the following recurrence using the Master Theorem:
$$T(n) = 2T(n/2) + n \\log n$$

\\subsection{Solution}
Here $a = 2$, $b = 2$, so $n^{\\log_b a} = n^1 = n$. Since $f(n) = \\Theta(n \\log^1 n)$, by Case 2 of the Master Theorem we obtain:
\\begin{equation}
T(n) = \\Theta(n \\log^2 n)
\\end{equation}

\\section{Problem 2: Checklist}
\\begin{enumerate}
  \\item Prove optimal substructure clearly.
  \\item State base cases and boundary conditions.
  \\item Analyze both \\textbf{time} and \\textbf{space} complexity.
\\end{enumerate}

\\end{document}
`,
    },
  ],
};

export const REPORT_TEMPLATE: LatexProject = {
  id: 'latex-report',
  title: 'Executive Report',
  updatedAt: new Date().toISOString(),
  files: [
    {
      id: 'report-main',
      name: 'main.tex',
      content: `\\documentclass{article}
\\title{Quarterly Analytics Summary}
\\author{Analytics Team}
\\date{Q4 2026}

\\begin{document}
\\maketitle

\\begin{abstract}
Executive overview of Q4 revenue trends, fulfillment SLAs, and regional profitability across all product lines.
\\end{abstract}

\\section{Highlights}
\\begin{itemize}
  \\item Total revenue grew by \\textbf{14.2\\%} quarter-over-quarter.
  \\item Average days to ship held steady at $4.0$ days.
  \\item \\textit{Technology} led margin contribution across West and East regions.
\\end{itemize}

\\section{Next Steps}
Focus Q1 pricing reviews on high-discount sub-categories where profit ratios dropped below target.

\\end{document}
`,
    },
  ],
};

export const LATEX_TEMPLATES = [
  { id: 'article', label: 'Research Paper', project: ARTICLE_TEMPLATE },
  { id: 'pset', label: 'Problem Set', project: PROBLEM_SET_TEMPLATE },
  { id: 'report', label: 'Executive Report', project: REPORT_TEMPLATE },
];
