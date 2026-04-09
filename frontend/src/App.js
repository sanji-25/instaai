import { useState } from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import AnalysisDashboard from './pages/AnalysisDashboard';
import ComparisonDashboard from './pages/ComparisonDashboard';
import AnalyticsDashboard from './pages/AnalyticsDashboard';
import BatchAnalysis from './pages/BatchAnalysis';

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/analysis" element={<AnalysisDashboard />} />
          <Route path="/comparison" element={<ComparisonDashboard />} />
          <Route path="/analytics" element={<AnalyticsDashboard />} />
          <Route path="/batch" element={<BatchAnalysis />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;