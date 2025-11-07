import { Application, LifecycleStage, ApplicationType, Task } from '../types';

// In-memory store for simulated tasks. Tasks are regenerated on page reload.
const _tasks: Task[] = [];

// Helper to generate a unique ID for tasks
const generateTaskId = () => crypto.randomUUID();

// Helper to generate a simulated Jira link
const generateJiraLink = (taskId: string) => `https://jira.example.com/browse/DEAC-${taskId.substring(0, 8).toUpperCase()}`;

/**
 * Generates simulated tasks for a given application based on its current state.
 * This function is idempotent for the current session; it will not create duplicate tasks
 * based on a simple description match within the same application.
 * @param app The application for which to generate tasks.
 * @returns An array of generated or existing tasks for the application.
 */
export const generateTasksForApplication = (app: Application): Task[] => {
  const existingTasksForApp = _tasks.filter(task => task.applicationId === app.id);
  const newTasks: Task[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const thirtyDaysLater = new Date(today);
  thirtyDaysLater.setDate(today.getDate() + 30);

  const ninetyDaysLater = new Date(today);
  ninetyDaysLater.setDate(today.getDate() + 90);

  // --- Renewal Tasks ---
  if (app.renewalDate) {
    const renewal = new Date(app.renewalDate);
    renewal.setHours(0, 0, 0, 0);
    const diffDays = Math.ceil((renewal.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    let renewalTaskDescription = '';
    let renewalTaskStatus: Task['status'] = 'Open';

    if (diffDays <= 0) {
      renewalTaskDescription = `Address expired license for ${app.name}`;
      renewalTaskStatus = 'Blocked'; // Indicate urgent action needed
    } else if (diffDays <= 30) {
      renewalTaskDescription = `Urgent: Review ${app.name} license renewal (due in ${diffDays} days)`;
      renewalTaskStatus = 'In Progress';
    } else if (diffDays <= 90) {
      renewalTaskDescription = `Review ${app.name} license renewal (due in ${diffDays} days)`;
      renewalTaskStatus = 'Open';
    }

    if (renewalTaskDescription && !existingTasksForApp.some(t => t.description.includes(renewalTaskDescription.substring(0, 20)))) {
      newTasks.push({
        id: generateTaskId(),
        applicationId: app.id,
        description: renewalTaskDescription,
        dueDate: app.renewalDate,
        status: renewalTaskStatus,
        assignedTo: app.businessOwner || 'Unassigned',
        simulatedJiraLink: generateJiraLink(generateTaskId()),
        triggeredBy: 'Renewal',
      });
    }
  }

  // --- Lifecycle Stage Tasks ---
  let stageTaskDescription = '';
  let stageTaskStatus: Task['status'] = 'Open';
  let stageTaskDueDate: string | undefined = undefined;
  let stageTaskAssignedTo: string | undefined = undefined;

  switch (app.currentStage) {
    case LifecycleStage.PROPOSAL:
      stageTaskDescription = `Complete Business Case for ${app.name} application`;
      stageTaskDueDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14).toISOString().split('T')[0];
      stageTaskAssignedTo = app.businessOwner || 'Unassigned';
      break;
    case LifecycleStage.DEVELOPMENT:
      stageTaskDescription = `Conduct Code Review for ${app.name} development sprint`;
      stageTaskDueDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7).toISOString().split('T')[0];
      stageTaskAssignedTo = app.developer || app.technicalOwner || 'Unassigned';
      stageTaskStatus = 'In Progress';
      break;
    case LifecycleStage.TESTING:
      stageTaskDescription = `Perform UAT & Gather Feedback for ${app.name}`;
      stageTaskDueDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 10).toISOString().split('T')[0];
      stageTaskAssignedTo = app.technicalOwner || 'Unassigned';
      stageTaskStatus = 'In Progress';
      break;
    case LifecycleStage.PRODUCTION:
      stageTaskDescription = `Monitor ${app.name} application performance and stability`;
      stageTaskDueDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3).toISOString().split('T')[0];
      stageTaskAssignedTo = app.supportEngineer || app.technicalOwner || 'Unassigned';
      stageTaskStatus = 'In Progress';
      break;
    case LifecycleStage.MAINTENANCE:
      stageTaskDescription = `Perform routine maintenance checks for ${app.name}`;
      stageTaskDueDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 30).toISOString().split('T')[0];
      stageTaskAssignedTo = app.supportEngineer || app.technicalOwner || 'Unassigned';
      break;
    case LifecycleStage.DECOMMISSION:
      stageTaskDescription = `Initiate Data Archival & System Shutdown for ${app.name}`;
      stageTaskDueDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 5).toISOString().split('T')[0];
      stageTaskAssignedTo = app.technicalOwner || 'Unassigned';
      stageTaskStatus = 'Blocked';
      break;
  }

  if (stageTaskDescription && !existingTasksForApp.some(t => t.description.includes(stageTaskDescription.substring(0, 20)))) {
    newTasks.push({
      id: generateTaskId(),
      applicationId: app.id,
      description: stageTaskDescription,
      dueDate: stageTaskDueDate,
      status: stageTaskStatus,
      assignedTo: stageTaskAssignedTo,
      simulatedJiraLink: generateJiraLink(generateTaskId()),
      triggeredBy: 'StageChange',
    });
  }

  // --- Compliance Tasks (for Open Source) ---
  if (app.type === ApplicationType.OPEN_SOURCE && app.complianceStatus === 'Pending Review') {
    const complianceTaskDescription = `Conduct Open Source License Compliance Review for ${app.name}`;
    if (!existingTasksForApp.some(t => t.description.includes(complianceTaskDescription.substring(0, 20)))) {
      newTasks.push({
        id: generateTaskId(),
        applicationId: app.id,
        description: complianceTaskDescription,
        dueDate: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 21).toISOString().split('T')[0],
        status: 'Open',
        assignedTo: app.technicalOwner || 'Unassigned',
        simulatedJiraLink: generateJiraLink(generateTaskId()),
        triggeredBy: 'Compliance',
      });
    }
  }

  // Add new tasks to the global in-memory store
  _tasks.push(...newTasks);

  // Return all tasks for the app (existing and newly generated)
  return _tasks.filter(task => task.applicationId === app.id);
};

