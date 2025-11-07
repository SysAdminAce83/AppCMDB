import React, { useState, useEffect } from 'react';

interface ForgotPasswordPageProps {
  onResetRequest: (username: string) => Promise<string | null>; // Returns success message or null for error
  onResetConfirm: (username: string, newPassword: string) => Promise<string | null>; // Returns success message or null for error
  onNavigateToLogin: () => void;
  isLoading: boolean;
  error: string | null;
}

const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({
  onResetRequest,
  onResetConfirm,
  onNavigateToLogin,
  isLoading,
  error,
}) => {
  const [username, setUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetRequested, setResetRequested] = useState(false); // Controls multi-step form
  const [localError, setLocalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setLocalError(null); // Clear local error when external error changes
  }, [error, username, newPassword, confirmNewPassword]);

  const handleRequestResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMessage(null);

    if (!username.trim()) {
      setLocalError('Username is required to request a password reset.');
      return;
    }

    try {
      const msg = await onResetRequest(username);
      if (msg) {
        setSuccessMessage(msg);
        setResetRequested(true); // Move to the next step
      } else {
        setLocalError('Failed to request password reset. Please try again.');
      }
    } catch (err: any) {
      setLocalError(err.message || 'An unexpected error occurred during reset request.');
    }
  };

  const handleSetNewPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMessage(null);

    if (!newPassword.trim() || !confirmNewPassword.trim()) {
      setLocalError('Both new password and confirm password fields are required.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    if (newPassword.length < 6) {
      setLocalError('New password must be at least 6 characters long.');
      return;
    }

    try {
      const msg = await onResetConfirm(username, newPassword);
      if (msg) {
        setSuccessMessage(msg + ' You can now log in with your new password.');
        setNewPassword('');
        setConfirmNewPassword('');
        // Keep resetRequested true to show success and direct to login
      } else {
        setLocalError('Failed to set new password. Please try again.');
      }
    } catch (err: any) {
      setLocalError(err.message || 'An unexpected error occurred while setting new password.');
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-md">
        <h2 className="text-3xl font-bold text-gray-900 text-center mb-6">
          {resetRequested && !successMessage ? 'Set New Password' : 'Forgot Password'}
        </h2>
        <p className="text-center text-gray-600 mb-6">
          {resetRequested && !successMessage
            ? 'Enter and confirm your new password.'
            : 'Enter your username to reset your password.'}
        </p>

        {!resetRequested ? (
          <form onSubmit={handleRequestResetSubmit}>
            <div className="mb-4">
              <label htmlFor="reset-username" className="block text-sm font-medium text-gray-700 mb-1">Username</label>
              <input
                type="text"
                id="reset-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                required
                aria-label="Username for password reset"
                disabled={isLoading}
              />
            </div>

            {(localError || error) && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
                <span className="block sm:inline">{localError || error}</span>
              </div>
            )}

            {successMessage && (
              <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative mb-4" role="status">
                <span className="block sm:inline">{successMessage}</span>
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
                {isLoading ? 'Requesting...' : 'Request Reset Link'}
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
        ) : ( // Reset Requested Step
          <form onSubmit={handleSetNewPasswordSubmit}>
            <div className="mb-4">
              <label htmlFor="new-password" className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
              <input
                type="password"
                id="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                required
                aria-label="New password"
                disabled={isLoading}
              />
            </div>
            <div className="mb-6">
              <label htmlFor="confirm-new-password" className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
              <input
                type="password"
                id="confirm-new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                required
                aria-label="Confirm new password"
                disabled={isLoading}
              />
            </div>

            {(localError || error) && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
                <span className="block sm:inline">{localError || error}</span>
              </div>
            )}

            {successMessage && (
              <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative mb-4" role="status">
                <span className="block sm:inline">{successMessage}</span>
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
                {isLoading ? 'Setting Password...' : 'Set New Password'}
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
        )}
      </div>
    </div>
  );
};

export default ForgotPasswordPage;