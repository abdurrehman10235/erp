import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuthStore } from '../store';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const router = useRouter();
  const { token } = useAuthStore();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check localStorage directly first
    const storedToken = localStorage.getItem('token');
    
    // If no token in localStorage, redirect to login
    if (!storedToken) {
      router.push('/login');
      return;
    }

    // Token exists in localStorage, hydrate store if needed
    if (!token) {
      const user = localStorage.getItem('user');
      useAuthStore.setState({ 
        token: storedToken, 
        user: user ? JSON.parse(user) : null 
      });
    }

    // Mark as ready to render
    setIsReady(true);
  }, [router]);

  if (!isReady) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return <>{children}</>;
};

export const useProtectedRoute = () => {
  const router = useRouter();
  const { token } = useAuthStore();
  const [isReady, setIsReady] = useState(false);
  const [checkedAuth, setCheckedAuth] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (checkedAuth) return; // Only run once

    console.log('=== PROTECTED ROUTE CHECK ===');
    
    // Check localStorage directly first
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    
    console.log('StoredToken in localStorage:', storedToken ? 'EXISTS' : 'MISSING');
    console.log('StoredUser in localStorage:', storedUser ? 'EXISTS' : 'MISSING');
    console.log('Token in Zustand store:', token ? 'EXISTS' : 'MISSING');
    
    // If no token in localStorage, redirect to login
    if (!storedToken) {
      console.log('No token in localStorage! Redirecting to login...');
      router.push('/login');
      setCheckedAuth(true);
      return;
    }

    // Token exists in localStorage, hydrate store if needed
    if (!token) {
      console.log('Token in localStorage but not in store. Hydrating store...');
      const user = storedUser ? JSON.parse(storedUser) : null;
      useAuthStore.setState({ 
        token: storedToken, 
        user: user
      });
    }

    // Mark as ready to render
    console.log('Auth check passed! Component ready to render.');
    setIsReady(true);
    setCheckedAuth(true);
  }, [router, checkedAuth]);

  if (!checkedAuth) {
    return <div>Initializing...</div>;
  }

  if (!isReady) {
    return null;
  }

  return isReady ? (token || localStorage.getItem('token')) : null;
};
