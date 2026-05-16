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
  RequireDashboardAuth,
} from './components/auth';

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
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<DashboardAuthPage />} />
          <Route
            path="/workspace"
            element={
              <RequireDashboardAuth>
                <IntroPage />
              </RequireDashboardAuth>
            }
          />
          <Route
            path="/workspace/home"
            element={
              <RequireDashboardAuth>
                <HomePage />
              </RequireDashboardAuth>
            }
          />
          <Route
            path="/public-profile"
            element={
              <RequireDashboardAuth>
                <PublicProfilePage />
              </RequireDashboardAuth>
            }
          />
          <Route
            path="/public-profile/:id"
            element={
              <RequireDashboardAuth>
                <DashboardFullscreenPage />
              </RequireDashboardAuth>
            }
          />
          {/* PDF Converters stay public — no login required */}
          <Route path="/pdf-converters" element={<PdfConvertersHome />} />
          <Route path="/pdf-converters/merge" element={<MergePdfPage />} />
          <Route path="/pdf-converters/split" element={<SplitPdfPage />} />
          <Route path="/pdf-converters/pdf-to-word" element={<PdfToWordPage />} />
          <Route path="/pdf-converters/word-to-pdf" element={<WordToPdfPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}