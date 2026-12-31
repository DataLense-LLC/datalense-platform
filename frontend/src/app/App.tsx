import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { Hero } from './components/Hero';
import { Navigation } from './components/Navigation';
import { HomePage, IntroPage } from './components/workspace';
import {
  DashboardFullscreenPage,
  PublicProfilePage,
} from './components/publicProfile';
import {
  MergePdfPage,
  PdfConvertersHome,
  PdfToWordPage,
  SplitPdfPage,
  WordToPdfPage,
} from './components/pdfConverters';
import {
  AuthProvider,
  DashboardAuthPage,
} from './components/auth';
import { JupyterLabPage } from './components/jupyterLab';
import { ExcelEditorPage } from './components/excelEditor';
import { ResumeEditorPage } from './components/resumeEditor';
import { LatexEditorPage } from './components/latexEditor';
import { JobTrackerPage } from './components/jobTracker';
import { MechGamePage } from './components/researchAndDevelopment/gaming/mechGame';
import { TankGamePage } from './components/researchAndDevelopment/gaming/tankGame';
import { MoonColonyPage } from './components/researchAndDevelopment/gaming/moonColony';
import { WebBuilderPage } from './components/researchAndDevelopment/webBuilder';
import { MacbookRepairPage } from './components/researchAndDevelopment/macbookRepair';

function LandingPage() {
  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 flex flex-col transition-colors duration-200">
      <Navigation />
      <main className="flex-1">
        <Hero />
      </main>
      <footer className="max-w-7xl w-full mx-auto px-6 py-8 border-t border-gray-200 dark:border-slate-800">
        <div className="text-center text-sm text-gray-500 dark:text-slate-400">
          <p>© 2026 DataLense. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<DashboardAuthPage />} />
          <Route path="/workspace" element={<IntroPage />} />
          <Route path="/workspace/home" element={<HomePage />} />
          <Route path="/public-profile" element={<PublicProfilePage />} />
          <Route path="/public-profile/:id" element={<DashboardFullscreenPage />} />
          {/* PDF Converters stay public — no login required */}
          <Route path="/pdf-converters" element={<PdfConvertersHome />} />
          <Route path="/pdf-converters/merge" element={<MergePdfPage />} />
          <Route path="/pdf-converters/split" element={<SplitPdfPage />} />
          <Route path="/pdf-converters/pdf-to-word" element={<PdfToWordPage />} />
          <Route path="/pdf-converters/word-to-pdf" element={<WordToPdfPage />} />
          <Route path="/jupyter-lab" element={<JupyterLabPage />} />
          <Route path="/excel-editor" element={<ExcelEditorPage />} />
          <Route path="/resume-editor" element={<ResumeEditorPage />} />
          <Route path="/latex-editor" element={<LatexEditorPage />} />
          <Route path="/job-tracker" element={<JobTrackerPage />} />
          <Route path="/rnd/gaming/mech-game" element={<MechGamePage />} />
          <Route path="/rnd/gaming/tank-game" element={<TankGamePage />} />
          <Route path="/rnd/gaming/moon-colony" element={<MoonColonyPage />} />
          <Route path="/rnd/web-builder" element={<WebBuilderPage />} />
          <Route path="/rnd/macbook-repair" element={<MacbookRepairPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}