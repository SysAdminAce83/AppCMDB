import { Application } from '../types';
import { addAuditLogEntry } from './auditService'; // Import the new audit service
import { getCurrentUser } from './authService'; // To get the current user for audit logs

const STORAGE_KEY = 'almApplications';

const loadApplications = (): Application[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Failed to load applications from localStorage:', error);
    return [];
  }
};

const saveApplications = (applications: Application[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(applications));
  } catch (error) {
    console.error('Failed to save applications to localStorage:', error);
  }
};

export const getApplications = async (): Promise<Application[]> => {
  return new Promise((resolve) => {
    setTimeout(() => resolve(loadApplications()), 100); // Simulate API delay
  });
};

export const getApplicationById = async (id: string): Promise<Application | undefined> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const applications = loadApplications();
      resolve(applications.find(app => app.id === id));
    }, 100);
  });
};

export const addApplication = async (newApp: Omit<Application, 'id'>): Promise<Application> => {
  return new Promise((resolve) => {
    setTimeout(async () => {
      const applications = loadApplications();
      // Add dateAdded field when creating a new application
      const appWithId: Application = { ...newApp, id: crypto.randomUUID(), dateAdded: new Date().toISOString() };
      applications.push(appWithId);
      saveApplications(applications);

      // Add audit log entry
      await addAuditLogEntry({
        actor: getCurrentUser() || 'System',
        action: 'Application Added',
        targetId: appWithId.id,
        targetName: appWithId.name,
        details: `Application '${appWithId.name}' added to the catalog.`,
      });

      resolve(appWithId);
    }, 200);
  });
};

export const updateApplication = async (updatedApp: Application, oldStage?: string, newStage?: string, approvalReason?: string): Promise<Application> => {
  return new Promise((resolve, reject) => {
    setTimeout(async () => {
      let applications = loadApplications();
      const index = applications.findIndex(app => app.id === updatedApp.id);
      if (index !== -1) {
        // Capture old application state for audit logging
        const oldApp = applications[index];
        applications[index] = updatedApp;
        saveApplications(applications);

        // Add audit log entry for general update
        let details = `Application '${updatedApp.name}' updated.`;
        
        // Add specific audit log entry for stage changes, especially production/decommission
        if (oldStage && newStage && oldStage !== newStage) {
          details = `Application '${updatedApp.name}' stage changed from '${oldStage}' to '${newStage}'.`;
          if ((newStage === 'Production' || newStage === 'Decommission') && approvalReason) {
            details += ` Approval Reason: "${approvalReason}"`;
          }
        }

        await addAuditLogEntry({
          actor: getCurrentUser() || 'System',
          action: 'Application Updated',
          targetId: updatedApp.id,
          targetName: updatedApp.name,
          details: details,
        });

        resolve(updatedApp);
      } else {
        reject(new Error('Application not found'));
      }
    }, 200);
  });
};

export const deleteApplication = async (id: string, name: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    setTimeout(async () => {
      let applications = loadApplications();
      const initialLength = applications.length;
      applications = applications.filter(app => app.id !== id);
      if (applications.length < initialLength) {
        saveApplications(applications);

        // Add audit log entry
        await addAuditLogEntry({
          actor: getCurrentUser() || 'System',
          action: 'Application Deleted',
          targetId: id,
          targetName: name,
          details: `Application '${name}' deleted from the catalog.`,
        });

        resolve();
      } else {
        reject(new Error('Application not found'));
      }
    }, 200);
  });
};