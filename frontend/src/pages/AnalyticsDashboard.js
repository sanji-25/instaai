import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import axios from 'axios';
import { ArrowLeft, TrendingUp, BarChart3, PieChart, Activity, Users, Filter, Download, FileSpreadsheet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PieChart as RePieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AnalyticsDashboard = () => {
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

  useEffect(() => {
    fetchAnalytics();
  }, [dateFilter, categoryFilter]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/analytics`, {
        params: {
          date_filter: dateFilter,
          category_filter: categoryFilter
        }
      });
      setAnalytics(response.data);
    } catch (error) {
      console.error('Analytics error:', error);
    } finally {
      setLoading(false);
    }
  };

  const downloadCSV = () => {
    const url = `${BACKEND_URL}/api/export/csv?date_filter=${dateFilter}&category_filter=${categoryFilter}`;
    window.open(url, '_blank');
  };

  const downloadExcel = () => {
    const url = `${BACKEND_URL}/api/export/excel?date_filter=${dateFilter}&category_filter=${categoryFilter}`;
    window.open(url, '_blank');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} className="w-16 h-16 border-4 border-[#002FA7] border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Loading analytics...</p>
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
    <div className="min-h-screen bg-white">
      <motion.header initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="border-b border-[#E5E7EB] bg-white/90 backdrop-blur-md sticky top-0 z-50">
        <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}>
                <Button onClick={() => navigate('/')} variant="ghost" className="hover:bg-[#F3F4F6]" data-testid="back-button">
                  <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
                </Button>
              </motion.div>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-[#002FA7] rounded-sm flex items-center justify-center">
                  <BarChart3 className="w-6 h-6 text-white" strokeWidth={2} />
                </div>
                <h1 className="text-2xl font-bold text-[#0A0C10]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>Analytics Dashboard</h1>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <Button onClick={downloadCSV} variant="outline" className="border-[#E5E7EB]">
                <Download className="w-4 h-4 mr-2" />
                CSV
              </Button>
              <Button onClick={downloadExcel} className="bg-[#00A651] hover:bg-[#008A43] text-white">
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                Excel
              </Button>
              <div className="border-l border-[#E5E7EB] pl-3 flex items-center space-x-3">
                <Filter className="w-5 h-5 text-[#4B5563]" />
                <Select value={dateFilter} onValueChange={setDateFilter}>
                  <SelectTrigger className="w-[140px]">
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
                  <SelectTrigger className="w-[120px]">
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
          </div>
        </div>
      </motion.header>

      <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-8">
        <div className="grid md:grid-cols-4 gap-6 mb-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} whileHover={{ y: -5 }} className="border border-[#E5E7EB] p-6 bg-white hover:shadow-lg transition-all duration-300">
            <div className="flex items-center justify-between mb-4"><Activity className="w-8 h-8 text-[#002FA7]" strokeWidth={1.5} /></div>
            <h3 className="text-3xl font-bold text-[#0A0C10] mb-1">{analytics.total_analyses}</h3>
            <p className="text-sm text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Total Analyses</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} whileHover={{ y: -5 }} className="border border-[#E5E7EB] p-6 bg-white hover:shadow-lg transition-all duration-300">
            <div className="flex items-center justify-between mb-4"><TrendingUp className="w-8 h-8 text-[#00A651]" strokeWidth={1.5} /></div>
            <h3 className="text-3xl font-bold text-[#0A0C10] mb-1">{analytics.average_score}/10</h3>
            <p className="text-sm text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>Average Score</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} whileHover={{ y: -5 }} className="border border-[#E5E7EB] p-6 bg-white hover:shadow-lg transition-all duration-300">
            <div className="flex items-center justify-between mb-4"><Users className="w-8 h-8 text-[#002FA7]" strokeWidth={1.5} /></div>
            <h3 className="text-3xl font-bold text-[#0A0C10] mb-1">{analytics.category_distribution.B2B}</h3>
            <p className="text-sm text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>B2B Profiles</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} whileHover={{ y: -5 }} className="border border-[#E5E7EB] p-6 bg-white hover:shadow-lg transition-all duration-300">
            <div className="flex items-center justify-between mb-4"><Users className="w-8 h-8 text-[#FFD600]" strokeWidth={1.5} /></div>
            <h3 className="text-3xl font-bold text-[#0A0C10] mb-1">{analytics.category_distribution.B2C}</h3>
            <p className="text-sm text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>B2C Profiles</p>
          </motion.div>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border border-[#E5E7EB] p-6 bg-white hover:shadow-lg transition-all duration-300">
            <div className="flex items-center space-x-2 mb-6">
              <PieChart className="w-5 h-5 text-[#002FA7]" strokeWidth={1.5} />
              <h3 className="text-xl font-bold text-[#0A0C10]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>Category Distribution</h3>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <RePieChart>
                <Pie data={categoryData} cx="50%" cy="50%" labelLine={false} label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`} outerRadius={100} fill="#8884d8" dataKey="value">
                  {categoryData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.color} />))}
                </Pie>
                <Tooltip />
              </RePieChart>
            </ResponsiveContainer>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="border border-[#E5E7EB] p-6 bg-white hover:shadow-lg transition-all duration-300">
            <div className="flex items-center space-x-2 mb-6">
              <Activity className="w-5 h-5 text-[#002FA7]" strokeWidth={1.5} />
              <h3 className="text-xl font-bold text-[#0A0C10]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>Interest Levels</h3>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={interestData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#002FA7">
                  {interestData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.color} />))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </motion.div>
        </div>

        {analytics.trending_services.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border border-[#E5E7EB] p-6 bg-white mb-8 hover:shadow-lg transition-all duration-300">
            <div className="flex items-center space-x-2 mb-6">
              <TrendingUp className="w-5 h-5 text-[#002FA7]" strokeWidth={1.5} />
              <h3 className="text-xl font-bold text-[#0A0C10]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>Trending Services</h3>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={analytics.trending_services} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={150} />
                <Tooltip />
                <Bar dataKey="count" fill="#002FA7" />
              </BarChart>
            </ResponsiveContainer>
          </motion.div>
        )}

        {analytics.recent_analyses.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border border-[#E5E7EB] bg-white overflow-hidden">
            <div className="p-6 border-b border-[#E5E7EB]">
              <h3 className="text-xl font-bold text-[#0A0C10]" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>Recent Analyses</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#F3F4F6]">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-bold text-[#4B5563] uppercase tracking-wider">Business</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-[#4B5563] uppercase tracking-wider">Category</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-[#4B5563] uppercase tracking-wider">Score</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-[#4B5563] uppercase tracking-wider">Interest</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {analytics.recent_analyses.map((analysis, index) => (
                    <motion.tr key={index} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.05 }} className="hover:bg-[#F3F4F6]">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-[#0A0C10]">{analysis.business_name}</td>
                      <td className="px-6 py-4 whitespace-nowrap"><span className={`px-2 py-1 text-xs font-bold rounded-sm ${analysis.category === 'B2B' ? 'bg-[#002FA7] text-white' : 'bg-[#FFD600] text-[#0A0C10]'}`}>{analysis.category}</span></td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-[#0A0C10]">{analysis.business_score}/10</td>
                      <td className="px-6 py-4 whitespace-nowrap"><span className={`px-2 py-1 text-xs font-bold rounded-sm ${analysis.interest_level === 'High' ? 'bg-[#00A651] text-white' : analysis.interest_level === 'Medium' ? 'bg-[#FFD600] text-[#0A0C10]' : 'bg-[#4B5563] text-white'}`}>{analysis.interest_level}</span></td>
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