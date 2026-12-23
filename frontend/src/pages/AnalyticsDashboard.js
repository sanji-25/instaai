import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import axios from 'axios';
import ThemeToggle from '@/components/ThemeToggle';
import { ArrowLeft, TrendingUp, BarChart3, PieChart, Activity, Users, Filter, Download, FileSpreadsheet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PieChart as RePieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useTheme } from '@/contexts/ThemeContext';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || '';
const API = `${BACKEND_URL}/api`;

const AnalyticsDashboard = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const fetchAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/analytics`, {
        params: { date_filter: dateFilter, category_filter: categoryFilter }
      });
      setAnalytics(response.data);
    } catch (error) {
      console.error('Analytics error:', error);
    } finally {
      setLoading(false);
    }
  }, [dateFilter, categoryFilter]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const downloadCSV = () => {
    window.open(`${BACKEND_URL}/api/export/csv?date_filter=${dateFilter}&category_filter=${categoryFilter}`, '_blank');
  };

  const downloadExcel = () => {
    window.open(`${BACKEND_URL}/api/export/excel?date_filter=${dateFilter}&category_filter=${categoryFilter}`, '_blank');
  };

  const chartTextColor = theme === 'dark' ? '#9CA3AF' : '#4B5563';
  const chartGridColor = theme === 'dark' ? '#2A2D35' : '#E5E7EB';

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} className="w-16 h-16 border-4 border-[#002FA7] border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Loading analytics...</p>
        </motion.div>
      </div>
    );
  }

  if (!analytics) return null;

  const categoryData = [
    { name: 'B2B', value: analytics.category_distribution.B2B, color: '#002FA7' },
    { name: 'B2C', value: analytics.category_distribution.B2C, color: '#FFD600' }
  ];

  const interestData = [
    { name: 'High', value: analytics.interest_levels.High, color: '#00A651' },
    { name: 'Medium', value: analytics.interest_levels.Medium, color: '#FFD600' },
    { name: 'Low', value: analytics.interest_levels.Low, color: '#4B5563' }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <motion.header initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="border-b border-border bg-background/90 backdrop-blur-md sticky top-0 z-50">
        <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-4">
          {/* Top row: navigation + actions */}
          <div className="flex items-center justify-between mb-3 md:mb-0">
            <div className="flex items-center space-x-4">
              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}>
                <Button onClick={() => navigate('/')} variant="ghost" className="hover:bg-muted" data-testid="back-button">
                  <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
                </Button>
              </motion.div>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-[#002FA7] rounded-sm flex items-center justify-center">
                  <BarChart3 className="w-6 h-6 text-white" strokeWidth={2} />
                </div>
                <h1 className="text-2xl font-bold text-foreground" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>Analytics Dashboard</h1>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <ThemeToggle />
              <Button onClick={downloadCSV} variant="outline" className="border-border" data-testid="download-csv">
                <Download className="w-4 h-4 mr-2" />
                CSV
              </Button>
              <Button onClick={downloadExcel} className="bg-[#00A651] hover:bg-[#008A43] text-white" data-testid="download-excel">
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                Excel
              </Button>
            </div>
          </div>
          {/* Filter row */}
          <div className="flex items-center space-x-3 md:justify-end">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <Select value={dateFilter} onValueChange={setDateFilter}>
              <SelectTrigger className="w-[140px]" data-testid="date-filter">
                <SelectValue placeholder="Time range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="7days">Last 7 Days</SelectItem>
                <SelectItem value="30days">Last 30 Days</SelectItem>
                <SelectItem value="90days">Last 90 Days</SelectItem>
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[120px]" data-testid="category-filter">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="B2B">B2B Only</SelectItem>
                <SelectItem value="B2C">B2C Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </motion.header>

      <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mb-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} whileHover={{ y: -5 }} className="border border-border p-6 bg-card hover:shadow-lg transition-all duration-300" data-testid="total-analyses-card">
            <Activity className="w-8 h-8 text-[#002FA7] dark:text-[#4D8AFF] mb-4" strokeWidth={1.5} />
            <h3 className="text-3xl font-bold text-foreground mb-1">{analytics.total_analyses}</h3>
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Total Analyses</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} whileHover={{ y: -5 }} className="border border-border p-6 bg-card hover:shadow-lg transition-all duration-300" data-testid="avg-score-card">
            <TrendingUp className="w-8 h-8 text-[#00A651] mb-4" strokeWidth={1.5} />
            <h3 className="text-3xl font-bold text-foreground mb-1">{analytics.average_score}/10</h3>
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Average Score</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} whileHover={{ y: -5 }} className="border border-border p-6 bg-card hover:shadow-lg transition-all duration-300" data-testid="b2b-count-card">
            <Users className="w-8 h-8 text-[#002FA7] dark:text-[#4D8AFF] mb-4" strokeWidth={1.5} />
            <h3 className="text-3xl font-bold text-foreground mb-1">{analytics.category_distribution.B2B}</h3>
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>B2B Profiles</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} whileHover={{ y: -5 }} className="border border-border p-6 bg-card hover:shadow-lg transition-all duration-300" data-testid="b2c-count-card">
            <Users className="w-8 h-8 text-[#FFD600] mb-4" strokeWidth={1.5} />
            <h3 className="text-3xl font-bold text-foreground mb-1">{analytics.category_distribution.B2C}</h3>
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>B2C Profiles</p>
          </motion.div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border border-border p-6 bg-card hover:shadow-lg transition-all duration-300" data-testid="category-chart">
            <div className="flex items-center space-x-2 mb-6">
              <PieChart className="w-5 h-5 text-[#002FA7] dark:text-[#4D8AFF]" strokeWidth={1.5} />
              <h3 className="text-lg font-bold text-foreground" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>Category Distribution</h3>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <RePieChart>
                <Pie data={categoryData} cx="50%" cy="50%" labelLine={false} label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`} outerRadius={100} fill="#8884d8" dataKey="value">
                  {categoryData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.color} />))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: theme === 'dark' ? '#13151C' : '#fff', border: `1px solid ${chartGridColor}`, color: theme === 'dark' ? '#F3F4F6' : '#0A0C10' }} />
              </RePieChart>
            </ResponsiveContainer>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="border border-border p-6 bg-card hover:shadow-lg transition-all duration-300" data-testid="interest-chart">
            <div className="flex items-center space-x-2 mb-6">
              <Activity className="w-5 h-5 text-[#002FA7] dark:text-[#4D8AFF]" strokeWidth={1.5} />
              <h3 className="text-lg font-bold text-foreground" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>Interest Levels</h3>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={interestData}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                <XAxis dataKey="name" tick={{ fill: chartTextColor }} />
                <YAxis tick={{ fill: chartTextColor }} />
                <Tooltip contentStyle={{ backgroundColor: theme === 'dark' ? '#13151C' : '#fff', border: `1px solid ${chartGridColor}`, color: theme === 'dark' ? '#F3F4F6' : '#0A0C10' }} />
                <Bar dataKey="value" fill="#002FA7">
                  {interestData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.color} />))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </motion.div>
        </div>

        {/* Trending Services */}
        {analytics.trending_services.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border border-border p-6 bg-card mb-8 hover:shadow-lg transition-all duration-300" data-testid="trending-services-chart">
            <div className="flex items-center space-x-2 mb-6">
              <TrendingUp className="w-5 h-5 text-[#002FA7] dark:text-[#4D8AFF]" strokeWidth={1.5} />
              <h3 className="text-lg font-bold text-foreground" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>Trending Services</h3>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={analytics.trending_services} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                <XAxis type="number" tick={{ fill: chartTextColor }} />
                <YAxis dataKey="name" type="category" width={150} tick={{ fill: chartTextColor }} />
                <Tooltip contentStyle={{ backgroundColor: theme === 'dark' ? '#13151C' : '#fff', border: `1px solid ${chartGridColor}`, color: theme === 'dark' ? '#F3F4F6' : '#0A0C10' }} />
                <Bar dataKey="count" fill="#002FA7" />
              </BarChart>
            </ResponsiveContainer>
          </motion.div>
        )}

        {/* Recent Analyses Table */}
        {analytics.recent_analyses.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border border-border bg-card overflow-hidden" data-testid="recent-analyses-table">
            <div className="p-6 border-b border-border">
              <h3 className="text-lg font-bold text-foreground" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>Recent Analyses</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">Business</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">Category</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">Score</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">Interest</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {analytics.recent_analyses.map((item, index) => (
                    <motion.tr key={index} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.05 }} className="hover:bg-muted/50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-foreground">{item.business_name}</td>
                      <td className="px-6 py-4 whitespace-nowrap"><span className={`px-2 py-1 text-xs font-bold rounded-sm ${item.category === 'B2B' ? 'bg-[#002FA7] text-white' : 'bg-[#FFD600] text-[#0A0C10]'}`}>{item.category}</span></td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-foreground">{item.business_score}/10</td>
                      <td className="px-6 py-4 whitespace-nowrap"><span className={`px-2 py-1 text-xs font-bold rounded-sm ${item.interest_level === 'High' ? 'bg-[#00A651] text-white' : item.interest_level === 'Medium' ? 'bg-[#FFD600] text-[#0A0C10]' : 'bg-[#4B5563] text-white'}`}>{item.interest_level}</span></td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default AnalyticsDashboard;
