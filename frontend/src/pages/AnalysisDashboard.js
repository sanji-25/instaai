import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import axios from 'axios';
import ThemeToggle from '@/components/ThemeToggle';
import { ArrowLeft, TrendingUp, Copy, Check, Users, Target, Star, Lightbulb, Tag, FileDown, Mail, ThumbsUp, MessageCircle, Eye, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import jsPDF from 'jspdf';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || '';
const API = `${BACKEND_URL}/api`;

const AnalysisDashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const profile = location.state?.profile;
  const { scrollYProgress } = useScroll();
  const headerOpacity = useTransform(scrollYProgress, [0, 0.1], [1, 0.95]);

  useEffect(() => {
    if (!profile) {
      navigate('/');
      return;
    }
    analyzeProfile();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const analyzeProfile = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await axios.post(`${API}/analyze`, { profile });
      setAnalysis(response.data);
    } catch (err) {
      console.error('Analysis error:', err);
      setError(err.response?.data?.detail || 'Failed to analyze this profile. Please try again.');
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

  const downloadPDF = async () => {
    if (!analysis) return;
    try {
      setDownloadingPdf(true);
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 20;
      let yPos = margin;

      pdf.setFontSize(24);
      pdf.setTextColor(10, 12, 16);
      pdf.text('Business Intelligence Report', margin, yPos);
      yPos += 15;

      pdf.setFontSize(18);
      pdf.text(String(analysis.business_name || 'Business Profile'), margin, yPos);
      yPos += 12;

      pdf.setFontSize(9);
      pdf.setTextColor(75, 85, 99);
      pdf.text(String(analysis.url || ''), margin, yPos);
      yPos += 8;
      pdf.text(`${analysis.followers_count || 'N/A'} followers`, margin, yPos);
      yPos += 15;

      pdf.setFontSize(12);
      pdf.setTextColor(10, 12, 16);
      pdf.text('BUSINESS SCORE', margin, yPos);
      pdf.setFontSize(32);
      const scoreColor = analysis.business_score >= 7 ? [0, 166, 81] : analysis.business_score >= 5 ? [255, 214, 0] : [255, 59, 48];
      pdf.setTextColor(...scoreColor);
      pdf.text(`${analysis.business_score ?? 0}/10`, margin, yPos + 12);
      yPos += 25;

      pdf.setFontSize(12);
      pdf.setTextColor(10, 12, 16);
      pdf.text('IDENTIFIED SERVICES', margin, yPos);
      yPos += 8;
      pdf.setFontSize(10);
      pdf.setTextColor(75, 85, 99);
      (analysis.service_tags || []).forEach((tag) => {
        if (yPos > pageHeight - 30) { pdf.addPage(); yPos = margin; }
        pdf.text(`- ${tag.name} (${tag.confidence})`, margin + 5, yPos);
        yPos += 6;
      });
      yPos += 10;

      pdf.setFontSize(12);
      pdf.setTextColor(10, 12, 16);
      pdf.text('AI-GENERATED INSIGHT', margin, yPos);
      yPos += 8;
      pdf.setFontSize(10);
      pdf.setTextColor(75, 85, 99);
      const insightLines = pdf.splitTextToSize(String(analysis.ai_insight || ''), pageWidth - 2 * margin);
      pdf.text(insightLines, margin, yPos);
      yPos += (insightLines.length * 6) + 15;

      if (yPos > pageHeight - 60) { pdf.addPage(); yPos = margin; }
      pdf.setFontSize(12);
      pdf.setTextColor(10, 12, 16);
      pdf.text('RECOMMENDATIONS', margin, yPos);
      yPos += 8;
      pdf.setFontSize(10);
      pdf.setTextColor(75, 85, 99);
      (analysis.recommendations || []).forEach((rec, i) => {
        if (yPos > pageHeight - 20) { pdf.addPage(); yPos = margin; }
        const recLines = pdf.splitTextToSize(`${i + 1}. ${rec}`, pageWidth - 2 * margin - 5);
        pdf.text(recLines, margin, yPos);
        yPos += (recLines.length * 6) + 4;
      });

      pdf.save(`${String(analysis.business_name || 'Business').replace(/[^a-zA-Z0-9]/g, '_')}_Business_Report.pdf`);
    } catch (err) {
      console.error('PDF generation error:', err);
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }} className="text-center">
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} className="w-16 h-16 border-4 border-[#002FA7] border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Analyzing profile...</p>
        </motion.div>
      </div>
    );
  }

  if (error || !analysis) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full border border-border bg-card p-8 text-center">
          <p className="text-destructive font-semibold mb-4">{error || 'No analysis data available.'}</p>
          <Button onClick={() => navigate('/')} className="bg-[#002FA7] hover:bg-[#001F75] text-white">Back to Home</Button>
        </div>
      </div>
    );
  }

  const categoryColor = analysis.category === 'B2B' ? 'bg-[#002FA7]' : 'bg-[#FFD600]';
  const categoryTextColor = analysis.category === 'B2B' ? 'text-white' : 'text-[#0A0C10]';
  const scoreColor = analysis.business_score >= 7 ? '#00A651' : analysis.business_score >= 5 ? '#FFD600' : '#FF3B30';
  const interestBadgeColor = {
    'High': 'bg-[#00A651] text-white',
    'Medium': 'bg-[#FFD600] text-[#0A0C10]',
    'Low': 'bg-[#4B5563] text-white'
  }[analysis.interest_level] || 'bg-[#4B5563] text-white';

  const fadeInUp = {
    initial: { opacity: 0, y: 30 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: '-50px' },
    transition: { duration: 0.5, ease: 'easeOut' }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <motion.header
        style={{ opacity: headerOpacity }}
        className="border-b border-border bg-background/90 backdrop-blur-md sticky top-0 z-50"
      >
        <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}>
                <Button onClick={() => navigate('/')} variant="ghost" className="hover:bg-muted" data-testid="back-button">
                  <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
                </Button>
              </motion.div>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-[#002FA7] rounded-sm flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-white" strokeWidth={2} />
                </div>
                <h1 className="text-2xl font-bold text-foreground" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                  Business Intelligence Report
                </h1>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <ThemeToggle />
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button
                  onClick={downloadPDF}
                  disabled={downloadingPdf}
                  className="bg-[#00A651] hover:bg-[#008A43] text-white"
                  data-testid="download-pdf-button"
                >
                  <FileDown className="w-4 h-4 mr-2" />
                  <span className="text-sm" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                    {downloadingPdf ? 'Generating...' : 'Download PDF'}
                  </span>
                </Button>
              </motion.div>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button
                  onClick={copyToClipboard}
                  variant="outline"
                  className="border-border hover:bg-muted"
                  data-testid="copy-json-button"
                >
                  {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                  <span className="text-sm" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                    {copied ? 'Copied' : 'Export JSON'}
                  </span>
                </Button>
              </motion.div>
            </div>
          </div>
        </div>
      </motion.header>

      {/* Dashboard Content */}
      <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-8">
        {/* Executive Summary Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="border border-border bg-card p-8 mb-6 hover:shadow-lg transition-shadow duration-300"
          data-testid="executive-summary"
        >
          <div className="flex items-start justify-between mb-6">
            <div className="flex-1">
              <div className="flex items-center space-x-4 mb-4">
                {/* Profile Picture */}
                {analysis.profile_picture_url ? (
                  <motion.img
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.2 }}
                    src={analysis.profile_picture_url}
                    alt={analysis.business_name}
                    className="w-16 h-16 rounded-full object-cover border-2 border-[#002FA7]"
                    data-testid="profile-picture"
                    onError={(e) => { e.target.style.display = 'none'; }}
                  />
                ) : (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.2 }}
                    className="w-16 h-16 rounded-full bg-[#002FA7] flex items-center justify-center flex-shrink-0"
                    data-testid="profile-picture-fallback"
                  >
                    <span className="text-white text-xl font-bold">
                      {analysis.business_name?.charAt(0)?.toUpperCase() || 'B'}
                    </span>
                  </motion.div>
                )}
                <div>
                  <div className="flex items-center space-x-3 mb-1">
                    <motion.h2
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.2 }}
                      className="text-3xl font-bold text-foreground"
                      style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}
                      data-testid="business-name"
                    >
                      {analysis.business_name}
                    </motion.h2>
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.3 }}
                      className={`px-3 py-1 ${categoryColor} ${categoryTextColor} rounded-sm font-bold text-sm`}
                      data-testid="category-badge"
                    >
                      {analysis.category}
                    </motion.div>
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.4 }}
                      className={`px-3 py-1 ${interestBadgeColor} rounded-sm font-bold text-sm`}
                      data-testid="interest-badge"
                    >
                      {analysis.interest_level} Intent
                    </motion.div>
                  </div>
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 }}
                    className="text-sm text-muted-foreground break-all"
                    style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                    data-testid="profile-url"
                  >
                    {analysis.url}
                  </motion.p>
                </div>
              </div>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
                className="flex items-center space-x-2 text-muted-foreground"
              >
                <Users className="w-4 h-4" strokeWidth={1.5} />
                <span className="text-sm font-semibold" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }} data-testid="followers-count">
                  {analysis.followers_count} followers
                </span>
              </motion.div>
            </div>
            
            {/* Business Score */}
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.7, type: 'spring', stiffness: 100 }}
              className="text-center border-l border-border pl-8"
              data-testid="business-score-section"
            >
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-muted-foreground mb-2" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Business Score
              </p>
              <div className="relative inline-block">
                <svg className="w-32 h-32" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="50" fill="none" stroke="hsl(var(--border))" strokeWidth="8" />
                  <motion.circle
                    initial={{ strokeDasharray: '0 314' }}
                    animate={{ strokeDasharray: `${(analysis.business_score / 10) * 314} 314` }}
                    transition={{ duration: 1.5, ease: 'easeOut', delay: 0.8 }}
                    cx="60" cy="60" r="50" fill="none" stroke={scoreColor} strokeWidth="8" strokeLinecap="round" transform="rotate(-90 60 60)"
                  />
                </svg>
                <motion.div
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 1, type: 'spring', stiffness: 200 }}
                  className="absolute inset-0 flex flex-col items-center justify-center"
                >
                  <span className="text-4xl font-bold text-foreground" data-testid="business-score">{analysis.business_score}</span>
                  <span className="text-sm text-muted-foreground">/10</span>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </motion.div>

        {/* Key Insights Grid */}
        <div className="grid md:grid-cols-3 gap-6 mb-6">
          {/* Identified Services */}
          <motion.div {...fadeInUp} whileHover={{ y: -5 }} className="border border-border p-6 bg-card hover:shadow-lg transition-all duration-300" data-testid="services-card">
            <div className="flex items-center space-x-2 mb-4">
              <Target className="w-5 h-5 text-[#002FA7] dark:text-[#4D8AFF]" strokeWidth={1.5} />
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Identified Services</p>
            </div>
            <div className="space-y-2">
              {analysis.service_tags.map((tag, index) => (
                <motion.div key={index} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.1 }} className="flex items-center justify-between" data-testid={`service-tag-${index}`}>
                  <span className="text-sm text-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>{tag.name}</span>
                  <span className="text-xs px-2 py-1 bg-muted text-muted-foreground rounded-sm">{tag.confidence}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Target Audience */}
          <motion.div {...fadeInUp} whileHover={{ y: -5 }} className="border border-border p-6 bg-card hover:shadow-lg transition-all duration-300" data-testid="target-audience-card">
            <div className="flex items-center space-x-2 mb-4">
              <Users className="w-5 h-5 text-[#002FA7] dark:text-[#4D8AFF]" strokeWidth={1.5} />
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Target Audience</p>
            </div>
            <p className="text-base leading-relaxed text-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }} data-testid="target-audience">{analysis.target_audience}</p>
          </motion.div>

          {/* Content Themes */}
          <motion.div {...fadeInUp} whileHover={{ y: -5 }} className="border border-border p-6 bg-card hover:shadow-lg transition-all duration-300" data-testid="content-themes-card">
            <div className="flex items-center space-x-2 mb-4">
              <Star className="w-5 h-5 text-[#002FA7] dark:text-[#4D8AFF]" strokeWidth={1.5} />
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Content Themes</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {analysis.content_themes.map((theme, index) => (
                <motion.div key={index} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: index * 0.1 }} whileHover={{ scale: 1.05 }} className="px-3 py-1 bg-[#002FA7] text-white rounded-sm text-sm font-medium" data-testid={`content-theme-${index}`}>
                  {theme}
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Keywords/Tags */}
        <motion.div {...fadeInUp} whileHover={{ y: -3 }} className="border border-border p-6 bg-card mb-6 hover:shadow-lg transition-all duration-300" data-testid="keywords-card">
          <div className="flex items-center space-x-2 mb-4">
            <Tag className="w-5 h-5 text-[#002FA7] dark:text-[#4D8AFF]" strokeWidth={1.5} />
            <p className="text-xs tracking-[0.2em] uppercase font-bold text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Extracted Keywords</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {analysis.keywords.map((keyword, index) => (
              <motion.div key={index} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: index * 0.05 }} whileHover={{ scale: 1.05, y: -2 }} className="px-3 py-2 bg-muted border border-border rounded-sm text-sm text-foreground" data-testid={`keyword-${index}`}>
                {keyword}
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Engagement Metrics */}
        {analysis.engagement_metrics && (
          <motion.div {...fadeInUp} whileHover={{ y: -3 }} className="border border-border p-6 bg-card mb-6 hover:shadow-lg transition-all duration-300" data-testid="engagement-metrics-card">
            <div className="flex items-center space-x-2 mb-6">
              <Activity className="w-5 h-5 text-[#002FA7] dark:text-[#4D8AFF]" strokeWidth={1.5} />
              <h3 className="text-xl font-bold text-foreground" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>Engagement Metrics</h3>
              <span className="px-2 py-1 bg-muted text-xs text-muted-foreground rounded-sm">Based on {analysis.engagement_metrics.post_count} posts</span>
            </div>
            <div className="grid md:grid-cols-4 gap-6">
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }} className="text-center p-4 bg-muted border border-border rounded-sm">
                <ThumbsUp className="w-8 h-8 text-[#FF3B30] mx-auto mb-3" strokeWidth={1.5} />
                <p className="text-2xl font-bold text-foreground mb-1">{analysis.engagement_metrics.avg_likes.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Avg Likes</p>
                <p className="text-xs text-muted-foreground mt-1">Total: {analysis.engagement_metrics.total_likes.toLocaleString()}</p>
              </motion.div>
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }} className="text-center p-4 bg-muted border border-border rounded-sm">
                <MessageCircle className="w-8 h-8 text-[#002FA7] dark:text-[#4D8AFF] mx-auto mb-3" strokeWidth={1.5} />
                <p className="text-2xl font-bold text-foreground mb-1">{analysis.engagement_metrics.avg_comments.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Avg Comments</p>
                <p className="text-xs text-muted-foreground mt-1">Total: {analysis.engagement_metrics.total_comments.toLocaleString()}</p>
              </motion.div>
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }} className="text-center p-4 bg-muted border border-border rounded-sm">
                <Eye className="w-8 h-8 text-[#FFD600] mx-auto mb-3" strokeWidth={1.5} />
                <p className="text-2xl font-bold text-foreground mb-1">{analysis.engagement_metrics.avg_video_views.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Avg Video Views</p>
              </motion.div>
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.4 }} className="text-center p-4 bg-gradient-to-br from-[#002FA7] to-[#0052FF] rounded-sm">
                <TrendingUp className="w-8 h-8 text-white mx-auto mb-3" strokeWidth={1.5} />
                <p className="text-2xl font-bold text-white mb-1">{analysis.engagement_metrics.engagement_rate}%</p>
                <p className="text-xs text-white" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Engagement Rate</p>
                <p className="text-xs text-white/80 mt-1">
                  {analysis.engagement_metrics.engagement_rate >= 3 ? 'Excellent' : analysis.engagement_metrics.engagement_rate >= 1 ? 'Good' : 'Needs Work'}
                </p>
              </motion.div>
            </div>
          </motion.div>
        )}

        {/* AI Insight & Strategy */}
        <motion.div {...fadeInUp} whileHover={{ y: -3 }} className="border border-border bg-muted p-8 mb-6 hover:shadow-lg transition-all duration-300" data-testid="ai-insight-card">
          <div className="flex items-start space-x-4">
            <motion.div initial={{ rotate: -10, scale: 0.9 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 200 }} className="w-12 h-12 bg-[#002FA7] rounded-sm flex items-center justify-center flex-shrink-0">
              <Lightbulb className="w-6 h-6 text-white" strokeWidth={2} />
            </motion.div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-foreground mb-3" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>AI-Generated Insight</h3>
              <p className="text-base leading-relaxed text-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }} data-testid="ai-insight">{analysis.ai_insight}</p>
            </div>
          </div>
        </motion.div>

        {/* Recommendations */}
        <motion.div {...fadeInUp} className="border border-[#002FA7] bg-card p-8" data-testid="recommendations-card">
          <h3 className="text-2xl font-bold text-foreground mb-6 pb-4 border-b border-border" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
            Actionable Recommendations
          </h3>
          <div className="grid md:grid-cols-2 gap-4">
            {analysis.recommendations.map((recommendation, index) => (
              <motion.div key={index} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.1 }} whileHover={{ scale: 1.02, x: 5 }} className="flex items-start space-x-3 p-4 bg-muted border border-border rounded-sm" data-testid={`recommendation-${index}`}>
                <div className="w-6 h-6 bg-[#002FA7] rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold">{index + 1}</div>
                <p className="text-sm text-foreground leading-relaxed" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>{recommendation}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Hidden JSON for Export */}
        <div className="hidden">
          <pre data-testid="json-output">{JSON.stringify(analysis, null, 2)}</pre>
        </div>
      </div>
    </div>
  );
};

export default AnalysisDashboard;
