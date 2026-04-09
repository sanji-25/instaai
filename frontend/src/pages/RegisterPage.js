import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { UserPlus, TrendingUp, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const RegisterPage = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await register(email, password, name);
    
    if (result.success) {
      navigate('/');
    } else {
      setError(result.error);
    }
    
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            className="w-16 h-16 bg-[#002FA7] rounded-sm flex items-center justify-center mx-auto mb-4"
          >
            <TrendingUp className="w-8 h-8 text-white" strokeWidth={2} />
          </motion.div>
          <h1 className="text-3xl font-bold text-[#0A0C10] mb-2" style={{ fontFamily: 'Cabinet Grotesk, sans-serif' }}>
            Create Account
          </h1>
          <p className="text-[#4B5563]" style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
            Get started with ThaFam Intelligence
          </p>
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="border border-[#E5E7EB] p-8 bg-white rounded-sm"
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center space-x-2 p-4 bg-red-50 border border-red-200 rounded-sm"
              >
                <AlertCircle className="w-5 h-5 text-red-600" />
                <p className="text-sm text-red-600">{error}</p>
              </motion.div>
            )}

            <div>
              <Label htmlFor="name" className="text-sm font-medium text-[#0A0C10] mb-2 block">
                Full Name
              </Label>
              <Input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                className="rounded-sm"
                required
                data-testid="register-name"
              />
            </div>

            <div>
              <Label htmlFor="email" className="text-sm font-medium text-[#0A0C10] mb-2 block">
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="rounded-sm"
                required
                data-testid="register-email"
              />
            </div>

            <div>
              <Label htmlFor="password" className="text-sm font-medium text-[#0A0C10] mb-2 block">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="rounded-sm"
                required
                minLength={6}
                data-testid="register-password"
              />
              <p className="text-xs text-[#4B5563] mt-1">At least 6 characters</p>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-[#002FA7] hover:bg-[#001F75] text-white py-6"
              data-testid="register-submit"
            >
              {loading ? (
                'Creating account...'
              ) : (
                <>
                  <UserPlus className="w-5 h-5 mr-2" />
                  Create Account
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-[#4B5563]">
              Already have an account?{' '}
              <Link to="/login" className="text-[#002FA7] font-semibold hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default RegisterPage;
