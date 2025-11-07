

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Application, MilestoneStatus, ApplicationType, Milestone, LifecycleStage, Comment, Attachment, Task } from '../types'; // Import MilestoneStatus, ApplicationType, Task
import Modal from './Modal';
import ApplicationForm from './ApplicationForm'; // This import is not strictly needed here unless editing is done *inside* the modal directly.
import { APPLICATION_TYPES, LIFECYCLE_STAGES } from '../constants';
import { getCurrentUser } from '../services/authService'; // Import to get current user for comments/attachments

// Import jspdf and html2canvas for PDF export
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf'; // Reverted to default import

interface ApplicationTableProps {
  applications: Application[];
  onEdit: (app: Application) => void;
  onDelete: (id: string, name: string) => void; // Added name for audit log
  onUpdate: (app: Application, oldStage?: string, newStage?: string, approvalReason?: string) => Promise<void>; // Updated for stage-gate
  isLoading?: boolean;
  currentUserRole: 'admin' | 'user' | null;
  currentUser: string | null; // Added currentUser prop
  // New props for comments and attachments
  onAddComment: (applicationId: string, text: string) => Promise<Comment>;
  onGetCommentsForApplication: (applicationId: string) => Promise<Comment[]>;
  onAddAttachment: (applicationId: string, filename: string) => Promise<Attachment>;
  onDeleteAttachment: (attachmentId: string, applicationId: string, filename: string) => Promise<boolean>;
  onGetAttachmentsForApplication: (applicationId: string) => Promise<Attachment[]>;
  // New prop for tasks
  onGetTasksForApplication: (application: Application) => Promise<Task[]>;
}

