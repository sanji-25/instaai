import { useState } from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import AnalysisDashboard from './pages/AnalysisDashboard';
import ComparisonDashboard from './pages/ComparisonDashboard';

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/analysis" element={<AnalysisDashboard />} />
          <Route path="/comparison" element={<ComparisonDashboard />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;