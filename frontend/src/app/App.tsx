import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { Hero } from './components/Hero';
import { Features } from './components/Features';
import { Stats } from './components/Stats';
import { Platforms } from './components/Platforms';
import { CTA } from './components/CTA';
import { Navigation } from './components/Navigation';
import { HomePage, IntroPage } from './components/workspace';
import {
  DashboardFullscreenPage,
  PublicProfilePage,
} from './components/publicProfile';

function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <Navigation />
      <Hero />
      <Stats />
      <Features />
      <Platforms />
      <CTA />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/workspace" element={<IntroPage />} />
        <Route path="/workspace/home" element={<HomePage />} />
        <Route path="/public-profile" element={<PublicProfilePage />} />
        <Route path="/public-profile/:id" element={<DashboardFullscreenPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}