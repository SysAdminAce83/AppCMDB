import React, { useState } from 'react';
import { ADMIN_USERNAME, ADMIN_PASSWORD } from '../constants';

interface LoginPageProps {
  onLogin: (username: string, password: string) => void;
  onNavigateToRegister: () => void;
  onNavigateToForgotPassword: () => void; // New prop for navigation to forgot password
  onSsoLogin: () => Promise<void>; // New prop for simulated SSO login
  isLoading: boolean;
  error: string | null;
  registrationSuccess: boolean;
  clearRegistrationSuccess: () => void;
}

const LoginPage: React.FC<LoginPageProps> = ({ onLogin, onNavigateToRegister, onNavigateToForgotPassword, onSsoLogin, isLoading, error, registrationSuccess, clearRegistrationSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    clearRegistrationSuccess();
    onLogin(username, password);
  };

  const handleSsoClick = async () => {
    clearRegistrationSuccess(); // Clear any existing success messages
    // No need to clear errors here, onSsoLogin will handle it from App.tsx
    await onSsoLogin();
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-md">
        <h2 className="text-3xl font-bold text-gray-900 text-center mb-6">
          DAYCO Enterprise App Catalog (DEAC)
        </h2>
        <p className="text-center text-gray-600 mb-6">Login to manage your applications</p>

        <form onSubmit={handleLoginSubmit}>
          <div className="mb-4">
            <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1">Username</label>
            <input
              type="text"
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              required
              aria-label="Username"
              disabled={isLoading}
            />
          </div>
          <div className="mb-6">
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              required
              aria-label="Password"
              disabled={isLoading}
            />
          </div>

          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
              <span className="block sm:inline">{error}</span>
            </div>
          )}

          {registrationSuccess && (
            <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative mb-4" role="status">
              <span className="block sm:inline">Account created successfully! Please log in.</span>
            </div>
          )}

          <div className="flex flex-col space-y-3">
            <button
              type="submit"
              className={`w-full px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 ${
                isLoading ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
              }`}
              disabled={isLoading}
            >
              {isLoading ? 'Logging In...' : 'Login'}
            </button>
            <button
              type="button"
              onClick={onNavigateToRegister}
              className={`w-full px-4 py-2 rounded-md font-semibold text-blue-600 border border-blue-600 hover:bg-blue-50 transition-colors duration-200 ${
                isLoading ? 'opacity-50 cursor-not-allowed' : ''
              }`}
              disabled={isLoading}
            >
              Create New Account
            </button>
            <button
              type="button"
              onClick={onNavigateToForgotPassword}
              className={`w-full text-sm font-medium text-blue-600 hover:underline transition-colors duration-200 ${
                isLoading ? 'opacity-50 cursor-not-allowed' : ''
              }`}
              disabled={isLoading}
            >
              Forgot Password?
            </button>

            <div className="relative flex items-center justify-center py-4">
              <div className="flex-grow border-t border-gray-300"></div>
              <span className="flex-shrink mx-4 text-gray-500">OR</span>
              <div className="flex-grow border-t border-gray-300"></div>
            </div>

            <button
              type="button"
              onClick={handleSsoClick}
              className={`w-full px-4 py-2 rounded-md font-semibold text-white bg-purple-600 hover:bg-purple-700 transition-colors duration-200 ${
                isLoading ? 'opacity-50 cursor-not-allowed' : ''
              }`}
              disabled={isLoading}
            >
              {isLoading ? 'Signing in with SSO...' : 'Sign in with SSO (Simulated)'}
            </button>
            <p className="text-center text-xs text-gray-500 mt-2">
              This simulates logging in with corporate credentials via a Single Sign-On provider using the predefined `sso_user`.
            </p>
          </div>
        </form>

        <p className="text-center text-sm text-gray-500 mt-6">
          Hint: Use username "root" and password "password" for the master account.
        </p>
      </div>
    </div>
  );
};

export default LoginPage;