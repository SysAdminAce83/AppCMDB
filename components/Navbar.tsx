import React from 'react';
import { View } from '../types'; // Import View type

interface NavbarProps {
  onSelectView: (view: 'dashboard' | 'applications' | 'add' | 'controlPanel') => void;
  // Fix: Broaden the type of currentView to accept all possible View states from App.tsx
  currentView: View; 
  onLogout: () => void;
  currentUser: string | null;
  currentUserRole: 'admin' | 'user' | null;
}

const Navbar: React.FC<NavbarProps> = ({ onSelectView, currentView, onLogout, currentUser, currentUserRole }) => {
  const isAdmin = currentUserRole === 'admin';

  // Fix: Changed viewName type to match the types used for buttons. 
  // The currentView can be broader, and the comparison will correctly highlight.
  const getNavLinkClasses = (viewName: 'dashboard' | 'applications' | 'add' | 'controlPanel') =>
    `px-4 py-2 rounded-md text-sm font-medium transition-colors duration-200 
    ${currentView === viewName
      ? 'bg-blue-600 text-white shadow-md'
      : 'text-blue-200 hover:bg-blue-700 hover:text-white'
    }`;

  // Fix: Changed viewName type to match the types used for buttons.
  const getDisabledNavLinkClasses = (viewName: 'add' | 'controlPanel') =>
    `px-4 py-2 rounded-md text-sm font-medium transition-colors duration-200 
    ${currentView === viewName
      ? 'bg-blue-400 text-gray-200 shadow-md cursor-not-allowed'
      : 'text-blue-300 bg-blue-700 opacity-70 cursor-not-allowed'
    }`;


  return (
    <nav className="bg-blue-800 p-4 shadow-lg sticky top-0 z-50">
      <div className="container mx-auto flex flex-wrap items-center justify-between">
        <div className="text-white text-2xl font-bold mb-2 md:mb-0">DAYCO Enterprise App Catalog (DEAC) System</div>
        <div className="flex flex-wrap items-center space-x-2 md:space-x-4">
          <button
            onClick={() => onSelectView('dashboard')}
            className={getNavLinkClasses('dashboard')}
          >
            Dashboard
          </button>
          <button
            onClick={() => onSelectView('applications')}
            className={getNavLinkClasses('applications')}
          >
            Applications
          </button>
          <button
            onClick={() => onSelectView('add')}
            className={isAdmin ? getNavLinkClasses('add') : getDisabledNavLinkClasses('add')}
            disabled={!isAdmin}
            title={!isAdmin ? "Only administrators can add applications" : "Add New Application"}
          >
            Add Application
          </button>
          <button
            onClick={() => onSelectView('controlPanel')}
            className={isAdmin ? getNavLinkClasses('controlPanel') : getDisabledNavLinkClasses('controlPanel')}
            disabled={!isAdmin}
            title={!isAdmin ? "Only administrators can access the Control Panel" : "Access Control Panel"}
          >
            Control Panel
          </button>
          <button
            onClick={onLogout}
            className="px-4 py-2 rounded-md text-sm font-medium transition-colors duration-200 bg-red-600 text-white hover:bg-red-700 shadow-md ml-4"
          >
            Logout ({currentUser})
          </button>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;