import { User } from '../types';
import { ADMIN_USERNAME, ADMIN_PASSWORD } from '../constants';

const USERS_STORAGE_KEY = 'deac_users';
const CURRENT_USER_STORAGE_KEY = 'deac_currentUser';

// Interface for authenticated user details stored in session
export interface AuthenticatedUser {
  username: string;
  role: 'admin' | 'user';
}

// Define a constant for the SSO user
export const SSO_USERNAME = 'sso_user';

// Utility to "hash" password for client-side storage (NOT SECURE FOR PRODUCTION)
const hashPassword = (password: string): string => {
  // In a real application, use a strong hashing algorithm (e.g., bcrypt) on the server-side.
  return btoa(password); // Base64 encode for simple demonstration
};

const verifyPassword = (password: string, hashedPasswordFromStorage: string): boolean => {
  return hashPassword(password) === hashedPasswordFromStorage;
};

// Initialize default admin user if not present
const initializeAdminUser = () => {
  const usersJson = localStorage.getItem(USERS_STORAGE_KEY);
  let users: User[] = usersJson ? JSON.parse(usersJson) : [];

  if (!users.some(user => user.username === ADMIN_USERNAME)) {
    const adminUser: User = {
      username: ADMIN_USERNAME,
      passwordHash: hashPassword(ADMIN_PASSWORD),
      role: 'admin', // Assign admin role
    };
    users.push(adminUser);
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  }
};

// Initialize a predefined SSO user if not present
const initializeSsoUser = () => {
  const usersJson = localStorage.getItem(USERS_STORAGE_KEY);
  let users: User[] = usersJson ? JSON.parse(usersJson) : [];

  if (!users.some(user => user.username === SSO_USERNAME)) {
    const ssoUser: User = {
      username: SSO_USERNAME,
      passwordHash: hashPassword('sso_password'), // Placeholder hash, not used for direct login
      role: 'user', // Default to 'user' role for SSO user
    };
    users.push(ssoUser);
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  }
};

initializeAdminUser(); // Call on module load
initializeSsoUser(); // Initialize the SSO user

export const registerUser = (username: string, password: string): boolean => {
  if (!username.trim() || !password.trim()) {
    throw new Error('Username and password cannot be empty.');
  }

  const usersJson = localStorage.getItem(USERS_STORAGE_KEY);
  const users: User[] = usersJson ? JSON.parse(usersJson) : [];

  if (users.some(user => user.username === username)) {
    throw new Error('Username already exists. Please choose a different username.');
  }

  const newUser: User = {
    username,
    passwordHash: hashPassword(password),
    role: 'user', // Default to 'user' role for new registrations
  };
  users.push(newUser);
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  return true;
};

// New function for adding users via Control Panel (allows role assignment)
export const addUser = (username: string, password: string, role: 'admin' | 'user'): boolean => {
  if (!username.trim() || !password.trim()) {
    throw new Error('Username and password cannot be empty.');
  }

  const usersJson = localStorage.getItem(USERS_STORAGE_KEY);
  const users: User[] = usersJson ? JSON.parse(usersJson) : [];

  if (users.some(user => user.username === username)) {
    throw new Error('Username already exists.');
  }

  const newUser: User = {
    username,
    passwordHash: hashPassword(password),
    role,
  };
  users.push(newUser);
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  return true;
};


export const loginUser = (username: string, password: string): boolean => {
  const usersJson = localStorage.getItem(USERS_STORAGE_KEY);
  const users: User[] = usersJson ? JSON.parse(usersJson) : [];

  const user = users.find(u => u.username === username);

  if (user && verifyPassword(password, user.passwordHash)) {
    const authUser: AuthenticatedUser = {
      username: user.username,
      role: user.role || 'user', // Default to 'user' if role is missing (for older data consistency)
    };
    localStorage.setItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(authUser));
    return true;
  }
  return false;
};

/**
 * Simulates a Single Sign-On (SSO) login.
 * Directly logs in the predefined SSO_USERNAME without password.
 * In a real application, this would involve a redirect to an Identity Provider.
 */
export const ssoLogin = (): boolean => {
  const usersJson = localStorage.getItem(USERS_STORAGE_KEY);
  const users: User[] = usersJson ? JSON.parse(usersJson) : [];

  const user = users.find(u => u.username === SSO_USERNAME);

  if (user) {
    const authUser: AuthenticatedUser = {
      username: user.username,
      role: user.role || 'user',
    };
    localStorage.setItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(authUser));
    return true;
  }
  return false; // Should not happen if initializeSsoUser is called correctly
};

