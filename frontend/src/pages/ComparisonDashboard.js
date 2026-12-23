import { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import axios from 'axios';
import ThemeToggle from '@/components/ThemeToggle';
import { ArrowLeft, TrendingUp, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || '';
const API = `${BACKEND_URL}/api`;

const ComparisonDashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const { profile1, profile2 } = location.state || {};

  const compareProfiles = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const response = await axios.post(`${API}/compare`, { profile1, profile2 });
      setComparison(response.data);
    } catch (err) {
      console.error('Comparison error:', err);
      setError(err.response?.data?.detail || 'Failed to compare profiles. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [profile1, profile2]);

  useEffect(() => {
    if (!profile1 || !profile2) {
      navigate('/');
      return;
    }
    compareProfiles();
  }, [profile1, profile2, navigate, compareProfiles]);

  const copyToClipboard = () => {
    if (!comparison) return;
    const jsonData = JSON.stringify(comparison, null, 2);
    navigator.clipboard.writeText(jsonData);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            className="w-16 h-16 border-4 border-[#002FA7] border-t-transparent rounded-full mx-auto mb-4"
          />
          <p className="text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Comparing profiles...</p>
        </motion.div>
      </div>
    );
  }

  if (error || !comparison) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full border border-border bg-card p-8 text-center">
          <p className="text-destructive font-semibold mb-4">{error || 'No comparison data available.'}</p>
          <Button onClick={() => navigate('/')} className="bg-[#002FA7] hover:bg-[#001F75] text-white">Back to Home</Button>
        </div>
      </div>
    );
  }

  const ProfileCard = ({ analysis, profileNum, avatarUrl }) => {
    const categoryColor = analysis.category === 'B2B' ? 'bg-[#002FA7]' : 'bg-[#FFD600]';
    const categoryTextColor = analysis.category === 'B2B' ? 'text-white' : 'text-[#0A0C10]';
    const interestLevelColor = {
      'High': 'bg-[#00A651]',
      'Medium': 'bg-[#FFD600]',
      'Low': 'bg-[#4B5563]'
    }[analysis.interest_level] || 'bg-[#4B5563]';
    
    const scoreColor = analysis.business_score >= 7 ? '#00A651' : analysis.business_score >= 5 ? '#FFD600' : '#FF3B30';

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        whileHover={{ y: -5 }}
        className="border border-border bg-card hover:shadow-lg transition-all duration-300"
        data-testid={`profile-${profileNum}-card`}
      >
        {/* Profile Header */}
        <div className="p-6 border-b border-border bg-muted">
          <div className="flex items-center space-x-4 mb-3">
            <img
              src={analysis.profile_picture_url || avatarUrl}
              alt={`Profile ${profileNum}`}
              className="w-16 h-16 rounded-sm object-cover border border-border"
              data-testid={`profile-${profileNum}-avatar`}
              onError={(e) => { e.currentTarget.src = avatarUrl; }}
            />
            <div className="flex-1">
              <h3 className="text-xl font-bold text-foreground mb-2" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }} data-testid={`profile-${profileNum}-name`}>
                {analysis.business_name}
              </h3>
              <div className="flex items-center space-x-2">
                <div className={`px-3 py-1 ${categoryColor} ${categoryTextColor} rounded-sm font-bold text-xs`} data-testid={`profile-${profileNum}-category`}>
                  {analysis.category}
                </div>
                <span className="text-xs text-muted-foreground" data-testid={`profile-${profileNum}-followers`}>
                  {analysis.followers_count} followers
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Metrics */}
        <div className="p-6 space-y-6">
          {/* Business Score */}
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-muted-foreground mb-2" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Business Score
              </p>
              <div className={`inline-block px-4 py-2 rounded-sm font-bold text-2xl`} style={{ backgroundColor: scoreColor, color: 'white' }} data-testid={`profile-${profileNum}-score`}>
                {analysis.business_score}/10
              </div>
            </div>
            <div className={`px-3 py-2 ${interestLevelColor} text-white rounded-sm font-bold text-sm`} data-testid={`profile-${profileNum}-interest`}>
              {analysis.interest_level} Intent
            </div>
          </div>

          {/* Target Audience */}
          <div>
            <p className="text-xs tracking-[0.2em] uppercase font-bold text-muted-foreground mb-2" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
              Target Audience
            </p>
            <p className="text-sm text-foreground" data-testid={`profile-${profileNum}-audience`}>
              {analysis.target_audience}
            </p>
          </div>

          {/* Service Tags */}
          <div>
            <p className="text-xs tracking-[0.2em] uppercase font-bold text-muted-foreground mb-2" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
              Services
            </p>
            <div className="flex flex-wrap gap-2">
              {analysis.service_tags.map((tag, index) => (
                <div
                  key={index}
                  className="px-2 py-1 bg-muted border border-border rounded-sm text-xs font-medium text-foreground"
                  data-testid={`profile-${profileNum}-service-${index}`}
                >
                  {tag.name}
                </div>
              ))}
            </div>
          </div>

          {/* Content Themes */}
          <div>
            <p className="text-xs tracking-[0.2em] uppercase font-bold text-muted-foreground mb-2" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
              Content Themes
            </p>
            <div className="flex flex-wrap gap-2">
              {analysis.content_themes.map((theme, index) => (
                <div
                  key={index}
                  className="px-2 py-1 bg-[#002FA7] text-white rounded-sm text-xs font-medium"
                  data-testid={`profile-${profileNum}-theme-${index}`}
                >
                  {theme}
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="border-b border-border bg-background/90 backdrop-blur-md sticky top-0 z-50"
      >
        <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button
                onClick={() => navigate('/')}
                variant="ghost"
                className="hover:bg-muted"
                data-testid="back-button"
              >
                <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
              </Button>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-[#002FA7] rounded-sm flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-white" strokeWidth={2} />
                </div>
                <h1 className="text-2xl font-bold text-foreground" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                  Competitor Comparison
                </h1>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <ThemeToggle />
              <div className="text-xs tracking-[0.2em] uppercase font-bold text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Market Analysis
              </div>
            </div>
          </div>
        </div>
      </motion.header>

      {/* Dashboard Content */}
      <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-8">
        {/* Side-by-Side Profiles */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="grid md:grid-cols-2 gap-6 mb-8"
        >
          <ProfileCard
            analysis={comparison.profile1_analysis}
            profileNum={1}
            avatarUrl="https://images.pexels.com/photos/15863044/pexels-photo-15863044.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"
          />
          <ProfileCard
            analysis={comparison.profile2_analysis}
            profileNum={2}
            avatarUrl="https://images.unsplash.com/photo-1769984867572-10dea95bd4f1?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NTJ8MHwxfHNlYXJjaHwxfHxtaW5pbWFsaXN0JTIwY29mZmVlJTIwc2hvcCUyMGxvZ298ZW58MHx8fHwxNzc1NzIyNTQ5fDA&ixlib=rb-4.1.0&q=85"
          />
        </motion.div>

        {/* Market Gap Analysis */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          whileHover={{ y: -3 }}
          className="border border-border bg-card p-8 mb-8 hover:shadow-lg transition-all duration-300"
          data-testid="market-gap-analysis"
        >
          <h2 className="text-2xl sm:text-3xl tracking-tight font-semibold text-foreground mb-6 pb-4 border-b border-border" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
            Market Gap Analysis
          </h2>

          <div className="grid md:grid-cols-3 gap-6">
            {/* Unique to Profile 1 */}
            <div className="border-r border-border pr-6" data-testid="unique-profile1">
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#002FA7] mb-3" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Unique to Profile 1
              </p>
              <ul className="space-y-2">
                {comparison.market_gap_analysis.unique_to_profile1.length > 0 ? (
                  comparison.market_gap_analysis.unique_to_profile1.map((item, index) => (
                    <li key={index} className="flex items-start space-x-2">
                      <span className="w-1.5 h-1.5 bg-[#002FA7] rounded-full mt-2"></span>
                      <span className="text-sm text-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>{item}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-sm text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>None identified</li>
                )}
              </ul>
            </div>

            {/* Shared Services */}
            <div className="border-r border-border pr-6" data-testid="shared-services">
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#00A651] mb-3" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Shared Services
              </p>
              <ul className="space-y-2">
                {comparison.market_gap_analysis.shared_services.length > 0 ? (
                  comparison.market_gap_analysis.shared_services.map((item, index) => (
                    <li key={index} className="flex items-start space-x-2">
                      <span className="w-1.5 h-1.5 bg-[#00A651] rounded-full mt-2"></span>
                      <span className="text-sm text-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>{item}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-sm text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>None identified</li>
                )}
              </ul>
            </div>

            {/* Unique to Profile 2 */}
            <div data-testid="unique-profile2">
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#FFD600] mb-3" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Unique to Profile 2
              </p>
              <ul className="space-y-2">
                {comparison.market_gap_analysis.unique_to_profile2.length > 0 ? (
                  comparison.market_gap_analysis.unique_to_profile2.map((item, index) => (
                    <li key={index} className="flex items-start space-x-2">
                      <span className="w-1.5 h-1.5 bg-[#FFD600] rounded-full mt-2"></span>
                      <span className="text-sm text-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>{item}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-sm text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>None identified</li>
                )}
              </ul>
            </div>
          </div>

          {/* Competitive Advantages */}
          <div className="grid md:grid-cols-2 gap-6 mt-8 pt-6 border-t border-border">
            <div className="p-4 bg-muted border border-border rounded-sm" data-testid="competitive-advantage-1">
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-muted-foreground mb-2" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Profile 1 Advantage
              </p>
              <p className="text-sm text-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                {comparison.market_gap_analysis.competitive_advantage_1}
              </p>
            </div>
            <div className="p-4 bg-muted border border-border rounded-sm" data-testid="competitive-advantage-2">
              <p className="text-xs tracking-[0.2em] uppercase font-bold text-muted-foreground mb-2" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                Profile 2 Advantage
              </p>
              <p className="text-sm text-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                {comparison.market_gap_analysis.competitive_advantage_2}
              </p>
            </div>
          </div>
        </motion.div>

        {/* JSON Export Panel - Terminal Style */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
          className="border border-[#22C55E] bg-[#0A0C10] p-6 rounded-sm"
          data-testid="json-export-panel"
        >
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#22C55E]" style={{ fontFamily: 'IBM Plex Mono, monospace' }}>
              System Integration - JSON Output
            </p>
            <Button
              onClick={copyToClipboard}
              variant="ghost"
              className="text-[#22C55E] hover:bg-[#22C55E]/10"
              data-testid="copy-json-button"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span className="ml-2 text-sm" style={{ fontFamily: 'IBM Plex Mono, monospace' }}>
                {copied ? 'Copied' : 'Copy'}
              </span>
            </Button>
          </div>
          <pre className="text-[#22C55E] text-sm overflow-x-auto" style={{ fontFamily: 'IBM Plex Mono, monospace' }} data-testid="json-output">
            {JSON.stringify(comparison, null, 2)}
          </pre>
        </motion.div>
      </div>
    </div>
  );
};

export default ComparisonDashboard;