import type { NotebookFile } from './types';

function makeCellId(prefix: string, idx: number): string {
  return `${prefix}-${idx}`;
}

export const INITIAL_NOTEBOOKS: NotebookFile[] = [
  {
    id: 'nb-getting-started',
    name: 'getting_started.ipynb',
    updatedAt: new Date().toISOString(),
    cells: [
      {
        id: makeCellId('gs', 1),
        type: 'markdown',
        source: `# Welcome to DataLense JupyterLab\n\nRun real **Python 3** directly in your browser using Pyodide — no backend server required.\n\n- Press **Shift + Enter** to execute the active cell.\n- Double-click any **Markdown** cell to edit it.\n- Upload **.ipynb** notebooks or **CSV/JSON** files from the left sidebar.`,
        executionCount: null,
        outputs: [],
      },
      {
        id: makeCellId('gs', 2),
        type: 'code',
        source: `# Quick Python check
numbers = [12, 28, 35, 42, 60]
print("Count:", len(numbers))
print("Sum:", sum(numbers))
print("Average:", sum(numbers) / len(numbers))`,
        executionCount: null,
        outputs: [],
      },
      {
        id: makeCellId('gs', 3),
        type: 'code',
        source: `# Plot a quick chart (matplotlib loads automatically!)
import matplotlib.pyplot as plt

categories = ["Furniture", "Office Supplies", "Technology"]
sales = [742000, 719000, 836000]

plt.figure(figsize=(6.5, 3.6))
plt.barh(categories, sales, color=["#4E79A7", "#F28E2B", "#59A14F"])
plt.xlabel("Sales ($)")
plt.title("Sample Superstore Sales by Category")
plt.tight_layout()
plt.show()`,
        executionCount: null,
        outputs: [],
      },
    ],
  },
  {
    id: 'nb-superstore-starter',
    name: 'superstore_analysis.ipynb',
    updatedAt: new Date().toISOString(),
    cells: [
      {
        id: makeCellId('ss', 1),
        type: 'markdown',
        source: `# Superstore Analysis Starter\n\nExplore regional sales and profit margins with **pandas** and **matplotlib**.`,
        executionCount: null,
        outputs: [],
      },
      {
        id: makeCellId('ss', 2),
        type: 'code',
        source: `import pandas as pd

data = [
    {"Region": "West", "Category": "Technology", "Sales": 251991, "Profit": 44303},
    {"Region": "East", "Category": "Technology", "Sales": 264973, "Profit": 47462},
    {"Region": "Central", "Category": "Furniture", "Sales": 163797, "Profit": -2871},
    {"Region": "South", "Category": "Office Supplies", "Sales": 125651, "Profit": 19986},
    {"Region": "West", "Category": "Office Supplies", "Sales": 220853, "Profit": 52609},
]

df = pd.DataFrame(data)
df["Profit Ratio"] = (df["Profit"] / df["Sales"] * 100).round(1)
print(df.to_string(index=False))`,
        executionCount: null,
        outputs: [],
      },
      {
        id: makeCellId('ss', 3),
        type: 'code',
        source: `import matplotlib.pyplot as plt

by_region = df.groupby("Region")["Sales"].sum().sort_values(ascending=False)
plt.figure(figsize=(6, 3.2))
by_region.plot(kind="bar", color="#F37626")
plt.title("Sales by Region")
plt.ylabel("Sales ($)")
plt.tight_layout()
plt.show()`,
        executionCount: null,
        outputs: [],
      },
    ],
  },
];

export function createBlankNotebook(existingNames: string[]): NotebookFile {
  let idx = 1;
  let candidate = `Untitled${idx}.ipynb`;
  while (existingNames.includes(candidate)) {
    idx += 1;
    candidate = `Untitled${idx}.ipynb`;
  }
  return {
    id: `nb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: candidate,
    updatedAt: new Date().toISOString(),
    cells: [
      {
        id: `cell-${Date.now()}-1`,
        type: 'code',
        source: '',
        executionCount: null,
        outputs: [],
      },
    ],
  };
}
