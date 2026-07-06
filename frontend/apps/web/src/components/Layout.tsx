import React from 'react';
import Link from 'next/link';
import { useAuthStore } from '../store';
import { logout } from '@erp/sdk';

interface LayoutProps {
  children: React.ReactNode;
  title?: string;
}

export const Layout: React.FC<LayoutProps> = ({ children, title }) => {
  const { user, clearAuth } = useAuthStore();

  const handleLogout = () => {
    logout();
    clearAuth();
    window.location.href = '/login';
  };

  return (
    <div className="min-h-screen flex flex-col">
      <nav className="bg-blue-600 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-8">
            <Link href="/dashboard" className="text-xl font-bold">
              ERP
            </Link>
            <div className="flex space-x-4">
              <Link href="/dashboard" className="hover:text-blue-100">
                Dashboard
              </Link>
              <Link href="/invoices" className="hover:text-blue-100">
                Invoices
              </Link>
              <Link href="/inventory" className="hover:text-blue-100">
                Inventory
              </Link>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-sm">{user?.name || user?.email}</span>
            <button
              onClick={handleLogout}
              className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded text-sm"
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8">
        {title && <h1 className="text-3xl font-bold mb-8">{title}</h1>}
        {children}
      </main>

      <footer className="bg-gray-100 text-center py-4 text-gray-600 text-sm">
        <p>&copy; 2026 ERP System. All rights reserved.</p>
      </footer>
    </div>
  );
};
