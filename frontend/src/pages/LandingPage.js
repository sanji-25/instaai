import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { ArrowRight, TrendingUp, Target, Zap, Sparkles, BarChart3, Layers, LogOut, User, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

const LandingPage = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [comparisonMode, setComparisonMode] = useState(false);
  const [profile1Url, setProfile1Url] = useState('');
  const [profile1Bio, setProfile1Bio] = useState('');
  const [profile1Captions, setProfile1Captions] = useState('');
  const [profile2Url, setProfile2Url] = useState('');
  const [profile2Bio, setProfile2Bio] = useState('');
  const [profile2Captions, setProfile2Captions] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAnalyze = () => {
    if (!profile1Url) return;

    const profile1Data = {
      url: profile1Url,
      bio: profile1Bio,
      captions: profile1Captions
    };

    if (comparisonMode && profile2Url) {
      const profile2Data = {
        url: profile2Url,
        bio: profile2Bio,
        captions: profile2Captions
      };
      navigate('/comparison', { state: { profile1: profile1Data, profile2: profile2Data } });
    } else {
      navigate('/analysis', { state: { profile: profile1Data } });
    }
  };

  const fadeInUp = {
    initial: { opacity: 0, y: 30 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, ease: 'easeOut' }
  };

  const staggerChildren = {
    animate: {
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  return (
    <div className="min-h-screen bg-white overflow-hidden">
      {/* Animated Background Elements */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <motion.div
          className="absolute top-20 right-20 w-64 h-64 bg-[#002FA7]/5 rounded-full blur-3xl"
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.3, 0.5, 0.3],
          }}
          transition={{
            duration: 8,
            repeat: Infinity,
            ease: 'easeInOut'
          }}
        />
        <motion.div
          className="absolute bottom-20 left-20 w-80 h-80 bg-[#FFD600]/5 rounded-full blur-3xl"
          animate={{
            scale: [1, 1.3, 1],
            opacity: [0.2, 0.4, 0.2],
          }}
          transition={{
            duration: 10,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: 1
          }}
        />
      </div>

      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="border-b border-[#E5E7EB] bg-white/80 backdrop-blur-md sticky top-0 z-50"
      >
        <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-6">
          <div className="flex items-center justify-between">
            <motion.div
              className="flex items-center space-x-3"
              whileHover={{ scale: 1.02 }}
              transition={{ duration: 0.2 }}
            >
              <div className="w-10 h-10 bg-[#002FA7] rounded-sm flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-white" strokeWidth={2} />
              </div>
              <h1 className="text-2xl font-bold text-[#0A0C10]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                ThaFam Intelligence
              </h1>
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="flex items-center space-x-4"
            >
              <Link to="/batch">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="flex items-center space-x-2 px-4 py-2 bg-white border border-[#E5E7EB] text-[#002FA7] rounded-sm hover:bg-[#F3F4F6] transition-colors"
                >
                  <Layers className="w-4 h-4" />
                  <span className="text-sm font-semibold">Batch</span>
                </motion.button>
              </Link>
              <Link to="/scheduled-jobs">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="flex items-center space-x-2 px-4 py-2 bg-white border border-[#E5E7EB] text-[#002FA7] rounded-sm hover:bg-[#F3F4F6] transition-colors"
                >
                  <Calendar className="w-4 h-4" />
                  <span className="text-sm font-semibold">Scheduled</span>
                </motion.button>
              </Link>
              <Link to="/analytics">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="flex items-center space-x-2 px-4 py-2 bg-[#002FA7] text-white rounded-sm hover:bg-[#001F75] transition-colors"
                >
                  <BarChart3 className="w-4 h-4" />
                  <span className="text-sm font-semibold">Analytics</span>
                </motion.button>
              </Link>
              
              {user && (
                <div className="flex items-center space-x-3 pl-4 border-l border-[#E5E7EB]">
                  <div className="flex items-center space-x-2">
                    <User className="w-4 h-4 text-[#4B5563]" />
                    <span className="text-sm text-[#4B5563]">{user.name}</span>
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={logout}
                    className="flex items-center space-x-2 px-3 py-2 bg-[#F3F4F6] text-[#4B5563] rounded-sm hover:bg-[#E5E7EB] transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span className="text-sm font-semibold">Logout</span>
                  </motion.button>
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </motion.header>

      {/* Hero Section */}
      <div className="relative w-full max-w-[1440px] mx-auto px-4 md:px-8 py-16">
        <motion.div
          className="max-w-3xl mx-auto text-center mb-12"
          variants={staggerChildren}
          initial="initial"
          animate="animate"
        >
          <motion.div
            variants={fadeInUp}
            className="inline-flex items-center space-x-2 px-4 py-2 bg-[#002FA7]/10 border border-[#002FA7]/20 rounded-full mb-6"
          >
            <Sparkles className="w-4 h-4 text-[#002FA7]" />
            <span className="text-sm font-semibold text-[#002FA7]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
              AI-Powered Business Intelligence
            </span>
          </motion.div>

          <motion.h2
            variants={fadeInUp}
            className="text-4xl sm:text-5xl tracking-tight font-bold text-[#0A0C10] mb-4"
            style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}
          >
            Transform Instagram Profiles Into
            <span className="block mt-2 bg-gradient-to-r from-[#002FA7] to-[#0052FF] bg-clip-text text-transparent">
              CRM-Ready Leads
            </span>
          </motion.h2>

          <motion.p
            variants={fadeInUp}
            className="text-base leading-relaxed text-[#4B5563] mb-8"
            style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}
          >
            Solve the manual analysis bottleneck with AI-powered business intelligence. Classify B2B vs B2C, extract service offerings, and generate actionable lead scoring in seconds.
          </motion.p>

          {/* Feature Pills */}
          <motion.div
            variants={staggerChildren}
            className="flex flex-wrap justify-center gap-3 mb-12"
          >
            {[
              { icon: Target, label: 'Smart Classification' },
              { icon: Zap, label: 'Lead Scoring' },
              { icon: TrendingUp, label: 'Market Gap Analysis' }
            ].map((feature, index) => (
              <motion.div
                key={index}
                variants={fadeInUp}
                whileHover={{ scale: 1.05, y: -2 }}
                className="inline-flex items-center space-x-2 px-4 py-2 bg-[#F3F4F6] border border-[#E5E7EB] rounded-sm cursor-default"
              >
                <feature.icon className="w-4 h-4 text-[#002FA7]" strokeWidth={1.5} />
                <span className="text-sm font-medium text-[#0A0C10]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                  {feature.label}
                </span>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>

        {/* Main Input Form */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="max-w-4xl mx-auto"
        >
          {/* Comparison Mode Toggle */}
          <motion.div
            whileHover={{ scale: 1.01 }}
            className="flex items-center justify-center space-x-3 mb-8 p-4 bg-[#F3F4F6] border border-[#E5E7EB] rounded-sm"
          >
            <Label htmlFor="comparison-mode" className="text-sm font-medium text-[#0A0C10]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
              Single Profile Analysis
            </Label>
            <Switch
              id="comparison-mode"
              checked={comparisonMode}
              onCheckedChange={setComparisonMode}
              data-testid="comparison-mode-toggle"
            />
            <Label htmlFor="comparison-mode" className="text-sm font-medium text-[#002FA7]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
              Competitor Comparison Mode
            </Label>
          </motion.div>

          {/* Input Grid */}
          <motion.div
            className={`grid ${comparisonMode ? 'md:grid-cols-2' : 'grid-cols-1'} gap-6`}
            layout
            transition={{ duration: 0.4 }}
          >
            {/* Profile 1 */}
            <motion.div
              layout
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
              className="border border-[#E5E7EB] p-6 bg-white hover:shadow-lg transition-shadow duration-300"
            >
              <div className="mb-4 pb-3 border-b border-[#E5E7EB]">
                <h3 className="text-xl sm:text-2xl tracking-tight font-medium text-[#0A0C10]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                  {comparisonMode ? 'Profile 1' : 'Instagram Profile'}
                </h3>
              </div>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="profile1-url" className="text-sm font-medium text-[#0A0C10] mb-2 block" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                    Instagram URL
                  </Label>
                  <Input
                    id="profile1-url"
                    type="text"
                    placeholder="https://instagram.com/username"
                    value={profile1Url}
                    onChange={(e) => setProfile1Url(e.target.value)}
                    className="rounded-sm border-[#E5E7EB] focus:border-[#002FA7] focus:ring-[#002FA7] transition-all duration-200"
                    data-testid="profile1-url-input"
                  />
                </div>

                <div>
                  <Label htmlFor="profile1-bio" className="text-sm font-medium text-[#0A0C10] mb-2 block" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                    Bio (Manual Enrichment)
                  </Label>
                  <Textarea
                    id="profile1-bio"
                    placeholder="Paste profile bio for enhanced analysis..."
                    value={profile1Bio}
                    onChange={(e) => setProfile1Bio(e.target.value)}
                    className="rounded-sm border-[#E5E7EB] focus:border-[#002FA7] focus:ring-[#002FA7] min-h-[80px] transition-all duration-200"
                    data-testid="profile1-bio-input"
                  />
                </div>

                <div>
                  <Label htmlFor="profile1-captions" className="text-sm font-medium text-[#0A0C10] mb-2 block" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                    Recent Captions/Content
                  </Label>
                  <Textarea
                    id="profile1-captions"
                    placeholder="Paste recent post captions for better insights..."
                    value={profile1Captions}
                    onChange={(e) => setProfile1Captions(e.target.value)}
                    className="rounded-sm border-[#E5E7EB] focus:border-[#002FA7] focus:ring-[#002FA7] min-h-[100px] transition-all duration-200"
                    data-testid="profile1-captions-input"
                  />
                </div>
              </div>
            </motion.div>

            {/* Profile 2 - Only show in comparison mode */}
            {comparisonMode && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.5 }}
                className="border border-[#E5E7EB] p-6 bg-white hover:shadow-lg transition-shadow duration-300"
              >
                <div className="mb-4 pb-3 border-b border-[#E5E7EB]">
                  <h3 className="text-xl sm:text-2xl tracking-tight font-medium text-[#0A0C10]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                    Profile 2
                  </h3>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label htmlFor="profile2-url" className="text-sm font-medium text-[#0A0C10] mb-2 block" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                      Instagram URL
                    </Label>
                    <Input
                      id="profile2-url"
                      type="text"
                      placeholder="https://instagram.com/username"
                      value={profile2Url}
                      onChange={(e) => setProfile2Url(e.target.value)}
                      className="rounded-sm border-[#E5E7EB] focus:border-[#002FA7] focus:ring-[#002FA7] transition-all duration-200"
                      data-testid="profile2-url-input"
                    />
                  </div>

                  <div>
                    <Label htmlFor="profile2-bio" className="text-sm font-medium text-[#0A0C10] mb-2 block" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                      Bio (Manual Enrichment)
                    </Label>
                    <Textarea
                      id="profile2-bio"
                      placeholder="Paste profile bio for enhanced analysis..."
                      value={profile2Bio}
                      onChange={(e) => setProfile2Bio(e.target.value)}
                      className="rounded-sm border-[#E5E7EB] focus:border-[#002FA7] focus:ring-[#002FA7] min-h-[80px] transition-all duration-200"
                      data-testid="profile2-bio-input"
                    />
                  </div>

                  <div>
                    <Label htmlFor="profile2-captions" className="text-sm font-medium text-[#0A0C10] mb-2 block" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
                      Recent Captions/Content
                    </Label>
                    <Textarea
                      id="profile2-captions"
                      placeholder="Paste recent post captions for better insights..."
                      value={profile2Captions}
                      onChange={(e) => setProfile2Captions(e.target.value)}
                      className="rounded-sm border-[#E5E7EB] focus:border-[#002FA7] focus:ring-[#002FA7] min-h-[100px] transition-all duration-200"
                      data-testid="profile2-captions-input"
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </motion.div>

          {/* Analyze Button */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.5 }}
            className="mt-8 flex justify-center"
          >
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}>
              <Button
                onClick={handleAnalyze}
                disabled={!profile1Url || (comparisonMode && !profile2Url) || loading}
                className="bg-[#002FA7] hover:bg-[#001F75] text-white px-8 py-6 text-base font-semibold rounded-sm transition-all duration-200 ease-in-out disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl"
                data-testid="analyze-button"
              >
                {loading ? 'Analyzing...' : (
                  <>
                    {comparisonMode ? 'Compare Profiles' : 'Analyze Profile'}
                    <ArrowRight className="ml-2 w-5 h-5" strokeWidth={2} />
                  </>
                )}
              </Button>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
};

export default LandingPage;