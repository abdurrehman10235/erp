import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuthStore } from '../store';

export default function IndexPage() {
  const router = useRouter();
  const { token } = useAuthStore();

  useEffect(() => {
    // Only run once on mount, not when dependencies change
    if (typeof window === 'undefined') return;

    const storedToken = localStorage.getItem('token');
    
    // Redirect based on localStorage (source of truth)
    if (storedToken) {
      // Ensure store is hydrated
      if (!token) {
        const user = localStorage.getItem('user');
        useAuthStore.setState({ 
          token: storedToken, 
          user: user ? JSON.parse(user) : null 
        });
      }
      router.push('/dashboard');
    } else {
      router.push('/login');
    }
  }, []); // Empty dependency array - run once on mount only

  return (
    <div className="flex items-center justify-center min-h-screen">
      <p className="text-gray-600">Redirecting...</p>
    </div>
  );
}
