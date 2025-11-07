import { Application, Notification } from '../types';

export const generateRenewalNotifications = (
  applications: Application[],
  daysUntilWarning: number = 90,
  daysUntilCritical: number = 30,
): Notification[] => {
  const notifications: Notification[] = [];
  const today = new Date();

  applications.forEach(app => {
    if (app.renewalDate) {
      const renewal = new Date(app.renewalDate);
      const diffTime = renewal.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays <= 0) {
        // Expired, already handled in AlertsWidget, but could add critical here too
        // notifications.push({
        //   id: `expired-${app.id}`,
        //   message: `${app.name} license expired on ${renewal.toLocaleDateString()}.`,
        //   type: 'critical',
        //   applicationId: app.id,
        // });
      } else if (diffDays <= daysUntilCritical) {
        notifications.push({
          id: `critical-renewal-${app.id}`,
          message: `${app.name} license renews in ${diffDays} days on ${renewal.toLocaleDateString()}.`,
          type: 'critical',
          applicationId: app.id,
        });
      } else if (diffDays <= daysUntilWarning) {
        notifications.push({
          id: `warning-renewal-${app.id}`,
          message: `${app.name} license renews in ${diffDays} days on ${renewal.toLocaleDateString()}.`,
          type: 'warning',
          applicationId: app.id,
        });
      }
    }
  });

  return notifications;
};
