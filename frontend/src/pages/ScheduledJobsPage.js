import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import axios from 'axios';
import ThemeToggle from '@/components/ThemeToggle';
import { ArrowLeft, Calendar, Clock, Trash2, Plus, CheckCircle, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || '';
const API = `${BACKEND_URL}/api`;

const ScheduledJobsPage = () => {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [runningJobId, setRunningJobId] = useState(null);
  const [error, setError] = useState('');
  
  // Form state
  const [name, setName] = useState('');
  const [urls, setUrls] = useState('');
  const [schedule, setSchedule] = useState('daily');
  const [time, setTime] = useState('09:00');

  useEffect(() => {
    fetchJobs();
  }, []);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      setError('');
      const { data } = await axios.get(`${API}/scheduled-jobs`, { withCredentials: true });
      setJobs(data);
    } catch (err) {
      console.error('Fetch jobs error:', err);
      setError(err.response?.data?.detail || 'Failed to load scheduled jobs.');
    } finally {
      setLoading(false);
    }
  };

  const createJob = async () => {
    try {
      setCreating(true);
      setError('');
      const urlList = urls.split('\n').filter(u => u.trim());
      
      await axios.post(
        `${API}/scheduled-jobs`,
        { name, urls: urlList, schedule, time },
        { withCredentials: true }
      );
      
      setShowCreateForm(false);
      setName('');
      setUrls('');
      setSchedule('daily');
      setTime('09:00');
      fetchJobs();
    } catch (err) {
      console.error('Create job error:', err);
      setError(err.response?.data?.detail || 'Failed to create scheduled job.');
    } finally {
      setCreating(false);
    }
  };

  const runJobNow = async (jobId) => {
    try {
      setRunningJobId(jobId);
      setError('');
      await axios.post(`${API}/scheduled-jobs/${jobId}/run`, {}, { withCredentials: true });
      fetchJobs();
    } catch (err) {
      console.error('Run job error:', err);
      setError(err.response?.data?.detail || 'Failed to run scheduled job.');
    } finally {
      setRunningJobId(null);
    }
  };

  const deleteJob = async (jobId) => {
    try {
      setError('');
      await axios.delete(`${API}/scheduled-jobs/${jobId}`, { withCredentials: true });
      fetchJobs();
    } catch (err) {
      console.error('Delete job error:', err);
      setError(err.response?.data?.detail || 'Failed to delete scheduled job.');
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
              <Button onClick={() => navigate('/')} variant="ghost" className="hover:bg-muted">
                <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
              </Button>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-[#002FA7] rounded-sm flex items-center justify-center">
                  <Calendar className="w-6 h-6 text-white" strokeWidth={2} />
                </div>
                <h1 className="text-2xl font-bold text-foreground" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                  Scheduled Jobs
                </h1>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <ThemeToggle />
              <Button
                onClick={() => setShowCreateForm(!showCreateForm)}
                className="bg-[#002FA7] hover:bg-[#001F75] text-white"
              >
                <Plus className="w-5 h-5 mr-2" />
                New Job
              </Button>
            </div>
          </div>
        </div>
      </motion.header>

      <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 py-8">
        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-sm text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        )}
        {showCreateForm && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="border border-border p-8 bg-card mb-8"
          >
            <h2 className="text-2xl font-bold text-foreground mb-6" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
              Create Scheduled Job
            </h2>
            
            <div className="space-y-6">
              <div>
                <Label htmlFor="job-name" className="text-sm font-medium text-foreground mb-2 block">
                  Job Name
                </Label>
                <Input
                  id="job-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Daily competitor analysis"
                  className="rounded-sm"
                />
              </div>

              <div>
                <Label htmlFor="job-urls" className="text-sm font-medium text-foreground mb-2 block">
                  Instagram URLs (one per line)
                </Label>
                <Textarea
                  id="job-urls"
                  value={urls}
                  onChange={(e) => setUrls(e.target.value)}
                  placeholder="https://instagram.com/nike&#10;https://instagram.com/adidas"
                  className="min-h-[120px] font-mono text-sm"
                />
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="job-schedule" className="text-sm font-medium text-foreground mb-2 block">
                    Schedule
                  </Label>
                  <Select value={schedule} onValueChange={setSchedule}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly (Monday)</SelectItem>
                      <SelectItem value="monthly">Monthly (1st)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="job-time" className="text-sm font-medium text-foreground mb-2 block">
                    Time
                  </Label>
                  <Input
                    id="job-time"
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="rounded-sm"
                  />
                </div>
              </div>

              <div className="flex space-x-4">
                <Button
                  onClick={createJob}
                  disabled={!name || !urls || creating}
                  className="bg-[#00A651] hover:bg-[#008A43] text-white"
                >
                  <CheckCircle className="w-5 h-5 mr-2" />
                  {creating ? 'Creating...' : 'Create Job'}
                </Button>
                <Button
                  onClick={() => setShowCreateForm(false)}
                  variant="outline"
                  className="border-border"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {loading ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 border-4 border-[#002FA7] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading jobs...</p>
          </div>
        ) : jobs.length === 0 ? (
          <div className="text-center py-12 border border-border rounded-sm">
            <Calendar className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-xl font-bold text-foreground mb-2">No Scheduled Jobs</h3>
            <p className="text-muted-foreground mb-6">Create your first automated batch analysis job</p>
            <Button onClick={() => setShowCreateForm(true)} className="bg-[#002FA7] hover:bg-[#001F75] text-white">
              <Plus className="w-5 h-5 mr-2" />
              Create Job
            </Button>
          </div>
        ) : (
          <div className="border border-border bg-card overflow-hidden">
            <div className="p-6 border-b border-border">
              <h3 className="text-xl font-bold text-foreground" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
                Active Jobs
              </h3>
            </div>
            <div className="divide-y divide-border">
              {jobs.map((job, index) => (
                <motion.div
                  key={job.job_id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="p-6 hover:bg-muted transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="text-lg font-bold text-foreground mb-2">{job.name}</h4>
                      <div className="flex items-center space-x-6 text-sm text-muted-foreground">
                        <div className="flex items-center space-x-2">
                          <Calendar className="w-4 h-4" />
                          <span className="capitalize">{job.schedule}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Clock className="w-4 h-4" />
                          <span>{job.time}</span>
                        </div>
                        <div>
                          <span className="font-semibold">{job.urls.length}</span> profiles
                        </div>
                      </div>
                      {job.last_run && (
                        <div className="mt-2 text-xs text-muted-foreground">
                          Last run: {new Date(job.last_run).toLocaleString()} 
                          {job.last_run_success !== undefined && (
                            <span className="ml-2">
                              ({job.last_run_success} success, {job.last_run_errors} errors)
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button
                        onClick={() => runJobNow(job.job_id)}
                        disabled={runningJobId === job.job_id}
                        variant="outline"
                        className="border-border"
                      >
                        <Play className="w-4 h-4 mr-1" />
                        {runningJobId === job.job_id ? 'Running...' : 'Run Now'}
                      </Button>
                      <Button
                        onClick={() => deleteJob(job.job_id)}
                        variant="ghost"
                        className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                      >
                        <Trash2 className="w-5 h-5" />
                      </Button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ScheduledJobsPage;
