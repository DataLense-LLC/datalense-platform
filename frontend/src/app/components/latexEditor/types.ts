export interface LatexProjectFile {
  id: string;
  name: string;
  content: string;
}

export interface LatexProject {
  id: string;
  title: string;
  files: LatexProjectFile[];
  updatedAt: string;
}

export interface LatexDiagnostic {
  level: 'error' | 'warning';
  file: string;
  message: string;
}

export interface CompileResult {
  html: string;
  diagnostics: LatexDiagnostic[];
  compileMs: number;
}
