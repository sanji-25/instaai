import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import axios from 'axios';
import { ArrowLeft, TrendingUp, Copy, Check, Users, Target, Star, Lightbulb, Tag, FileDown, Mail, ThumbsUp, MessageCircle, Eye, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AnalysisDashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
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

  const downloadPDF = async () => {
    if (!analysis) return;
    
    try {
      setDownloadingPdf(true);
      
      // Create PDF
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 20;
      let yPos = margin;
      
      // Title
      pdf.setFontSize(24);
      pdf.setTextColor(10, 12, 16);
      pdf.text('Business Intelligence Report', margin, yPos);
      yPos += 15;
      
      // Business Name and Category
      pdf.setFontSize(18);
      pdf.text(analysis.business_name, margin, yPos);
      
      // Category Badge
      pdf.setFontSize(10);
      if (analysis.category === 'B2B') {
        pdf.setFillColor(0, 47, 167);
        pdf.setTextColor(255, 255, 255);
      } else {
        pdf.setFillColor(255, 214, 0);
        pdf.setTextColor(10, 12, 16);
      }
      pdf.rect(margin + 80, yPos - 5, 15, 6, 'F');
      pdf.text(analysis.category, margin + 82, yPos);
      yPos += 12;
      
      // URL
      pdf.setFontSize(9);
      pdf.setTextColor(75, 85, 99);
      pdf.text(analysis.url, margin, yPos);
      yPos += 8;
      
      // Followers
      pdf.text(`${analysis.followers_count} followers`, margin, yPos);
      yPos += 15;
      
      // Business Score
      pdf.setFontSize(12);
      pdf.setTextColor(10, 12, 16);
      pdf.text('BUSINESS SCORE', margin, yPos);
      pdf.setFontSize(32);
      const scoreColor = analysis.business_score >= 7 ? [0, 166, 81] : analysis.business_score >= 5 ? [255, 214, 0] : [255, 59, 48];
      pdf.setTextColor(...scoreColor);
      pdf.text(`${analysis.business_score}/10`, margin, yPos + 12);
      yPos += 25;
      
      // Services
      pdf.setFontSize(12);
      pdf.setTextColor(10, 12, 16);
      pdf.text('IDENTIFIED SERVICES', margin, yPos);
      yPos += 8;
      pdf.setFontSize(10);
      pdf.setTextColor(75, 85, 99);
      analysis.service_tags.forEach((tag, i) => {
        if (yPos > pageHeight - 30) {
          pdf.addPage();
          yPos = margin;
        }
        pdf.text(`• ${tag.name} (${tag.confidence})`, margin + 5, yPos);
        yPos += 6;
      });
      yPos += 10;
      
      // Target Audience
      pdf.setFontSize(12);
      pdf.setTextColor(10, 12, 16);
      pdf.text('TARGET AUDIENCE', margin, yPos);
      yPos += 8;
      pdf.setFontSize(10);
      pdf.setTextColor(75, 85, 99);
      const audienceLines = pdf.splitTextToSize(analysis.target_audience, pageWidth - 2 * margin);
      pdf.text(audienceLines, margin, yPos);
      yPos += (audienceLines.length * 6) + 10;
      
      // Content Themes
      if (yPos > pageHeight - 40) {
        pdf.addPage();
        yPos = margin;
      }
      pdf.setFontSize(12);
      pdf.setTextColor(10, 12, 16);
      pdf.text('CONTENT THEMES', margin, yPos);
      yPos += 8;
      pdf.setFontSize(10);
      pdf.text(analysis.content_themes.join(', '), margin, yPos);
      yPos += 15;
      
      // Keywords
      if (yPos > pageHeight - 30) {
        pdf.addPage();
        yPos = margin;
      }
      pdf.setFontSize(12);
      pdf.setTextColor(10, 12, 16);
      pdf.text('EXTRACTED KEYWORDS', margin, yPos);
      yPos += 8;
      pdf.setFontSize(10);
      pdf.setTextColor(75, 85, 99);
      pdf.text(analysis.keywords.join(', '), margin, yPos);
      yPos += 15;
      
      // AI Insight
      if (yPos > pageHeight - 50) {
        pdf.addPage();
        yPos = margin;
      }
      pdf.setFontSize(12);
      pdf.setTextColor(10, 12, 16);
      pdf.text('AI-GENERATED INSIGHT', margin, yPos);
      yPos += 8;
      pdf.setFontSize(10);
      pdf.setTextColor(75, 85, 99);
      const insightLines = pdf.splitTextToSize(analysis.ai_insight, pageWidth - 2 * margin);
      pdf.text(insightLines, margin, yPos);
      yPos += (insightLines.length * 6) + 15;
      
      // Recommendations
      if (yPos > pageHeight - 60) {
        pdf.addPage();
        yPos = margin;
      }
      pdf.setFontSize(12);
      pdf.setTextColor(10, 12, 16);
      pdf.text('ACTIONABLE RECOMMENDATIONS', margin, yPos);
      yPos += 8;
      pdf.setFontSize(10);
      pdf.setTextColor(75, 85, 99);
      analysis.recommendations.forEach((rec, i) => {
        if (yPos > pageHeight - 20) {
          pdf.addPage();
          yPos = margin;
        }
        const recLines = pdf.splitTextToSize(`${i + 1}. ${rec}`, pageWidth - 2 * margin - 5);
        pdf.text(recLines, margin, yPos);
        yPos += (recLines.length * 6) + 4;
      });
      
      // Save PDF
      pdf.save(`${analysis.business_name.replace(/[^a-zA-Z0-9]/g, '_')}_Business_Report.pdf`);
      
    } catch (error) {
      console.error('PDF generation error:', error);
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="text-center"
        >
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            className="w-16 h-16 border-4 border-[#002FA7] border-t-transparent rounded-full mx-auto mb-4"
          />
          <p className="text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Analyzing profile...</p>
        </motion.div>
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

  const fadeInUp = {
    initial: { opacity: 0, y: 30 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: '-50px' },
    transition: { duration: 0.5, ease: 'easeOut' }
  };

  const staggerContainer = {
    initial: {},
    whileInView: {
      transition: {
        staggerChildren: 0.1
      }
    },
    viewport: { once: true, margin: '-50px' }
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <motion.header
        style={{ opacity: headerOpacity }}
        className="border-b border-[#E5E7EB] bg-white/90 backdrop-blur-md sticky top-0 z-50"
      >
        <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}>
                <Button
                  onClick={() => navigate('/')}
                  variant="ghost"
                  className="hover:bg-[#F3F4F6]"
                  data-testid="back-button"
                >
                  <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
                </Button>
              </motion.div>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-[#002FA7] rounded-sm flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-white" strokeWidth={2} />
                </div>
                <h1 className="text-2xl font-bold text-[#0A0C10]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                  Business Intelligence Report
                </h1>
              </div>
            </div>
            <div className="flex items-center space-x-3">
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
                  className="border-[#E5E7EB] hover:bg-[#F3F4F6]"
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
          className="border border-[#E5E7EB] bg-white p-8 mb-6 hover:shadow-lg transition-shadow duration-300"
          data-testid="executive-summary"
        >
          <div className="flex items-start justify-between mb-6">
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-2">
                <motion.h2
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 }}
                  className="text-3xl font-bold text-[#0A0C10]"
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
                className="text-sm text-[#4B5563] mb-4 break-all"
                style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                data-testid="profile-url"
              >
                {analysis.url}
              </motion.p>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
                className="flex items-center space-x-2 text-[#4B5563]"
              >
                <Users className="w-4 h-4" strokeWidth={1.5} />
                <span className="text-sm" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }} data-testid="followers-count">
                  {analysis.followers_count} followers
                </span>
              </motion.div>
            </div>
            
            {/* Business Score */}
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.7, type: 'spring', stiffness: 100 }}
              className="text-center border-l border-[#E5E7EB] pl-8"
              data-testid="business-score-section"
            >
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
                  <motion.circle
                    initial={{ strokeDasharray: '0 314' }}
                    animate={{ strokeDasharray: `${(analysis.business_score / 10) * 314} 314` }}
                    transition={{ duration: 1.5, ease: 'easeOut', delay: 0.8 }}
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke={scoreColor}
                    strokeWidth="8"
                    strokeLinecap="round"
                    transform="rotate(-90 60 60)"
                  />
                </svg>
                <motion.div
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 1, type: 'spring', stiffness: 200 }}
                  className="absolute inset-0 flex flex-col items-center justify-center"
                >
                  <span className="text-4xl font-bold text-[#0A0C10]" data-testid="business-score">
                    {analysis.business_score}
                  </span>
                  <span className="text-sm text-[#4B5563]">/10</span>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </motion.div>

        {/* Key Insights Grid */}
        <motion.div
          variants={staggerContainer}
          initial="initial"
          whileInView="whileInView"
          className="grid md:grid-cols-3 gap-6 mb-6"
        >
          {/* Identified Services */}
          <motion.div
            variants={fadeInUp}
            whileHover={{ y: -5 }}
            className="border border-[#E5E7EB] p-6 bg-white hover:shadow-lg transition-all duration-300"
            data-testid="services-card"
          >
            <div className="flex items-center space-x-2 mb-4">
              <Target className="w-5 h-5 text-[#002FA7]" strokeWidth={1.5} />
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Identified Services
              </p>
            </div>
            <div className="space-y-2">
              {analysis.service_tags.map((tag, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-center justify-between"
                  data-testid={`service-tag-${index}`}
                >
                  <span className="text-sm text-[#0A0C10]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                    {tag.name}
                  </span>
                  <span className="text-xs px-2 py-1 bg-[#F3F4F6] text-[#4B5563] rounded-sm">
                    {tag.confidence}
                  </span>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Target Audience */}
          <motion.div
            variants={fadeInUp}
            whileHover={{ y: -5 }}
            className="border border-[#E5E7EB] p-6 bg-white hover:shadow-lg transition-all duration-300"
            data-testid="target-audience-card"
          >
            <div className="flex items-center space-x-2 mb-4">
              <Users className="w-5 h-5 text-[#002FA7]" strokeWidth={1.5} />
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Target Audience
              </p>
            </div>
            <p className="text-base leading-relaxed text-[#0A0C10]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }} data-testid="target-audience">
              {analysis.target_audience}
            </p>
          </motion.div>

          {/* Content Themes */}
          <motion.div
            variants={fadeInUp}
            whileHover={{ y: -5 }}
            className="border border-[#E5E7EB] p-6 bg-white hover:shadow-lg transition-all duration-300"
            data-testid="content-themes-card"
          >
            <div className="flex items-center space-x-2 mb-4">
              <Star className="w-5 h-5 text-[#002FA7]" strokeWidth={1.5} />
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Content Themes
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {analysis.content_themes.map((theme, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.1 }}
                  whileHover={{ scale: 1.05 }}
                  className="px-3 py-1 bg-[#002FA7] text-white rounded-sm text-sm font-medium"
                  data-testid={`content-theme-${index}`}
                >
                  {theme}
                </motion.div>
              ))}
            </div>
          </motion.div>
        </motion.div>

        {/* Keywords/Tags */}
        <motion.div
          {...fadeInUp}
          whileHover={{ y: -3 }}
          className="border border-[#E5E7EB] p-6 bg-white mb-6 hover:shadow-lg transition-all duration-300"
          data-testid="keywords-card"
        >
          <div className="flex items-center space-x-2 mb-4">
            <Tag className="w-5 h-5 text-[#002FA7]" strokeWidth={1.5} />
            <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
              Extracted Keywords
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {analysis.keywords.map((keyword, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.05 }}
                whileHover={{ scale: 1.05, y: -2 }}
                className="px-3 py-2 bg-[#F3F4F6] border border-[#E5E7EB] rounded-sm text-sm text-[#0A0C10]"
                data-testid={`keyword-${index}`}
              >
                {keyword}
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Engagement Metrics */}
        {analysis.engagement_metrics && (
          <motion.div
            {...fadeInUp}
            whileHover={{ y: -3 }}
            className="border border-[#E5E7EB] p-6 bg-white mb-6 hover:shadow-lg transition-all duration-300"
            data-testid="engagement-metrics-card"
          >
            <div className="flex items-center space-x-2 mb-6">
              <Activity className="w-5 h-5 text-[#002FA7]" strokeWidth={1.5} />
              <h3 className="text-xl font-bold text-[#0A0C10]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                Engagement Metrics
              </h3>
              <span className="px-2 py-1 bg-[#F3F4F6] text-xs text-[#4B5563] rounded-sm">
                Based on {analysis.engagement_metrics.post_count} posts
              </span>
            </div>
            
            <div className="grid md:grid-cols-4 gap-6">
              {/* Average Likes */}
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 }}
                className="text-center p-4 bg-[#F3F4F6] border border-[#E5E7EB] rounded-sm"
              >
                <ThumbsUp className="w-8 h-8 text-[#FF3B30] mx-auto mb-3" strokeWidth={1.5} />
                <p className="text-2xl font-bold text-[#0A0C10] mb-1">{analysis.engagement_metrics.avg_likes.toLocaleString()}</p>
                <p className="text-xs text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Avg Likes</p>
                <p className="text-xs text-[#4B5563] mt-1">Total: {analysis.engagement_metrics.total_likes.toLocaleString()}</p>
              </motion.div>

              {/* Average Comments */}
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2 }}
                className="text-center p-4 bg-[#F3F4F6] border border-[#E5E7EB] rounded-sm"
              >
                <MessageCircle className="w-8 h-8 text-[#002FA7] mx-auto mb-3" strokeWidth={1.5} />
                <p className="text-2xl font-bold text-[#0A0C10] mb-1">{analysis.engagement_metrics.avg_comments.toLocaleString()}</p>
                <p className="text-xs text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Avg Comments</p>
                <p className="text-xs text-[#4B5563] mt-1">Total: {analysis.engagement_metrics.total_comments.toLocaleString()}</p>
              </motion.div>

              {/* Average Video Views */}
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 }}
                className="text-center p-4 bg-[#F3F4F6] border border-[#E5E7EB] rounded-sm"
              >
                <Eye className="w-8 h-8 text-[#FFD600] mx-auto mb-3" strokeWidth={1.5} />
                <p className="text-2xl font-bold text-[#0A0C10] mb-1">{analysis.engagement_metrics.avg_video_views.toLocaleString()}</p>
                <p className="text-xs text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Avg Video Views</p>
                <p className="text-xs text-[#4B5563] mt-1">Per video post</p>
              </motion.div>

              {/* Engagement Rate */}
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.4 }}
                className="text-center p-4 bg-gradient-to-br from-[#002FA7] to-[#0052FF] rounded-sm"
              >
                <TrendingUp className="w-8 h-8 text-white mx-auto mb-3" strokeWidth={1.5} />
                <p className="text-2xl font-bold text-white mb-1">{analysis.engagement_metrics.engagement_rate}%</p>
                <p className="text-xs text-white" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Engagement Rate</p>
                <p className="text-xs text-white/80 mt-1">
                  {analysis.engagement_metrics.engagement_rate >= 3 ? 'Excellent' : 
                   analysis.engagement_metrics.engagement_rate >= 1 ? 'Good' : 'Needs Work'}
                </p>
              </motion.div>
            </div>
          </motion.div>
        )}

        {/* AI Insight & Strategy */}
        <motion.div
          {...fadeInUp}
          whileHover={{ y: -3 }}
          className="border border-[#E5E7EB] bg-[#F3F4F6] p-8 mb-6 hover:shadow-lg transition-all duration-300"
          data-testid="ai-insight-card"
        >
          <div className="flex items-start space-x-4">
            <motion.div
              initial={{ rotate: -10, scale: 0.9 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 200 }}
              className="w-12 h-12 bg-[#002FA7] rounded-sm flex items-center justify-center flex-shrink-0"
            >
              <Lightbulb className="w-6 h-6 text-white" strokeWidth={2} />
            </motion.div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-[#0A0C10] mb-3" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                AI-Generated Insight
              </h3>
              <p className="text-base leading-relaxed text-[#0A0C10]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }} data-testid="ai-insight">
                {analysis.ai_insight}
              </p>
            </div>
          </div>
        </motion.div>

        {/* Recommendations */}
        <motion.div
          {...fadeInUp}
          className="border border-[#002FA7] bg-white p-8"
          data-testid="recommendations-card"
        >
          <h3 className="text-2xl font-bold text-[#0A0C10] mb-6 pb-4 border-b border-[#E5E7EB]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
            Actionable Recommendations
          </h3>
          <div className="grid md:grid-cols-2 gap-4">
            {analysis.recommendations.map((recommendation, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ scale: 1.02, x: 5 }}
                className="flex items-start space-x-3 p-4 bg-[#F3F4F6] border border-[#E5E7EB] rounded-sm"
                data-testid={`recommendation-${index}`}
              >
                <div className="w-6 h-6 bg-[#002FA7] rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold">
                  {index + 1}
                </div>
                <p className="text-sm text-[#0A0C10] leading-relaxed" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                  {recommendation}
                </p>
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