const ApplicationTable: React.FC<ApplicationTableProps> = ({ 
  applications, 
  onEdit, 
  onDelete, 
  onUpdate, 
  isLoading, 
  currentUserRole, 
  currentUser,
  onAddComment,
  onGetCommentsForApplication,
  onAddAttachment,
  onDeleteAttachment,
  onGetAttachmentsForApplication,
  onGetTasksForApplication, // Destructure new task getter
}) => {
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState<Application | null>(null);
  const [searchTerm, setSearchTerm] = useState(''); // New state for search term
  const [sortColumn, setSortColumn] = useState<keyof Application | null>('name'); // State for current sort column, default to 'name'
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc'); // State for sort direction
  const [selectedType, setSelectedType] = useState<ApplicationType | 'All Types'>('All Types'); // New state for application type filter
  const [selectedStage, setSelectedStage] = useState<LifecycleStage | 'All Stages'>('All Stages'); // New state for lifecycle stage filter
  const [selectedComplianceStatus, setSelectedComplianceStatus] = useState<string | 'All Statuses'>('All Statuses'); // New state for compliance status filter
  const [selectedRenewalFilter, setSelectedRenewalFilter] = useState<'all' | 'expired' | 'expiringCritically' | 'expiringSoon' | 'future'>('all'); // New state for renewal filter
  const [selectedApplicationIds, setSelectedApplicationIds] = useState<string[]>([]); // State for bulk deletion
  const [isSelectAllChecked, setIsSelectAllChecked] = useState(false); // State for master checkbox

  // New state for edit confirmation modal
  const [isEditConfirmModalOpen, setIsEditConfirmModalOpen] = useState(false);
  const [appToEdit, setAppToEdit] = useState<Application | null>(null);

  // States for comments and attachments in detail modal
  const [currentComments, setCurrentComments] = useState<Comment[]>([]);
  const [newCommentText, setNewCommentText] = useState('');
  const [currentAttachments, setCurrentAttachments] = useState<Attachment[]>([]);
  const [newAttachmentFilename, setNewAttachmentFilename] = useState('');
  // New state for tasks in detail modal
  const [currentTasks, setCurrentTasks] = useState<Task[]>([]);


  const tableRef = useRef<HTMLTableElement>(null); // Ref for the table element to be exported

  const isAdmin = currentUserRole === 'admin';

  const handleSort = (column: keyof Application) => {
    if (sortColumn === column) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const uniqueComplianceStatuses = useMemo(() => {
    const statuses = new Set<string>();
    applications.forEach(app => {
      if (app.complianceStatus) {
        statuses.add(app.complianceStatus);
      }
    });
    return Array.from(statuses).sort();
  }, [applications]);

  const sortedAndFilteredApplications = useMemo(() => {
    let currentApplications = applications;

    // Apply filtering by search term
    if (searchTerm) {
      const lowercasedSearchTerm = searchTerm.toLowerCase();
      currentApplications = currentApplications.filter(app =>
        app.name.toLowerCase().includes(lowercasedSearchTerm) ||
        app.type.toLowerCase().includes(lowercasedSearchTerm) ||
        app.businessOwner.toLowerCase().includes(lowercasedSearchTerm) ||
        app.technicalOwner.toLowerCase().includes(lowercasedSearchTerm) ||
        (app.versionControlSystem?.toLowerCase().includes(lowercasedSearchTerm)) ||
        (app.repositoryUrl?.toLowerCase().includes(lowercasedSearchTerm)) ||
        (app.description?.toLowerCase().includes(lowercasedSearchTerm)) || // Add description to filter criteria
        (app.vendorContact?.toLowerCase().includes(lowercasedSearchTerm)) || // Add vendorContact to filter criteria
        (app.vendorName?.toLowerCase().includes(lowercasedSearchTerm)) || // Add vendorName to filter criteria
        (app.notes?.toLowerCase().includes(lowercasedSearchTerm)) || // Add notes to filter criteria
        (app.complianceStatus?.toLowerCase().includes(lowercasedSearchTerm)) || // Add complianceStatus to filter criteria
        (app.currentStage?.toLowerCase().includes(lowercasedSearchTerm))
      );
    }

    // Apply filtering by application type
    if (selectedType !== 'All Types') {
      currentApplications = currentApplications.filter(app => app.type === selectedType);
    }

    // Apply filtering by lifecycle stage
    if (selectedStage !== 'All Stages') {
      currentApplications = currentApplications.filter(app => app.currentStage === selectedStage);
    }

    // Apply filtering by compliance status
    if (selectedComplianceStatus !== 'All Statuses') {
      currentApplications = currentApplications.filter(app => app.complianceStatus === selectedComplianceStatus);
    }

    // Apply filtering by renewal status
    if (selectedRenewalFilter !== 'all') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const thirtyDaysLater = new Date(today);
      thirtyDaysLater.setDate(today.getDate() + 30);

      const ninetyDaysLater = new Date(today);
      ninetyDaysLater.setDate(today.getDate() + 90);

      currentApplications = currentApplications.filter(app => {
        if (!app.renewalDate) return false;
        const renewal = new Date(app.renewalDate);
        renewal.setHours(0, 0, 0, 0);

        if (selectedRenewalFilter === 'expired') {
          return renewal < today;
        } else if (selectedRenewalFilter === 'expiringCritically') {
          return renewal >= today && renewal <= thirtyDaysLater;
        } else if (selectedRenewalFilter === 'expiringSoon') {
          return renewal > thirtyDaysLater && renewal <= ninetyDaysLater;
        } else if (selectedRenewalFilter === 'future') {
          return renewal > ninetyDaysLater;
        }
        return false;
      });
    }

    // Apply sorting
    if (sortColumn) {
      currentApplications.sort((a, b) => {
        let valA: any = a[sortColumn];
        let valB: any = b[sortColumn];

        // Special handling for date columns
        if (sortColumn === 'renewalDate' || sortColumn === 'purchaseDate' || sortColumn === 'dateAdded') {
          valA = valA ? new Date(valA).getTime() : 0;
          valB = valB ? new Date(valB).getTime() : 0;

          if (valA === 0 && valB === 0) return 0; // Treat both missing as equal
          if (valA === 0) return sortDirection === 'asc' ? 1 : -1; // Null/undefined dates at the end
          if (valB === 0) return sortDirection === 'asc' ? -1 : 1;
        }
        // General comparison for numbers and strings
        else if (typeof valA === 'string' && typeof valB === 'string') {
          valA = valA.toLowerCase();
          valB = valB.toLowerCase();
        }

        if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
        if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return currentApplications;
  }, [applications, searchTerm, sortColumn, sortDirection, selectedType, selectedStage, selectedComplianceStatus, selectedRenewalFilter]);

  // Effect to update master checkbox state
  useEffect(() => {
    if (sortedAndFilteredApplications.length > 0 && selectedApplicationIds.length === sortedAndFilteredApplications.length) {
      setIsSelectAllChecked(true);
    } else {
      setIsSelectAllChecked(false);
    }
  }, [selectedApplicationIds, sortedAndFilteredApplications.length]);


  const openDetailModal = async (app: Application) => {
    // Create a deep copy to avoid modifying the original application object in state
    let appToDisplay: Application = JSON.parse(JSON.stringify(app));

    if (!appToDisplay.lifecycleMilestones || appToDisplay.lifecycleMilestones.length === 0) {
      const today = new Date().toISOString().split('T')[0]; // Format as YYYY-MM-DD
      appToDisplay.lifecycleMilestones = [{
        id: crypto.randomUUID(),
        name: 'Initial Proposal',
        dueDate: today,
        status: MilestoneStatus.PLANNED,
        dependsOn: [], // Initialize dependsOn for new placeholder milestone
      }];
    }
    setSelectedApplication(appToDisplay);
    setIsDetailModalOpen(true);
    // Fetch comments and attachments when modal opens
    if (app.id) {
      const fetchedComments = await onGetCommentsForApplication(app.id);
      setCurrentComments(fetchedComments);
      const fetchedAttachments = await onGetAttachmentsForApplication(app.id);
      setCurrentAttachments(fetchedAttachments);
      // Fetch tasks when modal opens
      const fetchedTasks = await onGetTasksForApplication(appToDisplay);
      setCurrentTasks(fetchedTasks);
    }
  };

  const closeDetailModal = () => {
    setSelectedApplication(null);
    setCurrentComments([]);
    setNewCommentText('');
    setCurrentAttachments([]);
    setNewAttachmentFilename('');
    setCurrentTasks([]); // Clear tasks on modal close
    setIsDetailModalOpen(false);
  };

  const handleEditClick = (app: Application) => {
    const isOwner = currentUser === app.businessOwner || currentUser === app.technicalOwner;
    if (!isAdmin && !isOwner) {
      alert("You do not have permission to edit this application.");
      return;
    }
    setAppToEdit(app);
    setIsEditConfirmModalOpen(true);
  };

  const confirmEdit = () => {
    if (appToEdit) {
      onEdit(appToEdit);
    }
    setIsEditConfirmModalOpen(false);
    setAppToEdit(null);
  };

  const cancelEditConfirm = () => {
    setIsEditConfirmModalOpen(false);
    setAppToEdit(null);
  };

  const handleEditFromDetails = (app: Application) => {
    const isOwner = currentUser === app.businessOwner || currentUser === app.technicalOwner;
    if (!isAdmin && !isOwner) {
      alert("You do not have permission to edit this application.");
      return;
    }
    closeDetailModal();
    handleEditClick(app); // Re-use the handler to open confirmation
  };

  const handleDeleteFromDetails = (id: string, name: string) => {
    if (!isAdmin) {
      alert("You do not have permission to delete applications.");
      return;
    }
    if (window.confirm(`Are you sure you want to delete the application "${name}"? This action cannot be undone.`)) {
      closeDetailModal();
      onDelete(id, name);
    }
  };

  const handleDeleteFromTable = (id: string, name: string) => {
    if (!isAdmin) {
      alert("You do not have permission to delete applications.");
      return;
    }
    if (window.confirm(`Are you sure you want to delete the application "${name}"? This action cannot be undone.`)) {
      onDelete(id, name);
    }
  };

  const handleCheckboxChange = (id: string) => {
    setSelectedApplicationIds(prev =>
      prev.includes(id) ? prev.filter(appId => appId !== id) : [...prev, id]
    );
  };

  const handleSelectAllChange = () => {
    if (isSelectAllChecked) {
      setSelectedApplicationIds([]);
    } else {
      setSelectedApplicationIds(sortedAndFilteredApplications.map(app => app.id));
    }
    setIsSelectAllChecked(prev => !prev);
  };

  const handleBulkDelete = () => {
    if (!isAdmin) {
      alert("You do not have permission to delete applications."); // Added alert for user role
      return;
    }
    if (selectedApplicationIds.length === 0) return;

    if (window.confirm(`Are you sure you want to delete ${selectedApplicationIds.length} selected applications? This action cannot be undone.`)) {
      selectedApplicationIds.forEach(id => {
        const appToDelete = applications.find(app => app.id === id);
        if (appToDelete) {
          onDelete(id, appToDelete.name);
        }
      });
      setSelectedApplicationIds([]); // Clear selections after initiating deletion
    }
  };

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
    } catch (e) {
      console.error("Invalid date string:", dateString, e);
      return 'Invalid Date';
    }
  };

  const formatCurrency = (amount: number | undefined) => {
    if (amount === undefined || amount === null) return 'N/A';
    return amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  };

  const getMilestoneNameById = (milestoneId: string, milestones: Milestone[]): string => {
    const milestone = milestones.find(m => m.id === milestoneId);
    return milestone ? milestone.name : `Unknown Milestone (${milestoneId.substring(0, 4)})`;
  };

  // --- Comment Handlers ---
  const handleAddCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApplication?.id || !newCommentText.trim()) return;
    try {
      await onAddComment(selectedApplication.id, newCommentText);
      setNewCommentText('');
      const updatedComments = await onGetCommentsForApplication(selectedApplication.id);
      setCurrentComments(updatedComments);
    } catch (error) {
      console.error('Error adding comment:', error);
      alert('Failed to add comment. Please try again.');
    }
  };

  // --- Attachment Handlers ---
  const handleAddAttachmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApplication?.id || !newAttachmentFilename.trim()) return;
    try {
      await onAddAttachment(selectedApplication.id, newAttachmentFilename);
      setNewAttachmentFilename('');
      const updatedAttachments = await onGetAttachmentsForApplication(selectedApplication.id);
      setCurrentAttachments(updatedAttachments);
    } catch (error) {
      console.error('Error adding attachment:', error);
      alert('Failed to add attachment. Please try again.');
    }
  };

  const handleDeleteAttachmentClick = async (attachmentId: string, filename: string) => {
    if (!selectedApplication?.id) return;
    if (window.confirm(`Are you sure you want to delete the attachment "${filename}"?`)) {
      try {
        const success = await onDeleteAttachment(attachmentId, selectedApplication.id, filename);
        if (success) {
          const updatedAttachments = await onGetAttachmentsForApplication(selectedApplication.id);
          setCurrentAttachments(updatedAttachments);
        }
      } catch (error) {
        console.error('Error deleting attachment:', error);
        alert('Failed to delete attachment. Please try again.');
      }
    }
  };


  const escapeCsvField = (field: string | number | null | undefined): string => {
    if (field === null || field === undefined) return '';
    const s = String(field);
    if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const handleExportCsv = () => {
    if (sortedAndFilteredApplications.length === 0) {
      alert('No applications to export.');
      return;
    }

    const headers = [
      'ID', 'Name', 'Type', 'Description', 'Function', 'Business Owner', 'Technical Owner',
      'Manager', 'Developer', 'Support Engineer', 'Vendor Name', 'Vendor Contact', 'Contract Details',
      'Purchase Date', 'License Duration (Months)', 'Renewal Date', 'Cost', 'Development Hours',
      'Maintenance Efforts (Hours/Month)', 'Current Stage', 'Compliance Status', 'Open Source Repo Link',
      'Open Source License Info', 'Integrated Systems', 'Lifecycle Milestones', 'Version Control System',
      'Repository URL', 'Notes', 'Date Added'
    ];

    const csvRows = [
      headers.map(escapeCsvField).join(',')
    ];

    sortedAndFilteredApplications.forEach(app => {
      const row: (string | number | null | undefined)[] = [
        app.id,
        app.name,
        app.type,
        app.description,
        app.function,
        app.businessOwner,
        app.technicalOwner,
        app.manager,
        app.developer,
        app.supportEngineer,
        app.vendorName,
        app.vendorContact,
        app.contractDetails,
        formatDate(app.purchaseDate), // Format date for CSV
        app.licenseDurationMonths,
        formatDate(app.renewalDate), // Format date for CSV
        app.cost,
        app.developmentHours,
        app.maintenanceEfforts,
        app.currentStage,
        app.complianceStatus,
        app.openSourceRepoLink,
        app.openSourceLicenseInfo,
        app.integratedSystems?.join('; ') || '', // Use semicolon for internal separation
        app.lifecycleMilestones?.map(m => `${m.name} (${m.status})`).join('; ') || '', // Summarize milestones
        app.versionControlSystem,
        app.repositoryUrl,
        app.notes,
        formatDate(app.dateAdded) // Format date for CSV
      ];
      csvRows.push(row.map(escapeCsvField).join(','));
    });

    const csvString = csvRows.join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    const today = new Date().toISOString().split('T')[0];
    link.download = `applications_export_${today}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPdf = () => {
    if (tableRef.current) {
      html2canvas(tableRef.current, { scale: 2 }).then(canvas => {
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('landscape'); // Use landscape for wider tables
        const imgWidth = 297; // A4 width in mm (landscape)
        const pageHeight = 210; // A4 height in mm (landscape)
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        let heightLeft = imgHeight;
        let position = 0;

        pdf.text('DAYCO Enterprise App Catalog - Applications Report', 14, 15); // Title for the PDF
        pdf.setFontSize(10);
        pdf.text(`Generated on: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, 14, 22);

        // Calculate start position to avoid overlapping with title
        position = 30; 

        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight - position; // Adjust height left based on starting position

        while (heightLeft >= 0) {
          position = heightLeft - imgHeight;
          pdf.addPage();
          pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
          heightLeft -= pageHeight;
        }

        const today = new Date().toISOString().split('T')[0];
        pdf.save(`applications_report_${today}.pdf`);
      }).catch(error => { // Added error handling for html2canvas
        console.error("Error generating PDF with html2canvas:", error);
        alert("Failed to generate PDF. Please try again or check console for details.");
      });
    } else {
      alert("Table element not found for PDF export.");
    }
  };


  return (
    <div className="container mx-auto p-4 md:p-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Applications Inventory</h1>
      <div className="flex flex-col md:flex-row flex-wrap gap-4 mb-4 items-center">
        <input
          type="text"
          placeholder="Search by name, owners, description, vendor, notes..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full md:flex-1 px-4 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          aria-label="Search applications by name, type, business owner, technical owner, description, vendor, contact, or notes"
        />
        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value as ApplicationType | 'All Types')}
          className="w-full md:w-auto px-4 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white"
          aria-label="Filter by application type"
        >
          <option value="All Types">All Types</option>
          {APPLICATION_TYPES.map(type => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>
        <select
          value={selectedStage}
          onChange={(e) => setSelectedStage(e.target.value as LifecycleStage | 'All Stages')}
          className="w-full md:w-auto px-4 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white"
          aria-label="Filter by lifecycle stage"
        >
          <option value="All Stages">All Stages</option>
          {LIFECYCLE_STAGES.map(stage => (
            <option key={stage} value={stage}>{stage}</option>
          ))}
        </select>
        <select
          value={selectedComplianceStatus}
          onChange={(e) => setSelectedComplianceStatus(e.target.value as string | 'All Statuses')}
          className="w-full md:w-auto px-4 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white"
          aria-label="Filter by compliance status"
        >
          <option value="All Statuses">All Statuses</option>
          {uniqueComplianceStatuses.map(status => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>
        <select
          value={selectedRenewalFilter}
          onChange={(e) => setSelectedRenewalFilter(e.target.value as 'all' | 'expired' | 'expiringCritically' | 'expiringSoon' | 'future')}
          className="w-full md:w-auto px-4 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 bg-white"
          aria-label="Filter by renewal status"
        >
          <option value="all">All Renewal Dates</option>
          <option value="expired">Expired</option>
          <option value="expiringCritically">Expiring Critically (≤30 Days)</option>
          <option value="expiringSoon">Expiring Soon (31-90 Days)</option>
          <option value="future">Future Renewals (&gt;90 Days)</option>
        </select>

        <button
          onClick={handleBulkDelete}
          disabled={selectedApplicationIds.length === 0 || isLoading || !isAdmin}
          className={`px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 ${
            selectedApplicationIds.length === 0 || isLoading || !isAdmin ? 'bg-red-400 cursor-not-allowed' : 'bg-red-600 hover:bg-red-700'
          }`}
          title={!isAdmin ? "Only administrators can delete applications" : (selectedApplicationIds.length === 0 ? "Select applications to delete" : `Delete Selected (${selectedApplicationIds.length})`)}
        >
          Delete Selected ({selectedApplicationIds.length})
        </button>
        <button
          onClick={handleExportCsv}
          disabled={sortedAndFilteredApplications.length === 0 || isLoading}
          className={`px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 ${
            sortedAndFilteredApplications.length === 0 || isLoading ? 'bg-gray-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'
          }`}
          title="Export current table data to CSV"
        >
          Export to CSV
        </button>
        <button
          onClick={handleExportPdf}
          disabled={sortedAndFilteredApplications.length === 0 || isLoading}
          className={`px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 ${
            sortedAndFilteredApplications.length === 0 || isLoading ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
          }`}
          title="Export current table data to PDF"
        >
          Export to PDF
        </button>
      </div>
      <div className="bg-white p-6 rounded-lg shadow-md overflow-x-auto">
        {sortedAndFilteredApplications.length === 0 && !searchTerm && selectedType === 'All Types' && selectedStage === 'All Stages' && selectedComplianceStatus === 'All Statuses' && selectedRenewalFilter === 'all' ? (
          <p className="text-gray-600 text-center py-8">No applications registered yet. Add one to get started!</p>
        ) : sortedAndFilteredApplications.length === 0 && (searchTerm || selectedType !== 'All Types' || selectedStage !== 'All Stages' || selectedComplianceStatus !== 'All Statuses' || selectedRenewalFilter !== 'all') ? (
          <p className="text-gray-600 text-center py-8">No applications found matching your criteria.</p>
        ) : (
          <table ref={tableRef} className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="px-2 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <input
                    type="checkbox"
                    checked={isSelectAllChecked}
                    onChange={handleSelectAllChange}
                    disabled={sortedAndFilteredApplications.length === 0 || isLoading || !isAdmin}
                    className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    aria-label="Select all applications"
                  />
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort('name')}
                  aria-sort={sortColumn === 'name' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <div className="flex items-center">
                    Name
                    {sortColumn === 'name' && (
                      <span className="ml-1 text-gray-700">
                        {sortDirection === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort('type')}
                  aria-sort={sortColumn === 'type' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <div className="flex items-center">
                    Type
                    {sortColumn === 'type' && (
                      <span className="ml-1 text-gray-700">
                        {sortDirection === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort('businessOwner')}
                  aria-sort={sortColumn === 'businessOwner' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <div className="flex items-center">
                    Business Owner
                    {sortColumn === 'businessOwner' && (
                      <span className="ml-1 text-gray-700">
                        {sortDirection === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort('technicalOwner')}
                  aria-sort={sortColumn === 'technicalOwner' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <div className="flex items-center">
                    Technical Owner
                    {sortColumn === 'technicalOwner' && (
                      <span className="ml-1 text-gray-700">
                        {sortDirection === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </div>
                </th>
                <th 
                  scope="col" 
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort('currentStage')}
                  aria-sort={sortColumn === 'currentStage' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <div className="flex items-center">
                    Stage
                    {sortColumn === 'currentStage' && (
                      <span className="ml-1 text-gray-700">
                        {sortDirection === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort('renewalDate')}
                  aria-sort={sortColumn === 'renewalDate' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <div className="flex items-center">
                    Renewal Date
                    {sortColumn === 'renewalDate' && (
                      <span className="ml-1 text-gray-700">
                        {sortDirection === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort('purchaseDate')}
                  aria-sort={sortColumn === 'purchaseDate' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <div className="flex items-center">
                    Purchase Date
                    {sortColumn === 'purchaseDate' && (
                      <span className="ml-1 text-gray-700">
                        {sortDirection === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort('cost')}
                  aria-sort={sortColumn === 'cost' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <div className="flex items-center">
                    Purchase Cost
                    {sortColumn === 'cost' && (
                      <span className="ml-1 text-gray-700">
                        {sortDirection === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort('versionControlSystem')}
                  aria-sort={sortColumn === 'versionControlSystem' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <div className="flex items-center">
                    Version Control
                    {sortColumn === 'versionControlSystem' && (
                      <span className="ml-1 text-gray-700">
                        {sortDirection === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </div>
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Repository URL</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Integration Status</th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort('vendorContact')}
                  aria-sort={sortColumn === 'vendorContact' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <div className="flex items-center">
                    Vendor Contact
                    {sortColumn === 'vendorContact' && (
                      <span className="ml-1 text-gray-700">
                        {sortDirection === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort('vendorName')}
                  aria-sort={sortColumn === 'vendorName' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <div className="flex items-center">
                    Vendor Name
                    {sortColumn === 'vendorName' && (
                      <span className="ml-1 text-gray-700">
                        {sortDirection === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort('complianceStatus')}
                  aria-sort={sortColumn === 'complianceStatus' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <div className="flex items-center">
                    Compliance Status
                    {sortColumn === 'complianceStatus' && (
                      <span className="ml-1 text-gray-700">
                        {sortDirection === 'asc' ? '▲' : '▼'}
                      </span>
                    )}
                  </div>
                </th>
                <th scope="col" className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Notes</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {sortedAndFilteredApplications.map(app => (
                <tr key={app.id}>
                  <td className="px-2 py-4 whitespace-nowrap text-sm text-gray-500">
                    <input
                      type="checkbox"
                      checked={selectedApplicationIds.includes(app.id)}
                      onChange={() => handleCheckboxChange(app.id)}
                      disabled={isLoading || !isAdmin}
                      className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                      aria-label={`Select application ${app.name}`}
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 cursor-pointer hover:text-blue-600 hover:underline" onClick={() => openDetailModal(app)}>{app.name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{app.type}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{app.businessOwner}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{app.technicalOwner}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{app.currentStage}</td>
                  <td
                    className="px-6 py-4 whitespace-nowrap text-sm text-gray-500"
                    title={app.renewalDate || 'N/A'} // Add title for full ISO date on hover
                  >
                    {formatDate(app.renewalDate)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {formatDate(app.purchaseDate)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {formatCurrency(app.cost)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {app.versionControlSystem || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {app.repositoryUrl ? (
                      <a
                        href={app.repositoryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                        title={app.repositoryUrl} // Add title attribute for tooltip
                      >
                        Link
                      </a>
                    ) : (
                      'N/A'
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    {(app.integratedSystems && app.integratedSystems.length > 0) ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        Integrated
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                        Not Integrated
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {app.vendorContact || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {app.vendorName || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {app.complianceStatus || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-center">
                    {app.notes ? (
                      <span
                        className="text-gray-500 hover:text-gray-700 cursor-help text-lg"
                        title={app.notes}
                        aria-label={`Notes for ${app.name}`}
                      >
                        ℹ️
                      </span>
                    ) : (
                      'N/A'
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => openDetailModal(app)}
                        className="text-blue-600 hover:text-blue-900"
                        title="View Details"
                      >
                        View
                      </button>
                      <button
                        onClick={() => handleEditClick(app)}
                        className={`text-indigo-600 hover:text-indigo-900 ${(!isAdmin && !(currentUser === app.businessOwner || currentUser === app.technicalOwner)) || isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                        title={(!isAdmin && !(currentUser === app.businessOwner || currentUser === app.technicalOwner)) ? "You do not have permission to edit this application" : "Edit Application"}
                        disabled={(!isAdmin && !(currentUser === app.businessOwner || currentUser === app.technicalOwner)) || isLoading}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteFromTable(app.id, app.name)}
                        className={`text-red-600 hover:text-red-900 ${!isAdmin || isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                        title={!isAdmin ? "Only administrators can delete applications" : "Delete Application"}
                        disabled={!isAdmin || isLoading}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal isOpen={isDetailModalOpen} onClose={closeDetailModal} title={selectedApplication?.name || 'Application Details'}>
        {selectedApplication && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-gray-700">
            <div>
              <p><span className="font-semibold">Name:</span> {selectedApplication.name}</p>
              <p><span className="font-semibold">Type:</span> {selectedApplication.type}</p>
              <p><span className="font-semibold">Function:</span> {selectedApplication.function}</p>
              <p><span className="font-semibold">Description:</span> {selectedApplication.description || 'N/A'}</p>
              <p><span className="font-semibold">Business Owner:</span> {selectedApplication.businessOwner}</p>
              <p><span className="font-semibold">Technical Owner:</span> {selectedApplication.technicalOwner}</p>
              <p><span className="font-semibold">Lifecycle Stage:</span> {selectedApplication.currentStage}</p>
              <p><span className="font-semibold">Manager:</span> {selectedApplication.manager || 'N/A'}</p>
              <p><span className="font-semibold">Developer:</span> {selectedApplication.developer || 'N/A'}</p>
              <p><span className="font-semibold">Support Engineer:</span> {selectedApplication.supportEngineer || 'N/A'}</p>
              <p><span className="font-semibold">Version Control:</span> {selectedApplication.versionControlSystem || 'N/A'}</p>
              <p><span className="font-semibold">Repository URL:</span> {selectedApplication.repositoryUrl ? <a href={selectedApplication.repositoryUrl} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">{selectedApplication.repositoryUrl}</a> : 'N/A'}</p>
              <p><span className="font-semibold">Date Added:</span> {formatDate(selectedApplication.dateAdded)}</p>
              <p><span className="font-semibold">Notes:</span> {selectedApplication.notes || 'N/A'}</p>
            </div>
            <div>
              <p><span className="font-semibold">Vendor Name:</span> {selectedApplication.vendorName || 'N/A'}</p>
              <p><span className="font-semibold">Vendor Contact:</span> {selectedApplication.vendorContact || 'N/A'}</p>
              <p><span className="font-semibold">Contract Details:</span> {selectedApplication.contractDetails || 'N/A'}</p>
              <p><span className="font-semibold">Purchase Date:</span> {formatDate(selectedApplication.purchaseDate)}</p>
              <p><span className="font-semibold">License Duration:</span> {selectedApplication.licenseDurationMonths ? `${selectedApplication.licenseDurationMonths} months` : 'N/A'}</p>
              <p><span className="font-semibold">Renewal Date:</span> {formatDate(selectedApplication.renewalDate)}</p>
              <p><span className="font-semibold">Purchase Cost:</span> {selectedApplication.cost ? `$${selectedApplication.cost.toLocaleString()}` : 'N/A'}</p>
              <p><span className="font-semibold">Development Hours:</span> {selectedApplication.developmentHours || 'N/A'}</p>
              <p><span className="font-semibold">Maintenance Efforts:</span> {selectedApplication.maintenanceEfforts ? `${selectedApplication.maintenanceEfforts} hours/month` : 'N/A'}</p>
              <p><span className="font-semibold">Integrated Systems:</span> {(selectedApplication.integratedSystems && selectedApplication.integratedSystems.length > 0) ? selectedApplication.integratedSystems.join(', ') : 'None'}</p>
              {selectedApplication.type === 'Open Source' && (
                <>
                  <p><span className="font-semibold">Repo Link:</span> {selectedApplication.openSourceRepoLink ? <a href={selectedApplication.openSourceRepoLink} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">{selectedApplication.openSourceRepoLink}</a> : 'N/A'}</p>
                  <p><span className="font-semibold">License Info (AI):</span> <pre className="whitespace-pre-wrap text-sm bg-gray-100 p-2 rounded">{selectedApplication.openSourceLicenseInfo || 'N/A'}</pre></p>
                  <p><span className="font-semibold">Compliance Status:</span> {selectedApplication.complianceStatus || 'N/A'}</p>
                </>
              )}
            </div>
            {selectedApplication.lifecycleMilestones && selectedApplication.lifecycleMilestones.length > 0 && (
                <div className="md:col-span-2 mt-4">
                  <h4 className="font-semibold text-lg border-b pb-2 mb-2 text-gray-800">Lifecycle Milestones:</h4>
                  <ul className="list-disc pl-5">
                    {selectedApplication.lifecycleMilestones.map((milestone, index) => (
                      <li key={milestone.id} className="mb-1">
                        <span className="font-medium">{milestone.name}</span>: Due{' '}
                        {milestone.dueDate ? new Date(milestone.dueDate).toLocaleDateString() : 'N/A'} (Status: {milestone.status})
                        {milestone.dependsOn && milestone.dependsOn.length > 0 && (
                          <span className="text-sm text-gray-500 ml-2">
                            (Depends on: {milestone.dependsOn.map(depId => getMilestoneNameById(depId, selectedApplication.lifecycleMilestones || [])).join(', ')})
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* New: Associated Tasks (Simulated) */}
              <div className="md:col-span-2 mt-4">
                <h4 className="font-semibold text-lg border-b pb-2 mb-2 text-gray-800">Associated Tasks (Simulated):</h4>
                {currentTasks.length > 0 ? (
                  <ul className="space-y-3">
                    {currentTasks.map(task => (
                      <li key={task.id} className={`p-3 rounded-md border text-sm ${
                          task.status === 'Blocked' ? 'bg-red-50 border-red-200 text-red-800' :
                          task.status === 'In Progress' ? 'bg-yellow-50 border-yellow-200 text-yellow-800' :
                          task.status === 'Completed' ? 'bg-green-50 border-green-200 text-green-800' :
                          'bg-blue-50 border-blue-200 text-blue-800'
                      }`}>
                        <p className="font-medium flex justify-between items-center">
                          <span>{task.description}</span>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                              task.status === 'Blocked' ? 'bg-red-200 text-red-900' :
                              task.status === 'In Progress' ? 'bg-yellow-200 text-yellow-900' :
                              task.status === 'Completed' ? 'bg-green-200 text-green-900' :
                              'bg-blue-200 text-blue-900'
                          }`}>{task.status}</span>
                        </p>
                        <p className="text-xs text-gray-600 mt-1">
                          Triggered By: {task.triggeredBy}
                          {task.dueDate && <span> | Due: {formatDate(task.dueDate)}</span>}
                          {task.assignedTo && <span> | Assigned: {task.assignedTo}</span>}
                        </p>
                        <p className="text-xs mt-1">
                            <a href={task.simulatedJiraLink} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                                View in Jira (Simulated)
                            </a>
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="bg-blue-50 p-3 rounded-md text-sm text-blue-800 border border-blue-200">
                    <p className="mb-1">No immediate tasks automatically generated for this application.</p>
                    <p className="text-gray-600 text-xs italic">
                      (Tasks would be created for renewals, stage changes, compliance, or manually.)
                    </p>
                  </div>
                )}
              </div>

              {/* New: Comments Section */}
              <div className="md:col-span-2 mt-4">
                <h4 className="font-semibold text-lg border-b pb-2 mb-2 text-gray-800">Comments:</h4>
                <div className="space-y-3 mb-4 max-h-60 overflow-y-auto pr-2">
                  {currentComments.length > 0 ? (
                    currentComments.map(comment => (
                      <div key={comment.id} className="bg-gray-50 p-3 rounded-md border border-gray-200">
                        <p className="text-sm text-gray-800">{comment.text}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          Posted by <span className="font-medium">{comment.author}</span> on {formatDate(comment.timestamp)}
                          {' at '}
                          {new Date(comment.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-600 text-sm italic">No comments yet. Be the first to add one!</p>
                  )}
                </div>
                <form onSubmit={handleAddCommentSubmit} className="flex flex-col gap-2">
                  <textarea
                    value={newCommentText}
                    onChange={(e) => setNewCommentText(e.target.value)}
                    placeholder="Add a new comment..."
                    rows={3}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                    disabled={!currentUser}
                  ></textarea>
                  <button
                    type="submit"
                    className={`px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 self-end ${
                      !currentUser || !newCommentText.trim() ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                    disabled={!currentUser || !newCommentText.trim()}
                  >
                    Add Comment
                  </button>
                </form>
              </div>

              {/* New: Attachments Section */}
              <div className="md:col-span-2 mt-4">
                <h4 className="font-semibold text-lg border-b pb-2 mb-2 text-gray-800">Attachments:</h4>
                <div className="space-y-3 mb-4 max-h-40 overflow-y-auto pr-2">
                  {currentAttachments.length > 0 ? (
                    currentAttachments.map(attachment => (
                      <div key={attachment.id} className="bg-gray-50 p-3 rounded-md border border-gray-200 flex items-center justify-between gap-2">
                        <a href={attachment.simulatedUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex-grow">
                          <span className="font-medium">{attachment.filename}</span>
                          <span className="text-xs text-gray-500 ml-2">({(attachment.size / 1024 / 1024).toFixed(2)} MB, {attachment.fileType})</span>
                        </a>
                        <button
                          onClick={() => handleDeleteAttachmentClick(attachment.id, attachment.filename)}
                          className={`text-red-600 hover:text-red-900 ml-auto ${!currentUser ? 'opacity-50 cursor-not-allowed' : ''}`}
                          title={!currentUser ? "Login to delete attachments" : "Delete attachment"}
                          disabled={!currentUser}
                        >
                          Delete
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-600 text-sm italic">No attachments yet.</p>
                  )}
                </div>
                <form onSubmit={handleAddAttachmentSubmit} className="flex flex-col md:flex-row gap-2">
                  <input
                    type="text"
                    value={newAttachmentFilename}
                    onChange={(e) => setNewAttachmentFilename(e.target.value)}
                    placeholder="e.g., contract.pdf, design_spec.docx"
                    className="flex-grow p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                    disabled={!currentUser}
                  />
                  <button
                    type="submit"
                    className={`px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 ${
                      !currentUser || !newAttachmentFilename.trim() ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                    disabled={!currentUser || !newAttachmentFilename.trim()}
                  >
                    Add Attachment
                  </button>
                </form>
              </div>

          </div>
        )}
        <div className="flex justify-end space-x-4 mt-6">
          <button
            onClick={closeDetailModal}
            className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors duration-200 font-semibold"
          >
            Close
          </button>
          <button
            onClick={() => selectedApplication && handleEditFromDetails(selectedApplication)}
            className={`px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors duration-200 font-semibold ${(!isAdmin && !(currentUser === selectedApplication?.businessOwner || currentUser === selectedApplication?.technicalOwner)) || isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
            title={(!isAdmin && !(currentUser === selectedApplication?.businessOwner || currentUser === selectedApplication?.technicalOwner)) ? "You do not have permission to edit this application" : "Edit Application"}
            disabled={(!isAdmin && !(currentUser === selectedApplication?.businessOwner || currentUser === selectedApplication?.technicalOwner)) || isLoading}
          >
            Edit
          </button>
          <button
            onClick={() => selectedApplication && handleDeleteFromDetails(selectedApplication.id, selectedApplication.name)}
            className={`px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors duration-200 font-semibold ${!isAdmin || isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
            title={!isAdmin ? "Only administrators can delete applications" : "Delete Application"}
            disabled={!isAdmin || isLoading}
          >
            Delete
          </button>
        </div>
      </Modal>

      {/* Edit Confirmation Modal */}
      <Modal isOpen={isEditConfirmModalOpen} onClose={cancelEditConfirm} title="Confirm Edit">
        <div className="p-4 text-gray-700">
          <p className="mb-4">Are you sure you want to edit the application "<span className="font-semibold">{appToEdit?.name}</span>"?</p>
          <p className="mb-4">You will be redirected to the edit form.</p>
          <div className="flex justify-end space-x-4">
            <button
              onClick={cancelEditConfirm}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors duration-200 font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={confirmEdit}
              className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors duration-200 font-semibold"
            >
              Confirm
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ApplicationTable;