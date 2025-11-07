
import React from 'react';
import { Application, Notification } from '../types';

interface AlertsWidgetProps {
  applications: Application[];
  notifications: Notification[]; // Added for general notifications if needed
}

const AlertsWidget: React.FC<AlertsWidgetProps> = ({ applications }) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0); // Normalize today to start of day

  const ninetyDaysLater = new Date(today);
  ninetyDaysLater.setDate(today.getDate() + 90);

  const thirtyDaysLater = new Date(today);
  thirtyDaysLater.setDate(today.getDate() + 30);

  const criticalRenewalAlerts = applications.filter(app => {
    if (!app.renewalDate) return false;
    const renewal = new Date(app.renewalDate);
    renewal.setHours(0, 0, 0, 0); // Normalize renewal date to start of day
    return renewal > today && renewal <= thirtyDaysLater;
  }).sort((a, b) => new Date(a.renewalDate!).getTime() - new Date(b.renewalDate!).getTime());

  const warningRenewalAlerts = applications.filter(app => {
    if (!app.renewalDate) return false;
    const renewal = new Date(app.renewalDate);
    renewal.setHours(0, 0, 0, 0); // Normalize renewal date to start of day
    // Only include if not already in critical
    return renewal > thirtyDaysLater && renewal <= ninetyDaysLater;
  }).sort((a, b) => new Date(a.renewalDate!).getTime() - new Date(b.renewalDate!).getTime());

  const expiredLicenses = applications.filter(app => {
    if (!app.renewalDate) return false;
    const renewal = new Date(app.renewalDate);
    renewal.setHours(0, 0, 0, 0); // Normalize renewal date to start of day
    return renewal < today;
  }).sort((a, b) => new Date(b.renewalDate!).getTime() - new Date(a.renewalDate!).getTime()); // Sort expired from newest to oldest

  const ownershipGaps = applications.filter(app => !app.businessOwner || !app.technicalOwner);

  const totalUpcomingRenewals = criticalRenewalAlerts.length + warningRenewalAlerts.length;

  return (
    <div className="bg-white p-6 rounded-lg shadow-md mb-6 w-full lg:w-1/3 card-hover-effect">
      <h2 className="text-2xl font-semibold text-gray-800 mb-4">Alerts & Reminders</h2>

      {expiredLicenses.length > 0 && (
        <div className="mb-4 p-4 bg-red-100 border-l-4 border-red-500 text-red-700 rounded-md" aria-live="polite">
          <h3 className="font-bold mb-2">Expired Licenses ({expiredLicenses.length})</h3>
          <ul className="list-disc ml-5 text-sm">
            {expiredLicenses.slice(0, 3).map(app => (
              <li key={app.id}>
                <span className="font-semibold">{app.name}</span> - Expired on {app.renewalDate ? new Date(app.renewalDate).toLocaleDateString() : 'N/A'}
              </li>
            ))}
            {expiredLicenses.length > 3 && <li>And {expiredLicenses.length - 3} more...</li>}
          </ul>
        </div>
      )}

      {criticalRenewalAlerts.length > 0 && (
        <div className="mb-4 p-4 bg-red-100 border-l-4 border-red-500 text-red-700 rounded-md" aria-live="polite">
          <h3 className="font-bold mb-2">Critical Renewals ({criticalRenewalAlerts.length})</h3>
          <ul className="list-disc ml-5 text-sm">
            {criticalRenewalAlerts.slice(0, 3).map(app => (
              <li key={app.id}>
                <span className="font-semibold">{app.name}</span> - Renews by {app.renewalDate ? new Date(app.renewalDate).toLocaleDateString() : 'N/A'} (within 30 days)
              </li>
            ))}
            {criticalRenewalAlerts.length > 3 && <li>And {criticalRenewalAlerts.length - 3} more...</li>}
          </ul>
        </div>
      )}

      {warningRenewalAlerts.length > 0 && (
        <div className="mb-4 p-4 bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 rounded-md" aria-live="polite">
          <h3 className="font-bold mb-2">Upcoming Renewals ({warningRenewalAlerts.length})</h3>
          <ul className="list-disc ml-5 text-sm">
            {warningRenewalAlerts.slice(0, 3).map(app => (
              <li key={app.id}>
                <span className="font-semibold">{app.name}</span> - Renews by {app.renewalDate ? new Date(app.renewalDate).toLocaleDateString() : 'N/A'} (within 90 days)
              </li>
            ))}
            {warningRenewalAlerts.length > 3 && <li>And {warningRenewalAlerts.length - 3} more...</li>}
          </ul>
        </div>
      )}

      {ownershipGaps.length > 0 && (
        <div className="p-4 bg-blue-100 border-l-4 border-blue-500 text-blue-700 rounded-md" aria-live="polite">
          <h3 className="font-bold mb-2">Ownership Gaps ({ownershipGaps.length})</h3>
          <ul className="list-disc ml-5 text-sm">
            {ownershipGaps.slice(0, 3).map(app => (
              <li key={app.id}>
                <span className="font-semibold">{app.name}</span> - Missing{' '}
                {!app.businessOwner && 'Business Owner'}
                {!app.businessOwner && !app.technicalOwner && ' and '}
                {!app.technicalOwner && 'Technical Owner'}
              </li>
            ))}
            {ownershipGaps.length > 3 && <li>And {ownershipGaps.length - 3} more...</li>}
          </ul>
        </div>
      )}

      {expiredLicenses.length === 0 && totalUpcomingRenewals === 0 && ownershipGaps.length === 0 && (
        <p className="text-gray-600">No immediate alerts or reminders.</p>
      )}
    </div>
  );
};

export default AlertsWidget;
