import { AuditLogEntry } from '../types';

const AUDIT_LOG_STORAGE_KEY = 'deac_auditLogs';

const loadAuditLogs = (): AuditLogEntry[] => {
  try {
    const data = localStorage.getItem(AUDIT_LOG_STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Failed to load audit logs from localStorage:', error);
    return [];
  }
};

const saveAuditLogs = (logs: AuditLogEntry[]): void => {
  try {
    localStorage.setItem(AUDIT_LOG_STORAGE_KEY, JSON.stringify(logs));
  } catch (error) {
    console.error('Failed to save audit logs to localStorage:', error);
  }
};

export const getAuditLogs = async (): Promise<AuditLogEntry[]> => {
  return new Promise((resolve) => {
    setTimeout(() => resolve(loadAuditLogs()), 50); // Simulate API delay
  });
};

export const addAuditLogEntry = async (entry: Omit<AuditLogEntry, 'id' | 'timestamp'> & {id?: string, timestamp?: string}): Promise<AuditLogEntry> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const logs = loadAuditLogs();
      const newEntry: AuditLogEntry = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        ...entry,
      };
      logs.unshift(newEntry); // Add to the beginning for most recent first
      // Keep a reasonable number of logs, e.g., 200
      saveAuditLogs(logs.slice(0, 200));
      resolve(newEntry);
    }, 50);
  });
};
