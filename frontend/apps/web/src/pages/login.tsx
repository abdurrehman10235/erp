import React, { useState } from 'react';
import { useRouter } from 'next/router';
import { Button, Input, Card } from '@erp/ui';
import { login } from '@erp/sdk';
import { useAuthStore } from '../store';

export default function LoginPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [email, setEmail] = useState('admin@erp.local');
  const [password, setPassword] = useState('Admin@123!');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await login({ email, password });
      console.log('=== LOGIN DEBUG ===');
      console.log('Login response:', response);
      
      if (response.success && response.token) {
        console.log('Token from response:', response.token.substring(0, 20) + '...');
        console.log('Calling setAuth...');
        
        // Manually set in localStorage first to be absolutely sure
        localStorage.setItem('token', response.token);
        localStorage.setItem('user', JSON.stringify(response.user));
        console.log('Token manually saved to localStorage');
        
        // Verify it's there
        const verifyToken = localStorage.getItem('token');
        console.log('Verification - Token in localStorage:', verifyToken ? 'YES' : 'NO');
        
        // Also update the store
        setAuth(response.token, response.user);
        console.log('Store updated with setAuth');
        
        // Wait a tiny bit for state to settle before redirect
        setTimeout(() => {
          console.log('Redirecting to /dashboard...');
          router.push('/dashboard');
        }, 100);
      } else {
        console.error('Login response missing success or token');
        setError('Login failed. Please try again.');
      }
    } catch (err: any) {
      console.error('=== LOGIN ERROR ===');
      console.error('Error:', err);
      console.error('Error response:', err.response?.data);
      setError(err.response?.data?.error || 'An error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <Card className="w-full max-w-md">
        <h1 className="text-2xl font-bold text-center mb-6">ERP System Login</h1>

        {error && <div className="bg-red-100 text-red-700 p-4 rounded mb-4 text-sm">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button type="submit" variant="primary" isLoading={isLoading} className="w-full">
            Sign In
          </Button>
        </form>

        <div className="mt-6 p-4 bg-blue-50 rounded text-sm text-gray-700">
          <p className="font-semibold mb-2">Demo Credentials:</p>
          <p>👤 Admin: admin@erp.local / Admin@123!</p>
          <p>👤 Sales: sales@erp.local / Sales@123!</p>
          <p>👤 Accountant: accountant@erp.local / Account@123!</p>
        </div>
      </Card>
    </div>
  );
}
