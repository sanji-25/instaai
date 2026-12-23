import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import axios from 'axios';
import ThemeToggle from '@/components/ThemeToggle';
import { ArrowLeft, TrendingUp, Loader, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || '';
const API = `${BACKEND_URL}/api`;

const BatchAnalysis = () => {
  const navigate = useNavigate();
  const [urls, setUrls] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState(null);

  const handleBatchAnalyze = async () => {
    if (!urls.trim()) return;

    const urlList = urls.split('\n').filter(url => url.trim());
    if (urlList.length === 0) return;

    try {
      setLoading(true);
      setError('');
      setResults(null);
      
      const response = await axios.post(`${API}/batch-analyze`, {
        urls: urlList,
        auto_fetch: true
      });
      
      setResults(response.data);
    } catch (err) {
      console.error('Batch analysis error:', err);
      setError(err.response?.data?.detail || 'Batch analysis failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="border-b border-border bg-background/90 backdrop-blur-md sticky top-0 z-50"
      >
        <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}>
                <Button onClick={() => navigate('/')} variant="ghost" className="hover:bg-muted">
                  <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
                </Button>
              </motion.div>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-[#002FA7] rounded-sm flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-white" strokeWidth={2} />
                </div>
                <h1 className="text-2xl font-bold text-foreground" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                  Batch Analysis
                </h1>
              </div>
            </div>
            <ThemeToggle />
          </div>
        </div>
      </motion.header>

      <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-4xl mx-auto"
        >
          <div className="border border-border p-8 bg-card mb-8">
            <h2 className="text-2xl font-bold text-foreground mb-4" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
              Analyze Multiple Profiles
            </h2>
            <p className="text-sm text-muted-foreground mb-6" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
              Enter Instagram URLs (one per line, max 10). We'll automatically fetch and analyze all profiles.
            </p>

            {error && (
              <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-sm text-sm text-red-600 dark:text-red-400">
                {error}
              </div>
            )}

            <div className="mb-6">
              <Label htmlFor="urls" className="text-sm font-medium text-foreground mb-2 block">
                Instagram URLs
              </Label>
              <Textarea
                id="urls"
                value={urls}
                onChange={(e) => setUrls(e.target.value)}
                placeholder={`https://instagram.com/nike\nhttps://instagram.com/adidas\nhttps://instagram.com/puma`}
                className="min-h-[200px] font-mono text-sm"
                disabled={loading}
              />
            </div>

            <Button
              onClick={handleBatchAnalyze}
              disabled={!urls.trim() || loading}
              className="bg-[#002FA7] hover:bg-[#001F75] text-white px-8 py-6 text-base font-semibold w-full"
            >
              {loading ? (
                <>
                  <Loader className="w-5 h-5 mr-2 animate-spin" />
                  Analyzing...
                </>
              ) : (
                `Analyze ${urls.split('\n').filter(u => u.trim()).length} Profile(s)`
              )}
            </Button>
          </div>

          {results && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="border border-border p-6 bg-card">
                <h3 className="text-xl font-bold text-foreground mb-4" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                  Results Summary
                </h3>
                <div className="grid md:grid-cols-2 gap-4 mb-6">
                  <div className="flex items-center space-x-3">
                    <CheckCircle className="w-6 h-6 text-[#00A651]" />
                    <div>
                      <p className="text-2xl font-bold text-foreground">{results.total_processed}</p>
                      <p className="text-sm text-muted-foreground">Successful</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <XCircle className="w-6 h-6 text-[#FF3B30]" />
                    <div>
                      <p className="text-2xl font-bold text-foreground">{results.total_errors}</p>
                      <p className="text-sm text-muted-foreground">Failed</p>
                    </div>
                  </div>
                </div>
              </div>

              {results.results.length > 0 && (
                <div className="border border-border bg-card overflow-hidden">
                  <div className="p-6 border-b border-border">
                    <h3 className="text-xl font-bold text-foreground" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                      Analyzed Profiles
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-muted">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-bold text-muted-foreground uppercase">Business</th>
                          <th className="px-6 py-3 text-left text-xs font-bold text-muted-foreground uppercase">Category</th>
                          <th className="px-6 py-3 text-left text-xs font-bold text-muted-foreground uppercase">Score</th>
                          <th className="px-6 py-3 text-left text-xs font-bold text-muted-foreground uppercase">Interest</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {results.results.map((analysis, index) => (
                          <motion.tr
                            key={index}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.05 }}
                            className="hover:bg-muted"
                          >
                            <td className="px-6 py-4 text-sm font-medium text-foreground">{analysis.business_name}</td>
                            <td className="px-6 py-4">
                              <span className={`px-2 py-1 text-xs font-bold rounded-sm ${
                                analysis.category === 'B2B' ? 'bg-[#002FA7] text-white' : 'bg-[#FFD600] text-[#0A0C10]'
                              }`}>
                                {analysis.category}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-sm text-foreground">{analysis.business_score}/10</td>
                            <td className="px-6 py-4">
                              <span className={`px-2 py-1 text-xs font-bold rounded-sm ${
                                analysis.interest_level === 'High' ? 'bg-[#00A651] text-white' :
                                analysis.interest_level === 'Medium' ? 'bg-[#FFD600] text-[#0A0C10]' :
                                'bg-[#4B5563] text-white'
                              }`}>
                                {analysis.interest_level}
                              </span>
                            </td>
                          </motion.tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {results.errors.length > 0 && (
                <div className="border border-[#FF3B30] bg-card p-6">
                  <h3 className="text-xl font-bold text-[#FF3B30] mb-4" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                    Errors
                  </h3>
                  <div className="space-y-2">
                    {results.errors.map((errItem, index) => (
                      <div key={index} className="text-sm text-muted-foreground p-3 bg-muted rounded-sm">
                        <strong>{errItem.url}</strong>: {errItem.error}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default BatchAnalysis;
