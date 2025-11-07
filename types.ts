

export enum ApplicationType {
  WEB = 'Web',
  COTS = 'COTS',
  OPEN_SOURCE = 'Open Source',
  IN_HOUSE = 'In-house',
}

export enum LifecycleStage {
  PROPOSAL = 'Proposal',
    DEVELOPMENT = 'Development',
  TESTING = 'Testing',
  PRODUCTION = 'Production',
  MAINTENANCE = 'Maintenance',
  DECOMMISSION = 'Decommission',
}

export enum MilestoneStatus {
  PLANNED = 'Planned',
  IN_PROGRESS = 'In Progress',
  COMPLETED = 'Completed',
  DELAYED = 'Delayed',
  CANCELLED = 'Cancelled',
}

export interface Milestone {
  id: string; // Unique ID for each milestone for React keys and easier management
  name: string;
  dueDate: string; // ISO Date string
  status: MilestoneStatus;
  dependsOn?: string[]; // New field: Array of milestone IDs this milestone depends on
}

export interface Comment {
  id: string;
  applicationId: string;
  author: string;
  timestamp: string; // ISO Date string
  text: string;
}

export interface Attachment {
  id: string;
  applicationId: string;
  filename: string;
  size: number; // Simulated size in bytes
  fileType: string; // e.g., 'application/pdf', 'image/jpeg'
  simulatedUrl: string; // A placeholder URL for download
  uploadedBy: string;
  timestamp: string; // ISO Date string
}

export interface Task {
  id: string;
  applicationId: string;
  description: string;
  dueDate?: string; // ISO Date string
  status: 'Open' | 'In Progress' | 'Completed' | 'Blocked';
  assignedTo?: string;
  simulatedJiraLink: string; // A placeholder URL for a simulated Jira ticket
  triggeredBy: 'Renewal' | 'StageChange' | 'Compliance' | 'Manual';
}

export interface Application {
  id: string;
  name: string;
  type: ApplicationType;
  description?: string;
  function: string;
  businessOwner: string;
  technicalOwner: string;
  manager?: string;
  developer?: string;
  supportEngineer?: string;
  vendorName?: string;
  vendorContact?: string;
  contractDetails?: string;
  purchaseDate?: string; // ISO Date string
  licenseDurationMonths?: number;
  cost?: number; // Initial purchase cost
  developmentHours?: number;
  maintenanceEfforts?: number; // In hours per month/year
  currentStage: LifecycleStage;
  renewalDate?: string; // Calculated ISO Date string
  complianceStatus?: string; // For Open Source, e.g., 'Compliant', 'Non-compliant', 'Pending Review'
  openSourceRepoLink?: string;
  openSourceLicenseInfo?: string; // Gemini generated info (JSON string)
  integratedSystems?: string[]; // e.g., ['Jira', 'Active Directory']
  lifecycleMilestones?: Milestone[]; // New field for lifecycle milestones
  versionControlSystem?: string; // e.g., 'Git', 'SVN', 'Perforce'
  repositoryUrl?: string; // e.g., 'https://github.com/org/repo'
  notes?: string;
  dateAdded?: string; // New field to store the creation date of the application
  comments?: Comment[]; // New: Embedded comments
  attachments?: Attachment[]; // New: Embedded attachments metadata
  // customFieldValues?: Record<string, string | number | undefined>; // Deferred for now
}

export interface LicenseAnalysisResult {
  licenseType: string;
  usagePermissions: string;
  complianceConsiderations: string;
  estimatedLicenseDurationMonths: number | null; // New: AI's estimate for license duration in months (0 for perpetual, null if indeterminate)
  recommendedComplianceStatus: string; // New: AI's recommended compliance status
}

// New: Interface for COTS risk assessment results
export interface CotsRiskAssessmentResult {
  complianceConsiderations: string;
  recommendedComplianceStatus: string;
  riskScore: number; // e.g., 1-100
  mitigationSuggestions: string[]; // Changed to array of strings
}


export interface ChartDataPoint {
  name: string;
  value: number;
}

export interface User {
  username: string;
  passwordHash: string; // Storing a hash, even if simple, for demonstration
  role?: 'admin' | 'user'; // Added for role-based access control
}

export interface Notification {
  id: string;
  message: string;
  type: 'info' | 'warning' | 'critical';
  applicationId?: string; // Link notification to a specific application
}

export interface AuditLogEntry {
  id: string;
  timestamp: string; // ISO Date string
  actor: string; // username
  action: string; // e.g., 'Application Added', 'Application Updated', 'Stage Changed to Production'
  targetId: string; // application ID
  targetName: string; // application name for easier viewing
  details?: string; // additional context like old/new values, approval reason
}

// Define the global View type for navigation
export type View = 'dashboard' | 'applications' | 'add' | 'controlPanel' | 'register' | 'forgotPassword';