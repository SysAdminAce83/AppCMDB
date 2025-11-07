

import React, { useState, useEffect } from 'react';
import { User, AuditLogEntry } from '../types';
import Modal from './Modal';

interface UserFormProps {
  user?: User; // Optional, for editing
  onSubmit: (username: string, password?: string, role?: 'admin' | 'user') => void;
  onCancel: () => void;
  isLoading: boolean;
  isAddMode: boolean;
}

const UserForm: React.FC<UserFormProps> = ({ user, onSubmit, onCancel, isLoading, isAddMode }) => {
  const [username, setUsername] = useState(user?.username || '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'user'>(user?.role || 'user');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setUsername(user.username);
      setRole(user.role || 'user');
      setPassword(''); // Clear password field for editing
    } else {
      setUsername('');
      setPassword('');
      setRole('user');
    }
    setFormError(null);
  }, [user]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (isAddMode && (!username || !password)) {
      setFormError('Username and password are required.');
      return;
    }
    if (!isAddMode && !username) { // Username is read-only but should exist
      setFormError('Username is missing.');
      return;
    }

    // For editing, only send password if it's explicitly changed
    onSubmit(username, isAddMode || password ? password : undefined, role);
  };

  return (
    <form onSubmit={handleSubmit} className="p-4">
      <div className="mb-4">
        <label htmlFor="username" className="block text-sm font-medium text-gray-700">Username</label>
        <input
          type="text"
          id="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required={isAddMode}
          readOnly={!isAddMode}
          disabled={isLoading || !isAddMode}
          className={`mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 ${!isAddMode ? 'bg-gray-100 text-gray-500' : ''}`}
        />
      </div>
      <div className="mb-4">
        <label htmlFor="password" className="block text-sm font-medium text-gray-700">Password {isAddMode ? '*' : '(Leave blank to keep current)'}</label>
        <input
          type="password"
          id="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required={isAddMode}
          disabled={isLoading}
          className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
        />
      </div>
      <div className="mb-6">
        <label htmlFor="role" className="block text-sm font-medium text-gray-700">Role</label>
        <select
          id="role"
          value={role}
          onChange={(e) => setRole(e.target.value as 'admin' | 'user')}
          disabled={isLoading}
          className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
        >
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      {formError && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
          <span className="block sm:inline">{formError}</span>
        </div>
      )}

      <div className="flex justify-end space-x-4">
        <button
          type="button"
          onClick={onCancel}
          className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors duration-200 font-semibold"
          disabled={isLoading}
        >
          Cancel
        </button>
        <button
          type="submit"
          className={`px-6 py-2 rounded-md text-white font-semibold transition-colors duration-200 ${
            isLoading ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
          }`}
          disabled={isLoading}
        >
          {isLoading ? (isAddMode ? 'Adding...' : 'Updating...') : (isAddMode ? 'Add User' : 'Update User')}
        </button>
      </div>
    </form>
  );
};

interface ControlPanelProps {
  currentUser: string | null;
  currentUserRole: 'admin' | 'user' | null;
  users: User[];
  onAddUser: (username: string, password: string, role: 'admin' | 'user') => Promise<void>;
  onUpdateUser: (username: string, password?: string, role?: 'admin' | 'user') => Promise<void>;
  onDeleteUser: (username: string) => Promise<void>;
  auditLogs: AuditLogEntry[]; // New prop for audit logs
  isLoading: boolean;
  error: string | null;
}