export const logoutUser = (): void => {
  localStorage.removeItem(CURRENT_USER_STORAGE_KEY);
};

export const isAuthenticated = (): boolean => {
  return !!localStorage.getItem(CURRENT_USER_STORAGE_KEY);
};

export const getAuthenticatedUser = (): AuthenticatedUser | null => {
  const userJson = localStorage.getItem(CURRENT_USER_STORAGE_KEY);
  if (!userJson) return null;
  try {
    return JSON.parse(userJson) as AuthenticatedUser;
  } catch (e) {
    console.error('Failed to parse authenticated user from localStorage', e);
    return null;
  }
};

// New function to get all registered users
export const getUsers = (): User[] => {
  const usersJson = localStorage.getItem(USERS_STORAGE_KEY);
  return usersJson ? JSON.parse(usersJson) : [];
};

export const getCurrentUser = (): string | null => {
  const authUser = getAuthenticatedUser();
  return authUser ? authUser.username : null;
};

export const getCurrentUserRole = (): 'admin' | 'user' | null => {
  const authUser = getAuthenticatedUser();
  return authUser ? authUser.role : null;
};

// New function to update a user's password and/or role
export const updateUser = (username: string, newPassword?: string, newRole?: 'admin' | 'user'): boolean => {
  const usersJson = localStorage.getItem(USERS_STORAGE_KEY);
  let users: User[] = usersJson ? JSON.parse(usersJson) : [];

  const userIndex = users.findIndex(u => u.username === username);

  if (userIndex === -1) {
    throw new Error('User not found.');
  }

  const userToUpdate = users[userIndex];
  if (newPassword && newPassword.trim()) { // Only update if new password is provided and not empty
    userToUpdate.passwordHash = hashPassword(newPassword);
  }
  if (newRole) {
    userToUpdate.role = newRole;
  }

  users[userIndex] = userToUpdate;
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));

  // If the currently logged-in user is being updated, refresh their session data
  const currentUser = getAuthenticatedUser();
  if (currentUser && currentUser.username === username) {
    const updatedAuthUser: AuthenticatedUser = {
      username: userToUpdate.username,
      role: userToUpdate.role || 'user',
    };
    localStorage.setItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(updatedAuthUser));
  }

  return true;
};

// New function to delete a user
export const deleteUser = (username: string): boolean => {
  const usersJson = localStorage.getItem(USERS_STORAGE_KEY);
  let users: User[] = usersJson ? JSON.parse(usersJson) : [];

  const initialLength = users.length;
  users = users.filter(u => u.username !== username);

  if (users.length < initialLength) {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    return true;
  }
  throw new Error('User not found.');
};

/**
 * Simulates sending a password reset link to the user's registered email (username).
 * In a real application, this would involve sending an actual email with a token.
 * For this frontend-only demo, it just validates the username.
 * @param username The username to send the reset link to.
 * @returns A success message if the user exists, otherwise throws an error.
 */
export const requestPasswordReset = async (username: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const usersJson = localStorage.getItem(USERS_STORAGE_KEY);
      const users: User[] = usersJson ? JSON.parse(usersJson) : [];
      const userExists = users.some(u => u.username === username);

      if (userExists) {
        // In a real app, generate a token, save it with an expiry, and email the user a link.
        // For now, simulate success.
        resolve('If this username is registered, a password reset link has been sent to the associated email.');
      } else {
        // For security, it's often better not to confirm if a username exists
        // but for this demo, we can give a clearer error.
        reject(new Error('Username not found.'));
      }
    }, 500); // Simulate network delay
  });
};

/**
 * Resets the user's password after they've (simulated) received a reset link.
 * In a real application, this would verify the token from the reset link.
 * For this frontend-only demo, it directly updates the password.
 * @param username The username for which to reset the password.
 * @param newPassword The new password for the user.
 * @returns A success message if the password was reset, otherwise throws an error.
 */
export const resetPassword = async (username: string, newPassword: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (!newPassword.trim()) {
        reject(new Error('New password cannot be empty.'));
        return;
      }

      const usersJson = localStorage.getItem(USERS_STORAGE_KEY);
      let users: User[] = usersJson ? JSON.parse(usersJson) : [];

      const userIndex = users.findIndex(u => u.username === username);

      if (userIndex === -1) {
        reject(new Error('User not found. Cannot reset password.'));
        return;
      }

      users[userIndex].passwordHash = hashPassword(newPassword);
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
      resolve('Your password has been successfully reset!');
    }, 500); // Simulate network delay
  });
};