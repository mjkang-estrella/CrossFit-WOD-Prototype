import { useState } from 'react';
import { supabase } from '../utils/supabase/client';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Dumbbell, Mail, Lock, User, ArrowRight, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SignInProps {
  onSignIn: (accessToken: string, userId: string) => void;
  onNeedSetup: (accessToken: string, userId: string) => void;
}

export function SignIn({ onSignIn, onNeedSetup }: SignInProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');

  const handleEmailAuth = async () => {
    if (!email || !password) {
      setError('Please enter email and password');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      if (mode === 'signup') {
        // Sign up via server
        const response = await fetch(
          `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/auth/signup`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${publicAnonKey}`,
            },
            body: JSON.stringify({ email, password, displayName }),
          }
        );

        const data = await response.json();
        
        if (data.error) {
          setError(data.error);
          setIsLoading(false);
          return;
        }

        // Sign in after signup
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInError) {
          setError(signInError.message);
          setIsLoading(false);
          return;
        }

        onSignIn(signInData.session!.access_token, signInData.user!.id);
      } else {
        // Sign in
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInError) {
          setError(signInError.message);
          setIsLoading(false);
          return;
        }

        // Check if profile exists (backend first, then localStorage fallback)
        try {
          const profileResponse = await fetch(
            `https://${projectId}.supabase.co/functions/v1/make-server-f46330d5/profile`,
            {
              headers: {
                'Authorization': `Bearer ${signInData.session!.access_token}`,
              },
            }
          );

          if (profileResponse.ok) {
            const profileData = await profileResponse.json();
            if (profileData.profile) {
              onSignIn(signInData.session!.access_token, signInData.user!.id);
              return;
            }
          }
          
          throw new Error('Backend unavailable');
        } catch (profileError) {
          console.log('Backend unavailable, checking localStorage for profile');
          
          // Fallback: Check localStorage for profile
          const storedProfile = localStorage.getItem('user_profile');
          if (storedProfile) {
            console.log('Profile found in localStorage');
            onSignIn(signInData.session!.access_token, signInData.user!.id);
          } else {
            onNeedSetup(signInData.session!.access_token, signInData.user!.id);
          }
        }
      }
    } catch (err) {
      console.error('Auth error:', err);
      setError('An error occurred. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-background via-background to-primary/5 flex items-center justify-center p-4 overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          className="absolute top-0 right-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl"
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.3, 0.5, 0.3],
          }}
          transition={{
            duration: 5,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
        <motion.div
          className="absolute bottom-0 left-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl"
          animate={{
            scale: [1.2, 1, 1.2],
            opacity: [0.5, 0.3, 0.5],
          }}
          transition={{
            duration: 5,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 1,
          }}
        />
      </div>

      {/* Main card */}
      <motion.div
        className="relative w-full max-w-md"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Card glow effect */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent rounded-3xl blur-2xl" />
        
        {/* Card content */}
        <div className="relative bg-card border border-border/50 rounded-3xl shadow-2xl shadow-black/5 overflow-hidden">
          {/* Top accent gradient */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary/50 via-primary to-primary/50" />
          
          <div className="p-8 flex flex-col gap-8">
            {/* Header */}
            <motion.div
              className="flex flex-col items-center gap-4"
              key={mode}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              {/* Icon with glow */}
              <div className="relative">
                <div className="absolute inset-0 bg-primary/20 rounded-2xl blur-xl scale-110" />
                <motion.div
                  className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center shadow-lg shadow-primary/20"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Dumbbell className="w-8 h-8 text-white" strokeWidth={2.5} />
                </motion.div>
              </div>

              {/* Title */}
              <div className="text-center">
                <AnimatePresence mode="wait">
                  <motion.h1
                    key={mode}
                    className="text-2xl font-semibold mb-2 flex items-center gap-2 justify-center"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                  >
                    {mode === 'signin' ? 'Welcome back' : 'Create account'}
                    {mode === 'signup' && (
                      <Sparkles className="w-5 h-5 text-primary" />
                    )}
                  </motion.h1>
                </AnimatePresence>
                <p className="text-sm text-muted-foreground">
                  {mode === 'signin' ? 'Sign in to continue' : 'Sign up to get started'}
                </p>
              </div>
            </motion.div>

            {/* Form */}
            <div className="flex flex-col gap-4">
              <AnimatePresence mode="wait">
                {mode === 'signup' && (
                  <motion.div
                    className="flex flex-col gap-2"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <label className="text-sm text-muted-foreground flex items-center gap-2">
                      <User className="w-4 h-4" />
                      Display Name
                    </label>
                    <Input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your name"
                      disabled={isLoading}
                      className="h-12"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.div
                className="flex flex-col gap-2"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 }}
              >
                <label className="text-sm text-muted-foreground flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  Email
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  disabled={isLoading}
                  className="h-12"
                  onKeyDown={(e) => e.key === 'Enter' && handleEmailAuth()}
                />
              </motion.div>

              <motion.div
                className="flex flex-col gap-2"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 }}
              >
                <label className="text-sm text-muted-foreground flex items-center gap-2">
                  <Lock className="w-4 h-4" />
                  Password
                </label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  disabled={isLoading}
                  className="h-12"
                  onKeyDown={(e) => e.key === 'Enter' && handleEmailAuth()}
                />
              </motion.div>

              {/* Error message */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    className="text-sm text-destructive bg-destructive/10 p-4 rounded-xl border border-destructive/20"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                  >
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Submit button */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                <Button
                  onClick={handleEmailAuth}
                  disabled={isLoading}
                  className="w-full h-12 text-base shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all"
                >
                  {isLoading ? (
                    <span className="flex items-center gap-2">
                      <motion.div
                        className="w-4 h-4 border-2 border-white border-t-transparent rounded-full"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      />
                      Please wait...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      {mode === 'signin' ? 'Sign in' : 'Create account'}
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  )}
                </Button>
              </motion.div>

              {/* Toggle mode */}
              <motion.button
                onClick={() => {
                  setMode(mode === 'signin' ? 'signup' : 'signin');
                  setError('');
                }}
                className="text-sm text-muted-foreground hover:text-primary transition-colors text-center py-2"
                disabled={isLoading}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {mode === 'signin' 
                  ? "Don't have an account? Sign up" 
                  : 'Already have an account? Sign in'}
              </motion.button>
            </div>
          </div>

          {/* Footer */}
          <div className="px-8 pb-6">
            <p className="text-xs text-center text-muted-foreground">
              By continuing you accept the Terms and Privacy.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