/**
 * Retrieves simulated tasks for a specific application.
 * This function will first ensure tasks are generated if they don't exist in the current session.
 * @param applicationId The ID of the application.
 * @returns A promise resolving to an array of tasks for the specified application.
 */
export const getTasksForApplication = async (application: Application): Promise<Task[]> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      // Ensure tasks are generated if not already in _tasks for this app
      // This makes the task generation dynamic and on-demand when the application details are viewed.
      const currentTasksForApp = _tasks.filter(task => task.applicationId === application.id);
      if (currentTasksForApp.length === 0) {
        // Generate new tasks if none exist for this app in the current session
        const generated = generateTasksForApplication(application);
        resolve(generated);
      } else {
        // Otherwise, just return the existing ones (they might have been updated by a previous generate call if logic allows)
        resolve(currentTasksForApp);
      }
    }, 50); // Simulate API delay
  });
};

/**
 * Manually adds a task to an application (for future UI expansion).
 * @param newTask The task to add.
 * @returns A promise resolving to the added task.
 */
export const addManualTask = async (newTask: Omit<Task, 'id' | 'simulatedJiraLink'> & {id?: string}): Promise<Task> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const taskWithId: Task = {
        id: generateTaskId(),
        simulatedJiraLink: generateJiraLink(generateTaskId()),
        ...newTask,
        triggeredBy: 'Manual', // Ensure it's marked as manual
        status: newTask.status || 'Open', // Default status if not provided
      };
      _tasks.push(taskWithId);
      resolve(taskWithId);
    }, 100);
  });
};

/**
 * Updates an existing task (for future UI expansion).
 * @param updatedTask The task to update.
 * @returns A promise resolving to the updated task.
 */
export const updateTask = async (updatedTask: Task): Promise<Task> => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const index = _tasks.findIndex(t => t.id === updatedTask.id);
      if (index !== -1) {
        _tasks[index] = updatedTask;
        resolve(updatedTask);
      } else {
        reject(new Error('Task not found'));
      }
    }, 100);
  });
};

/**
 * Deletes a task by ID (for future UI expansion).
 * @param taskId The ID of the task to delete.
 * @returns A promise resolving to void on success.
 */
export const deleteTask = async (taskId: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const initialLength = _tasks.length;
      _tasks.splice(_tasks.findIndex(t => t.id === taskId), 1);
      if (_tasks.length < initialLength) {
        resolve();
      } else {
        reject(new Error('Task not found'));
      }
    }, 100);
  });
};

// Clear tasks function, useful for resetting the simulation
export const clearAllTasks = (): void => {
  _tasks.length = 0;
};
