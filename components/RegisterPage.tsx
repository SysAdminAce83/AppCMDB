import React, { useState, useEffect } from 'react';

interface RegisterPageProps {
  onRegister: (username: string, password: string) => Promise<void>;
  onNavigateToLogin: () => void;
  isLoading: boolean;
  error: string | null;
}

const RegisterPage: React.FC<RegisterPageProps> = ({ onRegister, onNavigateToLogin, isLoading, error }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    // Clear local error when props change or inputs are typed
    setLocalError(null);
  }, [username, password, confirmPassword, error]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!username.trim() || !password.trim() || !confirmPassword.trim()) {
      setLocalError('All fields are required.');
      return;
    }

    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    if (password.length < 6) { // Example: minimum password length
      setLocalError('Password must be at least 6 characters long.');
      return;
    }

    try {
      await onRegister(username, password);
      // App.tsx handles navigation back to login and displaying success
    } catch (err: any) {
      // Error from App.tsx (authService) will be passed via 'error' prop
      // No need to set localError here unless specific client-side only error
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-md">
        <h2 className="text-3xl font-bold text-gray-900 text-center mb-6">
          Create New DEAC Account
        </h2>
        <p className="text-center text-gray-600 mb-6">Join DAYCO Enterprise App Catalog System</p>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label htmlFor="reg-username" className="block text-sm font-medium text-gray-700 mb-1">Username</label>
            <input
              type="text"
              id="reg-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              required
              aria-label="New account username"
              disabled={isLoading}
            />
          </div>
          <div className="mb-4">
            <label htmlFor="reg-password" className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              id="reg-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              required
              aria-label="New account password"
              disabled={isLoading}
            />
          </div>
          <div className="mb-6">
            <label htmlFor="reg-confirm-password" className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
            <input
              type="password"
              id="reg-confirm-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              required
              aria-label="Confirm new account password"
              disabled={isLoading}
            />
          </div>

          {(localError || error) && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
              <span className="block sm:inline">{localError || error}</span>
            </div>
          )}

          <div className="flex flex-col space-y-3">
            <button
              type="submit"
              className={`w-full px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 ${
                isLoading ? 'bg-green-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'
              }`}
              disabled={isLoading}
            >
              {isLoading ? 'Registering...' : 'Register Account'}
            </button>
            <button
              type="button"
              onClick={onNavigateToLogin}
              className={`w-full px-4 py-2 rounded-md font-semibold text-blue-600 border border-blue-600 hover:bg-blue-50 transition-colors duration-200 ${
                isLoading ? 'opacity-50 cursor-not-allowed' : ''
              }`}
              disabled={isLoading}
            >
              Back to Login
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RegisterPage;