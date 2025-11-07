

import { ApplicationType, LifecycleStage, MilestoneStatus } from './types';

export const APPLICATION_TYPES: ApplicationType[] = [
  ApplicationType.WEB,
  ApplicationType.COTS,
  ApplicationType.OPEN_SOURCE,
  ApplicationType.IN_HOUSE,
];

export const LIFECYCLE_STAGES: LifecycleStage[] = [
  LifecycleStage.PROPOSAL,
  LifecycleStage.DEVELOPMENT,
  LifecycleStage.TESTING,
  LifecycleStage.PRODUCTION,
  LifecycleStage.MAINTENANCE,
  LifecycleStage.DECOMMISSION,
];

export const MILESTONE_STATUSES: MilestoneStatus[] = [
  MilestoneStatus.PLANNED,
  MilestoneStatus.IN_PROGRESS,
  MilestoneStatus.COMPLETED,
  MilestoneStatus.DELAYED,
  MilestoneStatus.CANCELLED,
];

export const INTEGRATION_SYSTEMS: string[] = [
  'Active Directory',
  'Jira',
  'ServiceNow',
  'Veeam',
  'Other',
];

export const GEMINI_MODEL_NAME = 'gemini-2.5-flash';

export const ADMIN_USERNAME = 'root';
export const ADMIN_PASSWORD = 'password'; // This should be securely hashed in a real application