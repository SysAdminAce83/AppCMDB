
import React, { useMemo } from 'react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend
} from 'recharts';
import { Application, ApplicationType, ChartDataPoint, LifecycleStage, Notification, MilestoneStatus } from '../types';
import AlertsWidget from './AlertsWidget';
import { APPLICATION_TYPES, LIFECYCLE_STAGES, MILESTONE_STATUSES } from '../constants';

interface DashboardProps {
  applications: Application[];
  notifications: Notification[]; // Added
}

const COLORS = [
  '#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D', '#FFC0CB', '#DA70D6',
  '#90EE90', '#ADD8E6', '#F08080', '#DDA0DD', '#FFA07A', '#EE82EE', '#7FFFD4', '#B0E0E6'
];

const Dashboard: React.FC<DashboardProps> = ({ applications, notifications }) => {

  const appCountByType = useMemo(() => {
    const counts = APPLICATION_TYPES.reduce((acc, type) => ({ ...acc, [type]: 0 }), {} as Record<ApplicationType, number>);
    applications.forEach(app => {
      counts[app.type]++;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [applications]);

  const appCountByStage = useMemo(() => {
    const counts = LIFECYCLE_STAGES.reduce((acc, stage) => ({ ...acc, [stage]: 0 }), {} as Record<LifecycleStage, number>);
    applications.forEach(app => {
      counts[app.currentStage]++;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [applications]);

  const tcoByAppType = useMemo(() => {
    const tcos: Record<ApplicationType, { value: number; count: number }> =
      // Fix: Ensure the initial type assertion correctly sets 'value' as 'number'
      APPLICATION_TYPES.reduce((acc, type) => ({ ...acc, [type]: { value: 0, count: 0 } }), {} as Record<ApplicationType, { value: number; count: number }>);
    applications.forEach(app => {
      // Mock TCO calculation: initial cost + (dev hours * rate) + (maintenance hours * rate)
      const totalCost = (app.cost || 0) + (app.developmentHours ? app.developmentHours * 50 : 0) + (app.maintenanceEfforts ? app.maintenanceEfforts * 100 * 12 : 0); // Mock monthly maintenance to annual
      tcos[app.type].value += totalCost;
      tcos[app.type].count++;
    });
    return Object.entries(tcos).map(([name, data]) => ({ name, value: Math.round(data.value), count: data.count }));
  }, [applications]);

  const tcoByVendor = useMemo(() => {
    const tcos: Record<string, number> = {};
    applications.forEach(app => {
      const vendorName = app.vendorName || 'Unknown Vendor';
      const totalCost = (app.cost || 0) + (app.developmentHours ? app.developmentHours * 50 : 0) + (app.maintenanceEfforts ? app.maintenanceEfforts * 100 * 12 : 0);
      tcos[vendorName] = (tcos[vendorName] || 0) + totalCost;
    });
    return Object.entries(tcos).map(([name, value]) => ({ name, value: Math.round(value) }));
  }, [applications]);

  const milestoneProgressData = useMemo(() => {
    const counts = MILESTONE_STATUSES.reduce((acc, status) => ({ ...acc, [status]: 0 }), {} as Record<MilestoneStatus, number>);
    applications.forEach(app => {
      app.lifecycleMilestones?.forEach(milestone => {
        counts[milestone.status]++;
      });
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [applications]);

  // New: Get the 5 most recently added applications
  const recentlyAddedApplications = useMemo(() => {
    return applications
      .filter(app => app.dateAdded) // Only consider applications with a dateAdded
      .sort((a, b) => new Date(b.dateAdded!).getTime() - new Date(a.dateAdded!).getTime()) // Sort descending
      .slice(0, 5); // Take the top 5
  }, [applications]);

  // New: Applications by Compliance Status
  const appCountByComplianceStatus = useMemo(() => {
    const counts: Record<string, number> = {};
    applications.forEach(app => {
      const status = app.complianceStatus || 'Not Specified';
      counts[status] = (counts[status] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [applications]);

  // New: Milestone Progress by Due Date Range
  const milestonesByDueDateRange = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const thirtyDaysLater = new Date(today);
    thirtyDaysLater.setDate(today.getDate() + 30);

    const ninetyDaysLater = new Date(today);
    ninetyDaysLater.setDate(today.getDate() + 90);

    // Fix: Explicitly type the 'ranges' object to ensure number type for values
    const ranges: Record<string, number> = {
      'Overdue': 0,
      'Due in Next 30 Days': 0,
      'Due in 31-90 Days': 0,
      'Future (>90 Days)': 0,
      'No Due Date': 0,
    };

    applications.forEach(app => {
      app.lifecycleMilestones?.forEach(milestone => {
        if (!milestone.dueDate) {
          ranges['No Due Date']++;
          return;
        }
        const dueDate = new Date(milestone.dueDate);
        dueDate.setHours(0, 0, 0, 0);

        if (dueDate < today) {
          ranges['Overdue']++;
        } else if (dueDate <= thirtyDaysLater) {
          ranges['Due in Next 30 Days']++;
        } else if (dueDate <= ninetyDaysLater) {
          ranges['Due in 31-90 Days']++;
        } else {
          ranges['Future (>90 Days)']++;
        }
      });
    });

    // Fix: Remove redundant type assertion as `value` is already a number from `ranges` initialization.
    return Object.entries(ranges).map(([name, value]) => ({ name, value }));
  }, [applications]);


  const totalApplications = applications.length;
  // Fix: The type for `data` in the reduce callback was too specific and was causing a type inference issue.
  // Allowing TypeScript to infer the type from `tcoByAppType` correctly resolves it.
  const totalTCO = tcoByAppType.reduce((sum, data) => sum + data.value, 0);

  return (
    <div className="container mx-auto p-4 md:p-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">DEAC Dashboard</h1>

      <div className="flex flex-col lg:flex-row gap-6 mb-8">
        <div className="text-white p-6 rounded-lg shadow-md flex-1 gradient-blue-tile">
          <p className="text-sm opacity-90">Total Applications</p>
          <p className="text-4xl font-bold">{totalApplications}</p>
        </div>
        <div className="text-white p-6 rounded-lg shadow-md flex-1 gradient-green-tile">
          <p className="text-sm opacity-90">Estimated Total TCO</p>
          <p className="text-4xl font-bold">${totalTCO.toLocaleString()}</p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 mb-8">
        <AlertsWidget applications={applications} notifications={notifications} />

        <div className="bg-white p-6 rounded-lg shadow-md w-full lg:w-2/3 card-hover-effect">
          <h2 className="text-2xl font-semibold text-gray-800 mb-4">Applications by Type</h2>
          {applications.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={appCountByType}
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                  // Fix: Adjust the type of the label callback parameters to match Recharts' internal `PieLabelRenderProps`,
                  // where `name` is an optional property. We handle the potential `undefined` value defensively.
                  label={({ name, percent }: { name?: string; percent?: number }) => `${name || 'N/A'} (${(percent !== undefined ? (percent * 100).toFixed(0) : 'N/A')}%)`}
                >
                  {appCountByType.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => `${value} apps`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-600">No data available to display application types.</p>
          )}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 mb-8">
        <div className="bg-white p-6 rounded-lg shadow-md w-full lg:w-1/2 card-hover-effect">
          <h2 className="text-2xl font-semibold text-gray-800 mb-4">Applications by Lifecycle Stage</h2>
          {applications.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={appCountByStage}
                margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} interval={0} />
                <YAxis allowDecimals={false} />
                <Tooltip formatter={(value: number) => `${value} apps`} />
                <Legend />
                <Bar dataKey="value" fill="#8884d8" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-600">No data available to display lifecycle stages.</p>
          )}
        </div>

        <div className="bg-white p-6 rounded-lg shadow-md w-full lg:w-1/2 card-hover-effect">
          <h2 className="text-2xl font-semibold text-gray-800 mb-4">Total Cost of Ownership by Type</h2>
          {applications.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={tcoByAppType}
                margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} interval={0} />
                {/* Fix: Changed 'formatter' to 'tickFormatter' for YAxis */}
                <YAxis tickFormatter={(value: number) => `$${value.toLocaleString()}`} />
                <Tooltip
                  formatter={(value: number, name: string, props: { payload: { count: number } }) => ([
                    `$${value.toLocaleString()} (${props.payload.count} apps)`, 'TCO'
                  ])}
                />
                <Legend />
                <Bar dataKey="value" fill="#82CA9D" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-600">No data available to display TCO.</p>
          )}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 mb-8">
        <div className="bg-white p-6 rounded-lg shadow-md w-full card-hover-effect">
          <h2 className="text-2xl font-semibold text-gray-800 mb-4">Total Cost of Ownership by Vendor</h2>
          {applications.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={tcoByVendor}
                margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} interval={0} />
                {/* Fix: Changed 'formatter' to 'tickFormatter' for YAxis */}
                <YAxis tickFormatter={(value: number) => `$${value.toLocaleString()}`} />
                <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                <Legend />
                <Bar dataKey="value" fill="#FF8042" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-600">No data available to display TCO by vendor.</p>
          )}
        </div>
      </div>

      {/* New Milestone Progress Widget */}
      <div className="flex flex-col lg:flex-row gap-6 mb-8">
        <div className="bg-white p-6 rounded-lg shadow-md w-full lg:w-1/2 card-hover-effect">
          <h2 className="text-2xl font-semibold text-gray-800 mb-4">Milestone Progress by Status</h2>
          {applications.length > 0 && milestoneProgressData.some(d => d.value > 0) ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={milestoneProgressData}
                margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} interval={0} />
                <YAxis allowDecimals={false} />
                <Tooltip formatter={(value: number) => `${value} milestones`} />
                <Legend />
                <Bar dataKey="value" fill="#9370DB" /> {/* Using MediumPurple for milestones */}
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-600">No milestone data available to display progress.</p>
          )}
        </div>

        {/* New: Recently Added Applications Widget */}
        <div className="bg-white p-6 rounded-lg shadow-md w-full lg:w-1/2 card-hover-effect">
          <h2 className="text-2xl font-semibold text-gray-800 mb-4">Recently Added Applications</h2>
          {recentlyAddedApplications.length > 0 ? (
            <ul className="divide-y divide-gray-200">
              {recentlyAddedApplications.map(app => (
                <li key={app.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="text-base font-semibold text-gray-900">{app.name}</p>
                    <p className="text-sm text-gray-600">{app.type}</p>
                  </div>
                  <p className="text-sm text-gray-500">
                    {app.dateAdded ? new Date(app.dateAdded).toLocaleDateString() : 'N/A'}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-gray-600">No applications have been added recently.</p>
          )}
        </div>
      </div>

      {/* New: Applications by Compliance Status */}
      <div className="flex flex-col lg:flex-row gap-6 mb-8">
        <div className="bg-white p-6 rounded-lg shadow-md w-full lg:w-1/2 card-hover-effect">
          <h2 className="text-2xl font-semibold text-gray-800 mb-4">Applications by Compliance Status</h2>
          {applications.length > 0 && appCountByComplianceStatus.some(d => d.value > 0) ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={appCountByComplianceStatus}
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                  // Fix: Adjust the type of the label callback parameters to match Recharts' internal `PieLabelRenderProps`,
                  // where `name` is an optional property. We handle the potential `undefined` value defensively.
                  label={({ name, percent }: { name?: string; percent?: number }) => `${name || 'N/A'} (${(percent !== undefined ? (percent * 100).toFixed(0) : 'N/A')}%)`}
                >
                  {appCountByComplianceStatus.map((entry, index) => (
                    <Cell key={`cell-compliance-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => `${value} apps`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-600">No compliance status data available to display.</p>
          )}
        </div>

        {/* New: Milestone Progress by Due Date Range */}
        <div className="bg-white p-6 rounded-lg shadow-md w-full lg:w-1/2 card-hover-effect">
          <h2 className="text-2xl font-semibold text-gray-800 mb-4">Milestone Progress by Due Date Range</h2>
          {applications.length > 0 && milestonesByDueDateRange.some(d => d.value > 0) ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={milestonesByDueDateRange}
                margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} interval={0} />
                <YAxis allowDecimals={false} />
                <Tooltip formatter={(value: number) => `${value} milestones`} />
                <Legend />
                <Bar dataKey="value" fill="#4CAF50" /> {/* Using a different color for this chart */}
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-600">No milestone data available by due date range.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
