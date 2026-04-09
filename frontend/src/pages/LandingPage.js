import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, TrendingUp, Target, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

const LandingPage = () => {
  const navigate = useNavigate();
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

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-[#E5E7EB] bg-white">
        <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-[#002FA7] rounded-sm flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-white" strokeWidth={2} />
              </div>
              <h1 className="text-2xl font-bold text-[#0A0C10]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                ThaFam Intelligence
              </h1>
            </div>
            <div className="text-xs tracking-[0.2em] uppercase font-bold text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
              Business Intel API
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-16">
        <div className="max-w-3xl mx-auto text-center mb-12">
          <h2 className="text-4xl sm:text-5xl tracking-tight font-bold text-[#0A0C10] mb-4" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
            Transform Instagram Profiles Into CRM-Ready Leads
          </h2>
          <p className="text-base leading-relaxed text-[#4B5563] mb-8" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
            Solve the manual analysis bottleneck with AI-powered business intelligence. Classify B2B vs B2C, extract service offerings, and generate actionable lead scoring in seconds.
          </p>

          {/* Feature Pills */}
          <div className="flex flex-wrap justify-center gap-3 mb-12">
            <div className="inline-flex items-center space-x-2 px-4 py-2 bg-[#F3F4F6] border border-[#E5E7EB] rounded-sm">
              <Target className="w-4 h-4 text-[#002FA7]" strokeWidth={1.5} />
              <span className="text-sm font-medium text-[#0A0C10]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Smart Classification</span>
            </div>
            <div className="inline-flex items-center space-x-2 px-4 py-2 bg-[#F3F4F6] border border-[#E5E7EB] rounded-sm">
              <Zap className="w-4 h-4 text-[#002FA7]" strokeWidth={1.5} />
              <span className="text-sm font-medium text-[#0A0C10]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Lead Scoring</span>
            </div>
            <div className="inline-flex items-center space-x-2 px-4 py-2 bg-[#F3F4F6] border border-[#E5E7EB] rounded-sm">
              <TrendingUp className="w-4 h-4 text-[#002FA7]" strokeWidth={1.5} />
              <span className="text-sm font-medium text-[#0A0C10]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Market Gap Analysis</span>
            </div>
          </div>
        </div>

        {/* Main Input Form */}
        <div className="max-w-4xl mx-auto">
          {/* Comparison Mode Toggle */}
          <div className="flex items-center justify-center space-x-3 mb-8 p-4 bg-[#F3F4F6] border border-[#E5E7EB] rounded-sm">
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
          </div>

          {/* Input Grid */}
          <div className={`grid ${comparisonMode ? 'md:grid-cols-2' : 'grid-cols-1'} gap-6`}>
            {/* Profile 1 */}
            <div className="border border-[#E5E7EB] p-6 bg-white">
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
                    className="rounded-sm border-[#E5E7EB] focus:border-[#002FA7] focus:ring-[#002FA7]"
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
                    className="rounded-sm border-[#E5E7EB] focus:border-[#002FA7] focus:ring-[#002FA7] min-h-[80px]"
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
                    className="rounded-sm border-[#E5E7EB] focus:border-[#002FA7] focus:ring-[#002FA7] min-h-[100px]"
                    data-testid="profile1-captions-input"
                  />
                </div>
              </div>
            </div>

            {/* Profile 2 - Only show in comparison mode */}
            {comparisonMode && (
              <div className="border border-[#E5E7EB] p-6 bg-white">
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
                      className="rounded-sm border-[#E5E7EB] focus:border-[#002FA7] focus:ring-[#002FA7]"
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
                      className="rounded-sm border-[#E5E7EB] focus:border-[#002FA7] focus:ring-[#002FA7] min-h-[80px]"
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
                      className="rounded-sm border-[#E5E7EB] focus:border-[#002FA7] focus:ring-[#002FA7] min-h-[100px]"
                      data-testid="profile2-captions-input"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Analyze Button */}
          <div className="mt-8 flex justify-center">
            <Button
              onClick={handleAnalyze}
              disabled={!profile1Url || (comparisonMode && !profile2Url) || loading}
              className="bg-[#002FA7] hover:bg-[#001F75] text-white px-8 py-6 text-base font-semibold rounded-sm transition-all duration-200 ease-in-out disabled:opacity-50 disabled:cursor-not-allowed"
              data-testid="analyze-button"
            >
              {loading ? 'Analyzing...' : (
                <>
                  {comparisonMode ? 'Compare Profiles' : 'Analyze Profile'}
                  <ArrowRight className="ml-2 w-5 h-5" strokeWidth={2} />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LandingPage;