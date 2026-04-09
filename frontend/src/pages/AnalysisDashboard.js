import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, TrendingUp, Copy, Check, Users, Target, Star, Lightbulb, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AnalysisDashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const profile = location.state?.profile;

  useEffect(() => {
    if (!profile) {
      navigate('/');
      return;
    }
    analyzeProfile();
  }, []);

  const analyzeProfile = async () => {
    try {
      setLoading(true);
      const response = await axios.post(`${API}/analyze`, { profile });
      setAnalysis(response.data);
    } catch (error) {
      console.error('Analysis error:', error);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (!analysis) return;
    const jsonData = JSON.stringify(analysis, null, 2);
    navigator.clipboard.writeText(jsonData);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[#002FA7] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Analyzing profile...</p>
        </div>
      </div>
    );
  }

  if (!analysis) return null;

  const categoryColor = analysis.category === 'B2B' ? 'bg-[#002FA7]' : 'bg-[#FFD600]';
  const categoryTextColor = analysis.category === 'B2B' ? 'text-white' : 'text-[#0A0C10]';
  
  const scoreColor = analysis.business_score >= 7 ? '#00A651' : analysis.business_score >= 5 ? '#FFD600' : '#FF3B30';
  const interestBadgeColor = {
    'High': 'bg-[#00A651] text-white',
    'Medium': 'bg-[#FFD600] text-[#0A0C10]',
    'Low': 'bg-[#4B5563] text-white'
  }[analysis.interest_level] || 'bg-[#4B5563] text-white';

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-[#E5E7EB] bg-white">
        <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button
                onClick={() => navigate('/')}
                variant="ghost"
                className="hover:bg-[#F3F4F6]"
                data-testid="back-button"
              >
                <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
              </Button>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-[#002FA7] rounded-sm flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-white" strokeWidth={2} />
                </div>
                <h1 className="text-2xl font-bold text-[#0A0C10]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                  Business Intelligence Report
                </h1>
              </div>
            </div>
            <Button
              onClick={copyToClipboard}
              variant="outline"
              className="border-[#E5E7EB] hover:bg-[#F3F4F6]"
              data-testid="copy-json-button"
            >
              {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
              <span className="text-sm" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                {copied ? 'Copied' : 'Export JSON'}
              </span>
            </Button>
          </div>
        </div>
      </header>

      {/* Dashboard Content */}
      <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-8">
        {/* Executive Summary Card */}
        <div className="border border-[#E5E7EB] bg-white p-8 mb-6" data-testid="executive-summary">
          <div className="flex items-start justify-between mb-6">
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-2">
                <h2 className="text-3xl font-bold text-[#0A0C10]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }} data-testid="business-name">
                  {analysis.business_name}
                </h2>
                <div className={`px-3 py-1 ${categoryColor} ${categoryTextColor} rounded-sm font-bold text-sm`} data-testid="category-badge">
                  {analysis.category}
                </div>
                <div className={`px-3 py-1 ${interestBadgeColor} rounded-sm font-bold text-sm`} data-testid="interest-badge">
                  {analysis.interest_level} Intent
                </div>
              </div>
              <p className="text-sm text-[#4B5563] mb-4 break-all" style={{ fontFamily: 'IBM Plex Mono, monospace' }} data-testid="profile-url">
                {analysis.url}
              </p>
              <div className="flex items-center space-x-2 text-[#4B5563]">
                <Users className="w-4 h-4" strokeWidth={1.5} />
                <span className="text-sm" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }} data-testid="followers-count">
                  {analysis.followers_count} followers
                </span>
              </div>
            </div>
            
            {/* Business Score */}
            <div className="text-center border-l border-[#E5E7EB] pl-8" data-testid="business-score-section">
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#4B5563] mb-2" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Business Score
              </p>
              <div className="relative inline-block">
                <svg className="w-32 h-32" viewBox="0 0 120 120">
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="#E5E7EB"
                    strokeWidth="8"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke={scoreColor}
                    strokeWidth="8"
                    strokeDasharray={`${(analysis.business_score / 10) * 314} 314`}
                    strokeLinecap="round"
                    transform="rotate(-90 60 60)"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-4xl font-bold text-[#0A0C10]" data-testid="business-score">
                    {analysis.business_score}
                  </span>
                  <span className="text-sm text-[#4B5563]">/10</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Key Insights Grid */}
        <div className="grid md:grid-cols-3 gap-6 mb-6">
          {/* Identified Services */}
          <div className="border border-[#E5E7EB] p-6 bg-white" data-testid="services-card">
            <div className="flex items-center space-x-2 mb-4">
              <Target className="w-5 h-5 text-[#002FA7]" strokeWidth={1.5} />
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Identified Services
              </p>
            </div>
            <div className="space-y-2">
              {analysis.service_tags.map((tag, index) => (
                <div key={index} className="flex items-center justify-between" data-testid={`service-tag-${index}`}>
                  <span className="text-sm text-[#0A0C10]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                    {tag.name}
                  </span>
                  <span className="text-xs px-2 py-1 bg-[#F3F4F6] text-[#4B5563] rounded-sm">
                    {tag.confidence}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Target Audience */}
          <div className="border border-[#E5E7EB] p-6 bg-white" data-testid="target-audience-card">
            <div className="flex items-center space-x-2 mb-4">
              <Users className="w-5 h-5 text-[#002FA7]" strokeWidth={1.5} />
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Target Audience
              </p>
            </div>
            <p className="text-base leading-relaxed text-[#0A0C10]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }} data-testid="target-audience">
              {analysis.target_audience}
            </p>
          </div>

          {/* Content Themes */}
          <div className="border border-[#E5E7EB] p-6 bg-white" data-testid="content-themes-card">
            <div className="flex items-center space-x-2 mb-4">
              <Star className="w-5 h-5 text-[#002FA7]" strokeWidth={1.5} />
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Content Themes
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {analysis.content_themes.map((theme, index) => (
                <div
                  key={index}
                  className="px-3 py-1 bg-[#002FA7] text-white rounded-sm text-sm font-medium"
                  data-testid={`content-theme-${index}`}
                >
                  {theme}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Keywords/Tags */}
        <div className="border border-[#E5E7EB] p-6 bg-white mb-6" data-testid="keywords-card">
          <div className="flex items-center space-x-2 mb-4">
            <Tag className="w-5 h-5 text-[#002FA7]" strokeWidth={1.5} />
            <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
              Extracted Keywords
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {analysis.keywords.map((keyword, index) => (
              <div
                key={index}
                className="px-3 py-2 bg-[#F3F4F6] border border-[#E5E7EB] rounded-sm text-sm text-[#0A0C10]"
                data-testid={`keyword-${index}`}
              >
                {keyword}
              </div>
            ))}
          </div>
        </div>

        {/* AI Insight & Strategy */}
        <div className="border border-[#E5E7EB] bg-[#F3F4F6] p-8 mb-6" data-testid="ai-insight-card">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 bg-[#002FA7] rounded-sm flex items-center justify-center flex-shrink-0">
              <Lightbulb className="w-6 h-6 text-white" strokeWidth={2} />
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-[#0A0C10] mb-3" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                AI-Generated Insight
              </h3>
              <p className="text-base leading-relaxed text-[#0A0C10]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }} data-testid="ai-insight">
                {analysis.ai_insight}
              </p>
            </div>
          </div>
        </div>

        {/* Recommendations */}
        <div className="border border-[#002FA7] bg-white p-8" data-testid="recommendations-card">
          <h3 className="text-2xl font-bold text-[#0A0C10] mb-6 pb-4 border-b border-[#E5E7EB]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
            Actionable Recommendations
          </h3>
          <div className="grid md:grid-cols-2 gap-4">
            {analysis.recommendations.map((recommendation, index) => (
              <div
                key={index}
                className="flex items-start space-x-3 p-4 bg-[#F3F4F6] border border-[#E5E7EB] rounded-sm"
                data-testid={`recommendation-${index}`}
              >
                <div className="w-6 h-6 bg-[#002FA7] rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold">
                  {index + 1}
                </div>
                <p className="text-sm text-[#0A0C10] leading-relaxed" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                  {recommendation}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Hidden JSON for Export */}
        <div className="hidden">
          <pre data-testid="json-output">{JSON.stringify(analysis, null, 2)}</pre>
        </div>
      </div>
    </div>
  );
};

export default AnalysisDashboard;