const ControlPanel: React.FC<ControlPanelProps> = ({
  currentUser,
  currentUserRole,
  users,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  auditLogs, // Destructure auditLogs
  isLoading,
  error
}) => {
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [isEditUserModalOpen, setIsEditUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);


  const handleOpenAddUserModal = () => {
    setEditingUser(null);
    setFormError(null);
    setIsAddUserModalOpen(true);
  };

  const handleCloseAddUserModal = () => {
    setIsAddUserModalOpen(false);
    setFormError(null);
  };

  const handleOpenEditUserModal = (user: User) => {
    setEditingUser(user);
    setFormError(null);
    setIsEditUserModalOpen(true);
  };

  const handleCloseEditUserModal = () => {
    setEditingUser(null);
    setIsEditUserModalOpen(false);
    setFormError(null);
  };

  const handleAddUserSubmit = async (username: string, password?: string, role?: 'admin' | 'user') => {
    if (!password || !role) { // Should not happen with validation in UserForm
      setFormError('Password and role are required.');
      return;
    }
    setFormLoading(true);
    setFormError(null);
    try {
      await onAddUser(username, password, role);
      handleCloseAddUserModal();
    } catch (err: any) {
      setFormError(err.message || 'Failed to add user.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleUpdateUserSubmit = async (username: string, password?: string, role?: 'admin' | 'user') => {
    if (!role) { // Should not happen
      setFormError('Role is required.');
      return;
    }
    setFormLoading(true);
    setFormError(null);
    try {
      await onUpdateUser(username, password, role);
      handleCloseEditUserModal();
    } catch (err: any) {
      setFormError(err.message || 'Failed to update user.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteUserClick = async (username: string) => {
    if (username === currentUser) {
      alert("You cannot delete the currently logged-in user.");
      return;
    }
    if (window.confirm(`Are you sure you want to delete user "${username}"? This action cannot be undone.`)) {
      setFormLoading(true);
      setFormError(null);
      try {
        await onDeleteUser(username);
      } catch (err: any) {
        setFormError(err.message || 'Failed to delete user.');
      } finally {
        setFormLoading(false);
      }
    }
  };

  const formatTimestamp = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleString(); // Uses user's locale
    } catch (e) {
      return isoString; // Fallback
    }
  };

  if (currentUserRole !== 'admin') {
    return (
      <div className="container mx-auto p-4 md:p-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Access Denied</h1>
        <div className="bg-white p-6 rounded-lg shadow-md">
          <p className="text-red-500">You do not have administrative privileges to access the Control Panel.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Control Panel</h1>
      <div className="bg-white p-6 rounded-lg shadow-md mb-8">
        <p className="text-gray-800 text-lg">
          Welcome to the DEAC Control Panel, <span className="font-semibold">{currentUser}</span>!
        </p>
        <p className="text-gray-600 mt-2">
          This is where administrative tasks and advanced configurations for the DAYCO Enterprise App Catalog System will reside.
          Use the sections below to manage users and other system settings.
        </p>
      </div>

      {/* User Management */}
      <div className="bg-white p-6 rounded-lg shadow-md mb-8">
        <h2 className="text-2xl font-semibold text-gray-800 mb-4">User Management</h2>
        <div className="flex justify-end mb-4">
          <button
            onClick={handleOpenAddUserModal}
            className={`px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 ${
              formLoading ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
            }`}
            disabled={formLoading}
          >
            Add New User
          </button>
        </div>

        {formError && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
            <span className="block sm:inline">{formError}</span>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center items-center h-24">
            <p className="text-lg text-gray-700">Loading users...</p>
          </div>
        ) : users.length === 0 ? (
          <p className="text-gray-600 text-center py-8">No users registered yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Username</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {users.map((user) => (
                  <tr key={user.username}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{user.username}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{user.role}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleOpenEditUserModal(user)}
                          className="text-indigo-600 hover:text-indigo-900"
                          title="Edit User"
                          disabled={formLoading}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteUserClick(user.username)}
                          className={`text-red-600 hover:text-red-900 ${user.username === currentUser ? 'opacity-50 cursor-not-allowed' : ''}`}
                          title={user.username === currentUser ? "Cannot delete currently logged-in user" : "Delete User"}
                          disabled={formLoading || user.username === currentUser}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audit Log */}
      <div className="bg-white p-6 rounded-lg shadow-md mb-8">
        <h2 className="text-2xl font-semibold text-gray-800 mb-4">Audit Log</h2>
        {isLoading ? (
          <div className="flex justify-center items-center h-24">
            <p className="text-lg text-gray-700">Loading audit logs...</p>
          </div>
        ) : auditLogs.length === 0 ? (
          <p className="text-gray-600 text-center py-8">No audit events recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Timestamp</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actor</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Action</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Target</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Details</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatTimestamp(log.timestamp)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{log.actor}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{log.action}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500" title={log.targetId}>{log.targetName}</td>
                    <td className="px-6 py-4 text-sm text-gray-500 max-w-sm truncate" title={log.details}>{log.details || 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Enterprise Integrations */}
      <div className="bg-white p-6 rounded-lg shadow-md mb-8">
        <h2 className="text-2xl font-semibold text-gray-800 mb-4">Enterprise Integrations (Conceptual)</h2>
        <div className="space-y-4 text-gray-700">
          <div>
            <h3 className="font-semibold text-lg">CMDB Integration (e.g., ServiceNow)</h3>
            <p className="text-sm">
              In a full ALM system, DEAC would synchronize application data with a Configuration Management Database (CMDB).
              This ensures a single source of truth for IT assets, linking applications to infrastructure, services, and business processes.
              Updates in DEAC could trigger corresponding updates in the CMDB, and vice-versa, maintaining data consistency across the enterprise.
            </p>
            <button className="mt-2 px-4 py-2 bg-gray-200 text-gray-700 rounded-md text-sm cursor-not-allowed opacity-70">
              Simulate CMDB Sync (Coming Soon)
            </button>
          </div>
          <div>
            <h3 className="font-semibold text-lg">SSO (Single Sign-On) Integration (e.g., Okta, Azure AD)</h3>
            <p className="text-sm">
              For seamless and secure user authentication, DEAC would integrate with enterprise Single Sign-On (SSO) solutions.
              This allows users to access DEAC using their existing corporate credentials, eliminating the need for separate logins and enhancing security.
              Our current login system is a local simulation; a real deployment would integrate with an Identity Provider.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-lg">API for External Systems</h3>
            <p className="text-sm">
              DEAC would expose a robust API, enabling other internal systems to programmatically add, update, or query application data.
              This positions DEAC as a central hub for application lifecycle information, allowing for broader automation and data exchange with other enterprise platforms (e.g., project management, finance, security tools).
            </p>
            <button className="mt-2 px-4 py-2 bg-gray-200 text-gray-700 rounded-md text-sm cursor-not-allowed opacity-70">
              View API Documentation (Conceptual)
            </button>
          </div>
        </div>
      </div>


      <Modal isOpen={isAddUserModalOpen} onClose={handleCloseAddUserModal} title="Add New User">
        <UserForm
          onSubmit={handleAddUserSubmit}
          onCancel={handleCloseAddUserModal}
          isLoading={formLoading}
          isAddMode={true}
        />
      </Modal>

      <Modal isOpen={isEditUserModalOpen} onClose={handleCloseEditUserModal} title="Edit User">
        <UserForm
          user={editingUser || undefined}
          onSubmit={handleUpdateUserSubmit}
          onCancel={handleCloseEditUserModal}
          isLoading={formLoading}
          isAddMode={false}
        />
      </Modal>
    </div>
  );
};

export default ControlPanel;