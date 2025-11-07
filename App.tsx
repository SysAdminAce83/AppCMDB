import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import Dashboard from './components/Dashboard';
import ApplicationTable from './components/ApplicationTable';
import ApplicationForm from './components/ApplicationForm';
import LoginPage from './components/LoginPage';
import RegisterPage from './components/RegisterPage';
import ForgotPasswordPage from './components/ForgotPasswordPage';
import ControlPanel from './components/ControlPanel';
import NotificationToast from './components/NotificationToast';
import { Application, User, Notification, View, AuditLogEntry, Comment, Attachment, Task } from './types'; // Import View, Task from types.ts
import { getApplications, addApplication, updateApplication, deleteApplication } from './services/api';
import { generateRenewalNotifications } from './services/notificationService';
import { addAuditLogEntry, getAuditLogs } from './services/auditService'; // Import audit service
import { addComment, getCommentsForApplication } from './services/commentService'; // Import comment service
import { addAttachment, deleteAttachment, getAttachmentsForApplication } from './services/attachmentService'; // Import attachment service
import { getTasksForApplication } from './services/taskService'; // Import task service
import {
  loginUser,
  registerUser,
  isAuthenticated,
  getCurrentUser,
  getCurrentUserRole,
  logoutUser,
  getUsers,
  addUser,
  updateUser,
  deleteUser,
  requestPasswordReset,
  resetPassword,
  ssoLogin, // Import the new ssoLogin function
} from './services/authService';

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [applications, setApplications] = useState<Application[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]); // New state for audit logs
  const [editingApplication, setEditingApplication] = useState<Application | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<'admin' | 'user' | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);

  useEffect(() => {
    // Check for existing session on app load
    if (isAuthenticated()) {
      setIsLoggedIn(true);
      setCurrentUser(getCurrentUser());
      setCurrentUserRole(getCurrentUserRole());
      fetchApplications(); // Fetch applications once logged in
    }
  }, []);

  useEffect(() => {
    if (isLoggedIn && currentUserRole === 'admin') {
      if (currentView === 'controlPanel') {
        fetchUsers();
        fetchAuditLogs(); // Fetch audit logs for control panel
      }
    }
  }, [isLoggedIn, currentUserRole, currentView]);

  useEffect(() => {
    if (isLoggedIn && applications.length > 0) {
      // Generate notifications whenever applications data changes
      const newNotifications = generateRenewalNotifications(applications, 90, 30);
      setNotifications(prev => {
        // Only add new notifications that aren't already displayed
        const existingIds = new Set(prev.map(n => n.id));
        const uniqueNewNotifications = newNotifications.filter(n => !existingIds.has(n.id));
        return [...prev, ...uniqueNewNotifications];
      });
    }
  }, [isLoggedIn, applications]);

  const handleDismissNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const clearRegistrationSuccess = () => {
    setRegistrationSuccess(false);
  }

  const fetchApplications = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const fetchedApps = await getApplications();
      setApplications(fetchedApps);
    } catch (err: any) {
      setError('Failed to fetch applications: ' + (err.message || 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const fetchedUsers = getUsers();
      setUsers(fetchedUsers);
    } catch (err: any) {
      setError('Failed to fetch users: ' + (err.message || 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchAuditLogs = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const fetchedLogs = await getAuditLogs();
      setAuditLogs(fetchedLogs);
    } catch (err: any) {
      setError('Failed to fetch audit logs: ' + (err.message || 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleLogin = async (usernameInput: string, passwordInput: string) => {
    setIsLoading(true);
    setError(null);
    setRegistrationSuccess(false); // Clear registration success on login attempt
    try {
      const success = loginUser(usernameInput, passwordInput);
      if (success) {
        setIsLoggedIn(true);
        setCurrentUser(getCurrentUser());
        const role = getCurrentUserRole();
        setCurrentUserRole(role);
        fetchApplications(); // Fetch applications once logged in
        if (role === 'admin') {
          fetchUsers(); // Fetch users if admin logs in
          fetchAuditLogs(); // Fetch audit logs if admin logs in
        }
        setCurrentView('dashboard'); // Redirect to dashboard after login
      } else {
        setError('Invalid username or password.');
      }
    } catch (err: any) {
      setError('Login failed: ' + (err.message || 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSsoLogin = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setRegistrationSuccess(false); // Clear any existing success messages
    try {
      const success = ssoLogin(); // Call the simulated SSO login
      if (success) {
        setIsLoggedIn(true);
        setCurrentUser(getCurrentUser());
        const role = getCurrentUserRole();
        setCurrentUserRole(role);
        fetchApplications(); // Fetch applications once logged in
        // In a real SSO, roles would be mapped from the IdP. Our sso_user is 'user'.
        if (role === 'admin') {
          fetchUsers();
          fetchAuditLogs();
        }
        setCurrentView('dashboard'); // Redirect to dashboard after login
      } else {
        setError('Simulated SSO login failed. SSO user not found or an issue occurred.');
      }
    } catch (err: any) {
      setError('Simulated SSO login failed: ' + (err.message || 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  }, [fetchApplications, fetchUsers, fetchAuditLogs]); // Dependencies for useCallback


  const handleRegister = async (usernameInput: string, passwordInput: string) => {
    setIsLoading(true);
    setError(null);
    setRegistrationSuccess(false); // Reset this
    try {
      registerUser(usernameInput, passwordInput); // This now throws errors directly
      setRegistrationSuccess(true); // Set success flag
      setError(null); // Clear any previous errors
      // The error pointed to this line, but the issue was due to NavbarProps type definition.
      // Setting 'dashboard' view for `!isLoggedIn` state correctly displays the LoginPage.
      setCurrentView('dashboard'); 
      setIsLoggedIn(false); // Explicitly set to false to render LoginPage
    } catch (err: any) {
      setError(err.message || 'Registration failed: Unknown error.'); // Use the error message from authService
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    logoutUser();
    setIsLoggedIn(false);
    setCurrentUser(null);
    setCurrentUserRole(null);
    setApplications([]); // Clear applications on logout
    setUsers([]); // Clear users on logout
    setAuditLogs([]); // Clear audit logs on logout
    setNotifications([]); // Clear notifications on logout
    setCurrentView('dashboard'); // Reset view
    setEditingApplication(undefined);
    setError(null);
    setRegistrationSuccess(false); // Clear registration success on logout
  };

  const handleAddOrUpdateApplication = async (appData: Application | Omit<Application, 'id'>, oldStage?: string, newStage?: string, approvalReason?: string) => {
    // Granular RBAC:
    // Admins can always add/update.
    // Regular users can update IF they are the businessOwner or technicalOwner AND it's an existing app.
    const isOwner = ('id' in appData && appData.id) && (currentUser === (appData as Application).businessOwner || currentUser === (appData as Application).technicalOwner);

    if (currentUserRole !== 'admin' && !(currentUserRole === 'user' && isOwner && 'id' in appData)) {
      setError('You do not have permission to add or update this application.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      if ('id' in appData && appData.id) {
        // Update existing application
        const updated = await updateApplication(appData as Application, oldStage, newStage, approvalReason);
        setApplications(prev => prev.map(app => app.id === updated.id ? updated : app));
        setEditingApplication(undefined);
      } else {
        // Add new application
        const newApp = await addApplication(appData as Omit<Application, 'id'>);
        setApplications(prev => [...prev, newApp]);
      }
      fetchAuditLogs(); // Refresh audit logs after app modification
      setCurrentView('applications'); // Navigate to applications list after successful operation
    } catch (err: any) {
      setError('Failed to save application: ' + (err.message || 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteApplication = async (id: string, name: string) => {
    if (currentUserRole !== 'admin') {
      setError('You do not have permission to delete applications.');
      return;
    }
    // Confirmation dialog is now handled within ApplicationTable component
    setIsLoading(true);
    setError(null);
    try {
      await deleteApplication(id, name);
      setApplications(prev => prev.filter(app => app.id !== id));
      fetchAuditLogs(); // Refresh audit logs after deletion
    } catch (err: any) {
      setError('Failed to delete application: ' + (err.message || 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditApplication = (app: Application) => {
    if (currentUserRole !== 'admin' && !(currentUserRole === 'user' && (currentUser === app.businessOwner || currentUser === app.technicalOwner))) {
      setError('You do not have permission to edit this application.');
      return;
    }
    setEditingApplication(app);
    setCurrentView('add'); // Use the 'add' view for editing as well
  };

  const handleCancelEdit = () => {
    setEditingApplication(undefined);
    setCurrentView('applications');
  };

  // --- Comment Management Handlers ---
  const handleAddComment = useCallback(async (applicationId: string, text: string) => {
    if (!currentUser) {
      setError('You must be logged in to add a comment.');
      return;
    }
    try {
      const newComment = await addComment({ applicationId, author: currentUser, text });
      // We don't update application.comments directly here.
      // Instead, ApplicationTable's detail modal will refetch.
      // This ensures comments are centralized.
      // Could also update the specific application in `applications` state here for real-time update
      // setApplications(prevApps => prevApps.map(app => app.id === applicationId ? { ...app, comments: [...(app.comments || []), newComment] } : app));
      await addAuditLogEntry({
        actor: currentUser,
        action: 'Comment Added',
        targetId: applicationId,
        targetName: applications.find(app => app.id === applicationId)?.name || 'Unknown Application',
        details: `Added a comment: "${text.substring(0, 50)}..."`,
      });
      fetchAuditLogs();
      return newComment;
    } catch (err: any) {
      setError('Failed to add comment: ' + (err.message || 'Unknown error'));
      throw err;
    }
  }, [currentUser, applications, fetchAuditLogs]);

  const handleGetCommentsForApplication = useCallback(async (applicationId: string) => {
    try {
      return await getCommentsForApplication(applicationId);
    } catch (err: any) {
      setError('Failed to load comments: ' + (err.message || 'Unknown error'));
      return [];
    }
  }, []);

  // --- Attachment Management Handlers ---
  const handleAddAttachment = useCallback(async (applicationId: string, filename: string) => {
    if (!currentUser) {
      setError('You must be logged in to add an attachment.');
      return;
    }
    try {
      const newAttachment = await addAttachment({ applicationId, filename, uploadedBy: currentUser });
      await addAuditLogEntry({
        actor: currentUser,
        action: 'Attachment Added',
        targetId: applicationId,
        targetName: applications.find(app => app.id === applicationId)?.name || 'Unknown Application',
        details: `Attached file: "${filename}"`,
      });
      fetchAuditLogs();
      return newAttachment;
    } catch (err: any) {
      setError('Failed to add attachment: ' + (err.message || 'Unknown error'));
      throw err;
    }
  }, [currentUser, applications, fetchAuditLogs]);

  const handleGetAttachmentsForApplication = useCallback(async (applicationId: string) => {
    try {
      return await getAttachmentsForApplication(applicationId);
    } catch (err: any) {
      setError('Failed to load attachments: ' + (err.message || 'Unknown error'));
      return [];
    }
  }, []);

  const handleDeleteAttachment = useCallback(async (attachmentId: string, applicationId: string, filename: string) => {
    if (!currentUser) {
      setError('You must be logged in to delete an attachment.');
      return;
    }
    try {
      await deleteAttachment(attachmentId);
      await addAuditLogEntry({
        actor: currentUser,
        action: 'Attachment Deleted',
        targetId: applicationId,
        targetName: applications.find(app => app.id === applicationId)?.name || 'Unknown Application',
        details: `Deleted attachment: "${filename}"`,
      });
      fetchAuditLogs();
      return true;
    } catch (err: any) {
      setError('Failed to delete attachment: ' + (err.message || 'Unknown error'));
      throw err;
    }
  }, [currentUser, applications, fetchAuditLogs]);

  // --- Task Management Handlers (New) ---
  const handleGetTasksForApplication = useCallback(async (application: Application): Promise<Task[]> => {
    try {
      return await getTasksForApplication(application);
    } catch (err: any) {
      setError('Failed to load tasks: ' + (err.message || 'Unknown error'));
      return [];
    }
  }, []);


  // --- User Management Handlers ---
  const handleAddUser = async (username: string, password: string, role: 'admin' | 'user') => {
    if (currentUserRole !== 'admin') {
      // This should ideally be blocked by UI and backend, but a fallback error is good.
      throw new Error('You do not have permission to add users.');
    }
    setIsLoading(true);
    setError(null);
    try {
      addUser(username, password, role);
      setUsers(getUsers()); // Refresh users list
      await addAuditLogEntry({
        actor: currentUser || 'System',
        action: 'User Added',
        targetId: username,
        targetName: username,
        details: `User '${username}' with role '${role}' added.`,
      });
      fetchAuditLogs();
    } catch (err: any) {
      setError('Failed to add user: ' + (err.message || 'Unknown error'));
      throw err; // Re-throw to allow component to catch and display
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateUser = async (username: string, password?: string, role?: 'admin' | 'user') => {
    if (currentUserRole !== 'admin') {
      throw new Error('You do not have permission to update users.');
    }
    setIsLoading(true);
    setError(null);
    try {
      updateUser(username, password, role);
      setUsers(getUsers()); // Refresh users list
      // If the current user's role was updated, reflect it in App state
      if (username === currentUser) {
        setCurrentUserRole(getCurrentUserRole());
      }
      await addAuditLogEntry({
        actor: currentUser || 'System',
        action: 'User Updated',
        targetId: username,
        targetName: username,
        details: `User '${username}' updated (role: ${role || 'unchanged'}).`,
      });
      fetchAuditLogs();
    } catch (err: any) {
      setError('Failed to update user: ' + (err.message || 'Unknown error'));
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteUser = async (username: string) => {
    if (currentUserRole !== 'admin') {
      throw new Error('You do not have permission to delete users.');
    }
    if (username === currentUser) {
      throw new Error("Cannot delete the currently logged-in user.");
    }
    setIsLoading(true);
    setError(null);
    try {
      deleteUser(username);
      setUsers(getUsers()); // Refresh users list
      await addAuditLogEntry({
        actor: currentUser || 'System',
        action: 'User Deleted',
        targetId: username,
        targetName: username,
        details: `User '${username}' deleted.`,
      });
      fetchAuditLogs();
    } catch (err: any) {
      setError('Failed to delete user: ' + (err.message || 'Unknown error'));
      throw err;
    } finally {
      setIsLoading(false);
    }
  };
  // --- End User Management Handlers ---

  // --- Forgot Password Handlers ---
  const handleNavigateToForgotPassword = () => {
    setCurrentView('forgotPassword');
    setError(null); // Clear any login errors
    setRegistrationSuccess(false); // Clear registration success
  };

  const handlePasswordResetRequest = async (username: string): Promise<string | null> => {
    setIsLoading(true);
    setError(null);
    try {
      const message = await requestPasswordReset(username);
      return message;
    } catch (err: any) {
      setError(err.message || 'Failed to request password reset.');
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordResetConfirm = async (username: string, newPassword: string): Promise<string | null> => {
    setIsLoading(true);
    setError(null);
    try {
      const message = await resetPassword(username, newPassword);
      await addAuditLogEntry({
        actor: 'System', // Password reset often doesn't have an active user context, or is self-service
        action: 'Password Reset',
        targetId: username,
        targetName: username,
        details: `Password for user '${username}' reset.`,
      });
      fetchAuditLogs();
      return message;
    } catch (err: any) {
      setError(err.message || 'Failed to reset password.');
      return null;
    } finally {
      setIsLoading(false);
    }
  };
  // --- End Forgot Password Handlers ---

  // Render logic at the top-level
  if (!isLoggedIn) {
    if (currentView === 'register') {
      return (
        <RegisterPage
          onRegister={handleRegister}
          onNavigateToLogin={() => {
            setCurrentView('dashboard'); // Reset to default view for login
            setError(null); // Clear errors
            clearRegistrationSuccess(); // Clear success message if user navigates back
          }}
          isLoading={isLoading}
          error={error}
        />
      );
    } else if (currentView === 'forgotPassword') {
      return (
        <ForgotPasswordPage
          onResetRequest={handlePasswordResetRequest}
          onResetConfirm={handlePasswordResetConfirm}
          onNavigateToLogin={() => {
            setCurrentView('dashboard'); // Go back to login page
            setError(null); // Clear errors
          }}
          isLoading={isLoading}
          error={error}
        />
      );
    }
    // Default to LoginPage when not logged in and not in a specific flow
    return (
      <LoginPage
        onLogin={handleLogin}
        onNavigateToRegister={() => {
          setCurrentView('register');
          setError(null); // Clear any login errors when navigating to register
          clearRegistrationSuccess(); // Clear success message when navigating to register
        }}
        onNavigateToForgotPassword={handleNavigateToForgotPassword} // Pass new handler
        onSsoLogin={handleSsoLogin} // Pass the new SSO handler
        isLoading={isLoading}
        error={error}
        registrationSuccess={registrationSuccess}
        clearRegistrationSuccess={clearRegistrationSuccess}
      />
    );
  }

  // If logged in, render the main application content
  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <Navbar onSelectView={setCurrentView} currentView={currentView} onLogout={handleLogout} currentUser={currentUser} currentUserRole={currentUserRole} />
      <main className="flex-grow pb-8">
        {isLoading && applications.length === 0 && users.length === 0 && auditLogs.length === 0 && currentView !== 'add' && currentView !== 'controlPanel' ? (
          <div className="flex justify-center items-center h-64">
            <p className="text-xl text-gray-700">Loading data...</p>
          </div>
        ) : error ? (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mx-auto max-w-lg mt-8" role="alert">
            <strong className="font-bold">Error!</strong>
            <span className="block sm:inline ml-2">{error}</span>
          </div>
        ) : (
          (() => { // IIFE to encapsulate switch statement for clean JSX
            switch (currentView) {
              case 'dashboard':
                return <Dashboard applications={applications} notifications={notifications} />;
              case 'applications':
                return (
                  <ApplicationTable
                    applications={applications}
                    onEdit={handleEditApplication}
                    onDelete={handleDeleteApplication}
                    onUpdate={handleAddOrUpdateApplication}
                    isLoading={isLoading}
                    currentUserRole={currentUserRole}
                    currentUser={currentUser} // Pass currentUser for granular RBAC
                    onAddComment={handleAddComment} // Pass comment handler
                    onGetCommentsForApplication={handleGetCommentsForApplication} // Pass comment getter
                    onAddAttachment={handleAddAttachment} // Pass attachment handler
                    onDeleteAttachment={handleDeleteAttachment} // Pass delete attachment handler
                    onGetAttachmentsForApplication={handleGetAttachmentsForApplication} // Pass attachment getter
                    onGetTasksForApplication={handleGetTasksForApplication} // Pass new task getter
                  />
                );
              case 'add':
                return (
                  <div className="container mx-auto p-4 md:p-8">
                    <ApplicationForm
                      application={editingApplication}
                      onSubmit={handleAddOrUpdateApplication}
                      onCancel={handleCancelEdit}
                      isLoading={isLoading}
                      currentUserRole={currentUserRole}
                      currentUser={currentUser} // Pass currentUser for granular RBAC
                    />
                  </div>
                );
              case 'controlPanel':
                return (
                  <ControlPanel
                    currentUser={currentUser}
                    currentUserRole={currentUserRole}
                    users={users}
                    onAddUser={handleAddUser}
                    onUpdateUser={handleUpdateUser}
                    onDeleteUser={handleDeleteUser}
                    auditLogs={auditLogs} // Pass audit logs to ControlPanel
                    isLoading={isLoading}
                    error={error}
                  />
                );
              case 'register': // Should not be reached if isLoggedIn is true due to top-level check
                return <p className="text-red-500 text-center py-8">Error: Navigated to register while logged in.</p>;
              case 'forgotPassword': // Should not be reached if isLoggedIn is true
                return <p className="text-red-500 text-center py-8">Error: Navigated to forgot password while logged in.</p>;
              default:
                return <Dashboard applications={applications} notifications={notifications} />;
            }
          })()
        )}
      </main>
      {notifications.length > 0 && notifications.map((n) => (
        <NotificationToast key={n.id} notification={n} onDismiss={handleDismissNotification} />
      ))}
    </div>
  );
};

export default App;