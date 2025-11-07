import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Application, ApplicationType, LifecycleStage, Milestone, MilestoneStatus } from '../types';
import { APPLICATION_TYPES, LIFECYCLE_STAGES, INTEGRATION_SYSTEMS, MILESTONE_STATUSES } from '../constants';
import { analyzeOpenSourceProject, suggestApplicationDescription, assessCotsRisk, suggestLifecycleMilestones, suggestIntegratedSystems } from '../services/geminiService';
import ApprovalModal from './ApprovalModal'; // Import new ApprovalModal

interface ApplicationFormProps {
  application?: Application;
  onSubmit: (app: Application | Omit<Application, 'id'>, oldStage?: string, newStage?: string, approvalReason?: string) => void;
  onCancel: () => void;
  isLoading?: boolean;
  currentUserRole: 'admin' | 'user' | null;
  currentUser: string | null; // Added currentUser prop
}

const ApplicationForm: React.FC<ApplicationFormProps> = ({ application, onSubmit, onCancel, isLoading, currentUserRole, currentUser }) => {
  const [formData, setFormData] = useState<Application | Omit<Application, 'id'>>(() => (
    application || {
      name: '',
      type: ApplicationType.WEB,
      description: '',
      function: '',
      businessOwner: '',
      technicalOwner: '',
      currentStage: LifecycleStage.PROPOSAL,
      integratedSystems: [],
      lifecycleMilestones: [], // Initialize new field
      cost: 0,
      developmentHours: 0,
      maintenanceEfforts: 0,
      versionControlSystem: '', // Initialize new field
      repositoryUrl: '', // Initialize new field
    }
  ));
  const [isAnalyzingOS, setIsAnalyzingOS] = useState(false);
  const [osAnalysisError, setOsAnalysisError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({}); // New state for validation errors
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false); // State for approval modal
  const [pendingStageChange, setPendingStageChange] = useState<{ oldStage: LifecycleStage; newStage: LifecycleStage; } | null>(null);

  // New AI specific loading states and errors
  const [isSuggestingDescription, setIsSuggestingDescription] = useState(false);
  const [descriptionSuggestionError, setDescriptionSuggestionError] = useState<string | null>(null);
  const [isAssessingCots, setIsAssessingCots] = useState(false);
  const [cotsAssessmentError, setCotsAssessmentError] = useState<string | null>(null);
  const [isSuggestingMilestones, setIsSuggestingMilestones] = useState(false);
  const [milestoneSuggestionError, setMilestoneSuggestionError] = useState<string | null>(null);
  const [isSuggestingIntegrations, setIsSuggestingIntegrations] = useState(false);
  const [integrationSuggestionError, setIntegrationSuggestionError] = useState<string | null>(null);


  const isAdmin = currentUserRole === 'admin';
  const isOwner = application ? (currentUser === application.businessOwner || currentUser === application.technicalOwner) : false;
  const canEdit = isAdmin || (isOwner && !!application); // Can edit if admin, or if user is owner and app exists (not adding new)

  const initialApplicationRef = useRef<Application | undefined>(undefined); // Ref to store the initial application object

  useEffect(() => {
    if (application) {
      setFormData(application);
      initialApplicationRef.current = application; // Store initial application state
    } else {
      setFormData({
        name: '',
        type: ApplicationType.WEB,
        description: '',
        function: '',
        businessOwner: '',
        technicalOwner: '',
        currentStage: LifecycleStage.PROPOSAL,
        integratedSystems: [],
        lifecycleMilestones: [], // Ensure new apps start with empty milestones
        cost: 0,
        developmentHours: 0,
        maintenanceEfforts: 0,
        versionControlSystem: '', // Ensure new apps start with empty string
        repositoryUrl: '', // Ensure new apps start with empty string
      });
      initialApplicationRef.current = undefined; // Clear for new apps
    }
    setValidationErrors({}); // Clear validation errors on application change
    setOsAnalysisError(null); // Clear OS analysis error
    setDescriptionSuggestionError(null); // Clear AI errors
    setCotsAssessmentError(null);
    setMilestoneSuggestionError(null);
    setIntegrationSuggestionError(null);
  }, [application]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    if (type === 'number') {
      setFormData(prev => ({ ...prev, [name]: parseFloat(value) || 0 }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
    // Clear validation error for the field being changed
    setValidationErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[name];
      return newErrors;
    });
  };

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value, checked } = e.target;
    setFormData(prev => {
      const currentIntegrations = (prev.integratedSystems || []);
      if (checked) {
        return { ...prev, integratedSystems: [...currentIntegrations, value] };
      } else {
        return { ...prev, integratedSystems: currentIntegrations.filter(sys => sys !== value) };
      }
    });
  };

  const calculateRenewalDate = useCallback((purchaseDate: string | undefined, licenseDurationMonths: number | undefined): string | undefined => {
    if (!purchaseDate || !licenseDurationMonths || licenseDurationMonths <= 0) {
      return undefined;
    }
    const date = new Date(purchaseDate);
    date.setMonth(date.getMonth() + licenseDurationMonths);
    return date.toISOString().split('T')[0]; // Format as YYYY-MM-DD
  }, []);

  const handleOpenSourceAnalysis = async () => {
    if (!canEdit) {
      setOsAnalysisError("You do not have permission to analyze open source projects.");
      return;
    }
    if (formData.type === ApplicationType.OPEN_SOURCE && formData.openSourceRepoLink) {
      setIsAnalyzingOS(true);
      setOsAnalysisError(null);
      try {
        const result = await analyzeOpenSourceProject(formData.openSourceRepoLink);
        setFormData(prev => ({
          ...prev,
          // New: Set complianceStatus from AI recommendation
          complianceStatus: result.recommendedComplianceStatus,
          // New: Set licenseDurationMonths from AI recommendation (0 for perpetual/N/A)
          licenseDurationMonths: result.estimatedLicenseDurationMonths !== null ? result.estimatedLicenseDurationMonths : undefined,
          openSourceLicenseInfo: JSON.stringify(result, null, 2),
          description: prev.description || `Open Source Project: ${formData.openSourceRepoLink}\nLicense Type: ${result.licenseType}\nUsage: ${result.usagePermissions}\nConsiderations: ${result.complianceConsiderations}`
        }));
      } catch (error: any) {
        setOsAnalysisError(error.message || 'Failed to analyze open source project.');
        setFormData(prev => ({
          ...prev,
          complianceStatus: 'Analysis Failed',
          openSourceLicenseInfo: `Error: ${error.message}`
        }));
      } finally {
        setIsAnalyzingOS(false);
      }
    } else {
      setOsAnalysisError('Please provide a repository link for open source analysis.');
    }
  };

  // New: Handle AI description suggestion
  const handleSuggestDescription = async () => {
    if (!canEdit) {
      setDescriptionSuggestionError("You do not have permission to suggest descriptions.");
      return;
    }
    if (!formData.name.trim()) {
      setDescriptionSuggestionError('Please enter an application name first.');
      return;
    }
    setIsSuggestingDescription(true);
    setDescriptionSuggestionError(null);
    try {
      const suggestedDescription = await suggestApplicationDescription(formData.name, formData.type);
      setFormData(prev => ({
        ...prev,
        description: suggestedDescription,
      }));
    } catch (error: any) {
      setDescriptionSuggestionError(error.message || 'Failed to suggest description.');
    } finally {
      setIsSuggestingDescription(false);
    }
  };

  // New: Handle COTS risk assessment
  const handleAssessCotsRisk = async () => {
    if (!canEdit) {
      setCotsAssessmentError("You do not have permission to assess COTS risks.");
      return;
    }
    if (!formData.vendorName?.trim() || !formData.description?.trim()) {
      setCotsAssessmentError('Please provide Vendor Name and Description for COTS risk assessment.');
      return;
    }
    setIsAssessingCots(true);
    setCotsAssessmentError(null);
    try {
      const result = await assessCotsRisk(formData.vendorName, formData.type, formData.description);
      const mitigationOutput = result.mitigationSuggestions.length > 0
        ? `\nMitigation Suggestions:\n${result.mitigationSuggestions.map((s, i) => `${i + 1}. ${s}`).join('\n')}`
        : '';

      setFormData(prev => ({
        ...prev,
        complianceStatus: result.recommendedComplianceStatus,
        notes: (prev.notes ? prev.notes + '\n\n' : '') + `AI Risk Assessment:\nCompliance Considerations: ${result.complianceConsiderations}${mitigationOutput}\nRisk Score: ${result.riskScore}/100`,
      }));
    } catch (error: any) {
      setCotsAssessmentError(error.message || 'Failed to assess COTS risk.');
    } finally {
      setIsAssessingCots(false);
    }
  };

  const handleAddMilestone = () => {
    if (!canEdit) {
      setMilestoneSuggestionError("You do not have permission to add milestones.");
      return;
    }
    setFormData(prev => ({
      ...prev,
      lifecycleMilestones: [
        ...(prev.lifecycleMilestones || []),
        { id: crypto.randomUUID(), name: '', dueDate: '', status: MilestoneStatus.PLANNED, dependsOn: [] } // Initialize dependsOn
      ]
    }));
  };

  // New: Handle AI milestone suggestion
  const handleSuggestMilestones = async () => {
    if (!canEdit) {
      setMilestoneSuggestionError("You do not have permission to suggest milestones.");
      return;
    }
    setIsSuggestingMilestones(true);
    setMilestoneSuggestionError(null);
    try {
      const suggested = await suggestLifecycleMilestones(formData.type, formData.currentStage);
      setFormData(prev => ({
        ...prev,
        lifecycleMilestones: [...(prev.lifecycleMilestones || []), ...suggested],
      }));
    } catch (error: any) {
      setMilestoneSuggestionError(error.message || 'Failed to suggest milestones.');
    } finally {
      setIsSuggestingMilestones(false);
    }
  };


  const handleRemoveMilestone = (id: string) => {
    if (!canEdit) {
      setOsAnalysisError("You do not have permission to remove milestones.");
      return;
    }
    setFormData(prev => {
      const updatedMilestones = (prev.lifecycleMilestones || []).filter(milestone => milestone.id !== id);
      // Also remove this milestone from other milestones' dependencies
      updatedMilestones.forEach(milestone => {
        milestone.dependsOn = (milestone.dependsOn || []).filter(depId => depId !== id);
      });
      return { ...prev, lifecycleMilestones: updatedMilestones };
    });
  };

  const handleMilestoneChange = (id: string, field: keyof Milestone, value: string | string[]) => {
    if (!canEdit) {
      setOsAnalysisError("You do not have permission to edit milestones.");
      return;
    }
    setFormData(prev => ({
      ...prev,
      lifecycleMilestones: (prev.lifecycleMilestones || []).map(milestone =>
        milestone.id === id ? { ...milestone, [field]: value } : milestone
      )
    }));
  };

  const handleMilestoneDependencyChange = (milestoneId: string, selectedDependencyIds: string[]) => {
    if (!canEdit) {
      setOsAnalysisError("You do not have permission to edit milestone dependencies.");
      return;
    }
    setFormData(prev => ({
      ...prev,
      lifecycleMilestones: (prev.lifecycleMilestones || []).map(milestone =>
        milestone.id === milestoneId ? { ...milestone, dependsOn: selectedDependencyIds } : milestone
      )
    }));
  };

  // New: Handle AI integration suggestion
  const handleSuggestIntegrations = async () => {
    if (!canEdit) {
      setIntegrationSuggestionError("You do not have permission to suggest integrations.");
      return;
    }
    if (!formData.function.trim()) {
      setIntegrationSuggestionError('Please provide an application function first.');
      return;
    }
    setIsSuggestingIntegrations(true);
    setIntegrationSuggestionError(null);
    try {
      const suggested = await suggestIntegratedSystems(formData.function, formData.type);
      setFormData(prev => ({
        ...prev,
        integratedSystems: Array.from(new Set([...(prev.integratedSystems || []), ...suggested])), // Add unique suggestions
      }));
    } catch (error: any) {
      setIntegrationSuggestionError(error.message || 'Failed to suggest integrations.');
    } finally {
      setIsSuggestingIntegrations(false);
    }
  };


  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!formData.name.trim()) errors.name = 'Application Name is required.';
    if (!formData.type) errors.type = 'Type is required.';
    if (!formData.function.trim()) errors.function = 'Function is required.';
    if (!formData.businessOwner.trim()) errors.businessOwner = 'Business Owner is required.';
    if (!formData.technicalOwner.trim()) errors.technicalOwner = 'Technical Owner is required.';
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      setOsAnalysisError("You do not have permission to perform this action.");
      return;
    }

    if (!validateForm()) {
      // If validation fails, scroll to the first error or keep focus
      const firstErrorField = Object.keys(validationErrors)[0];
      if (firstErrorField) {
        document.getElementById(firstErrorField)?.focus();
      }
      return;
    }

    const finalFormData = { ...formData };
    if (finalFormData.purchaseDate && finalFormData.licenseDurationMonths) {
      finalFormData.renewalDate = calculateRenewalDate(finalFormData.purchaseDate, finalFormData.licenseDurationMonths);
    }

    // Stage-Gate Approval Logic
    const oldStage = initialApplicationRef.current?.currentStage;
    const newStage = finalFormData.currentStage;

    if (oldStage !== newStage && (newStage === LifecycleStage.PRODUCTION || newStage === LifecycleStage.DECOMMISSION)) {
      setPendingStageChange({ oldStage: oldStage || LifecycleStage.PROPOSAL, newStage });
      setIsApprovalModalOpen(true);
    } else {
      // No approval needed or stage not changed to a critical one
      onSubmit(finalFormData, oldStage, newStage);
    }
  };

  const handleApprovalConfirm = (approvalReason: string) => {
    if (pendingStageChange) {
      const finalFormData = { ...formData };
      if (finalFormData.purchaseDate && finalFormData.licenseDurationMonths) {
        finalFormData.renewalDate = calculateRenewalDate(finalFormData.purchaseDate, finalFormData.licenseDurationMonths);
      }
      onSubmit(finalFormData, pendingStageChange.oldStage, pendingStageChange.newStage, approvalReason);
      setIsApprovalModalOpen(false);
      setPendingStageChange(null);
    }
  };

  const availableMilestones = (formData.lifecycleMilestones || []).map(m => ({
    id: m.id,
    name: m.name || `Milestone ${m.id.substring(0, 4)}`, // Use name if available, otherwise a short ID
  }));

  const formDisabled = !canEdit || isLoading || isAnalyzingOS || isSuggestingDescription || isAssessingCots || isSuggestingMilestones || isSuggestingIntegrations;

  return (
    <form onSubmit={handleSubmit} className="p-4 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">
        {application ? 'Edit Application' : 'Add New Application'}
      </h2>
      {!isAdmin && !isOwner && (
        <p className="text-red-500 mb-4" role="alert">You do not have administrative or ownership privileges to add or edit this application. All fields are disabled.</p>
      )}
      {!isAdmin && isOwner && (
        <p className="text-blue-500 mb-4" role="note">You are an owner of this application and can edit its details.</p>
      )}


      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700">Application Name <span className="text-red-500">*</span></label>
          <input
            type="text"
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
            disabled={formDisabled}
            className={`mt-1 block w-full border ${validationErrors.name ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed`}
            aria-invalid={validationErrors.name ? "true" : "false"}
            aria-describedby={validationErrors.name ? "name-error" : undefined}
          />
          {validationErrors.name && <p id="name-error" className="text-red-500 text-xs mt-1">{validationErrors.name}</p>}
        </div>
        <div>
          <label htmlFor="type" className="block text-sm font-medium text-gray-700">Type <span className="text-red-500">*</span></label>
          <select
            id="type"
            name="type"
            value={formData.type}
            onChange={handleChange}
            required
            disabled={formDisabled}
            className={`mt-1 block w-full border ${validationErrors.type ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 bg-white disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed`}
            aria-invalid={validationErrors.type ? "true" : "false"}
            aria-describedby={validationErrors.type ? "type-error" : undefined}
          >
            {APPLICATION_TYPES.map(type => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
          {validationErrors.type && <p id="type-error" className="text-red-500 text-xs mt-1">{validationErrors.type}</p>}
        </div>
        <div className="md:col-span-2">
          <div className="flex justify-between items-center mb-1">
            <label htmlFor="description" className="block text-sm font-medium text-gray-700">Description</label>
            <button
              type="button"
              onClick={handleSuggestDescription}
              disabled={formDisabled || !formData.name.trim()}
              className={`px-3 py-1 text-xs rounded-md font-semibold text-white transition-colors duration-200 ${
                (formDisabled || !formData.name.trim()) ? 'bg-purple-400 cursor-not-allowed' : 'bg-purple-600 hover:bg-purple-700'
              }`}
            >
              {isSuggestingDescription ? 'Suggesting...' : 'Suggest Description (AI)'}
            </button>
          </div>
          <textarea
            id="description"
            name="description"
            value={formData.description || ''}
            onChange={handleChange}
            rows={3}
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          ></textarea>
          {descriptionSuggestionError && <p className="text-red-500 text-xs mt-1">{descriptionSuggestionError}</p>}
        </div>
        <div>
          <label htmlFor="function" className="block text-sm font-medium text-gray-700">Function <span className="text-red-500">*</span></label>
          <input
            type="text"
            id="function"
            name="function"
            value={formData.function}
            onChange={handleChange}
            required
            disabled={formDisabled}
            className={`mt-1 block w-full border ${validationErrors.function ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed`}
            aria-invalid={validationErrors.function ? "true" : "false"}
            aria-describedby={validationErrors.function ? "function-error" : undefined}
          />
          {validationErrors.function && <p id="function-error" className="text-red-500 text-xs mt-1">{validationErrors.function}</p>}
        </div>
        <div>
          <label htmlFor="businessOwner" className="block text-sm font-medium text-gray-700">Business Owner <span className="text-red-500">*</span></label>
          <input
            type="text"
            id="businessOwner"
            name="businessOwner"
            value={formData.businessOwner}
            onChange={handleChange}
            required
            disabled={formDisabled}
            className={`mt-1 block w-full border ${validationErrors.businessOwner ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed`}
            aria-invalid={validationErrors.businessOwner ? "true" : "false"}
            aria-describedby={validationErrors.businessOwner ? "businessOwner-error" : undefined}
          />
          {validationErrors.businessOwner && <p id="businessOwner-error" className="text-red-500 text-xs mt-1">{validationErrors.businessOwner}</p>}
        </div>
        <div>
          <label htmlFor="technicalOwner" className="block text-sm font-medium text-gray-700">Technical Owner <span className="text-red-500">*</span></label>
          <input
            type="text"
            id="technicalOwner"
            name="technicalOwner"
            value={formData.technicalOwner}
            onChange={handleChange}
            required
            disabled={formDisabled}
            className={`mt-1 block w-full border ${validationErrors.technicalOwner ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed`}
            aria-invalid={validationErrors.technicalOwner ? "true" : "false"}
            aria-describedby={validationErrors.technicalOwner ? "technicalOwner-error" : undefined}
          />
          {validationErrors.technicalOwner && <p id="technicalOwner-error" className="text-red-500 text-xs mt-1">{validationErrors.technicalOwner}</p>}
        </div>
        <div>
          <label htmlFor="currentStage" className="block text-sm font-medium text-gray-700">Lifecycle Stage <span className="text-red-500">*</span></label>
          <select
            id="currentStage"
            name="currentStage"
            value={formData.currentStage}
            onChange={handleChange}
            required
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 bg-white disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          >
            {LIFECYCLE_STAGES.map(stage => (
              <option key={stage} value={stage}>{stage}</option>
            ))}
          </select>
        </div>
      </div>

      <h3 className="text-xl font-semibold text-gray-800 mb-4 border-t pt-6 mt-6">Ownership & Support</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div>
          <label htmlFor="manager" className="block text-sm font-medium text-gray-700">Manager</label>
          <input
            type="text"
            id="manager"
            name="manager"
            value={formData.manager || ''}
            onChange={handleChange}
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label htmlFor="developer" className="block text-sm font-medium text-gray-700">Developer</label>
          <input
            type="text"
            id="developer"
            name="developer"
            value={formData.developer || ''}
            onChange={handleChange}
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label htmlFor="supportEngineer" className="block text-sm font-medium text-gray-700">Support Engineer</label>
          <input
            type="text"
            id="supportEngineer"
            name="supportEngineer"
            value={formData.supportEngineer || ''}
            onChange={handleChange}
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label htmlFor="vendorName" className="block text-sm font-medium text-gray-700">Vendor Name</label>
          <input
            type="text"
            id="vendorName"
            name="vendorName"
            value={formData.vendorName || ''}
            onChange={handleChange}
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label htmlFor="vendorContact" className="block text-sm font-medium text-gray-700">Vendor Contact (Email/Phone)</label>
          <input
            type="text"
            id="vendorContact"
            name="vendorContact"
            value={formData.vendorContact || ''}
            onChange={handleChange}
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
        </div>
      </div>

      <h3 className="text-xl font-semibold text-gray-800 mb-4 border-t pt-6 mt-6">Procurement & License</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div>
          <label htmlFor="contractDetails" className="block text-sm font-medium text-gray-700">Contract Details</label>
          <textarea
            id="contractDetails"
            name="contractDetails"
            value={formData.contractDetails || ''}
            onChange={handleChange}
            rows={2}
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          ></textarea>
        </div>
        <div>
          <label htmlFor="purchaseDate" className="block text-sm font-medium text-gray-700">Purchase Date</label>
          <input
            type="date"
            id="purchaseDate"
            name="purchaseDate"
            value={formData.purchaseDate || ''}
            onChange={handleChange}
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 bg-white disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label htmlFor="licenseDurationMonths" className="block text-sm font-medium text-gray-700">License Duration (Months)</label>
          <input
            type="number"
            id="licenseDurationMonths"
            name="licenseDurationMonths"
            value={formData.licenseDurationMonths || 0}
            onChange={handleChange}
            min="0"
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label htmlFor="renewalDate" className="block text-sm font-medium text-gray-700">Calculated Renewal Date</label>
          <input
            type="date"
            id="renewalDate"
            name="renewalDate"
            value={formData.renewalDate || calculateRenewalDate(formData.purchaseDate, formData.licenseDurationMonths) || ''}
            readOnly
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 bg-gray-50 text-gray-600 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
        </div>
      </div>

      <h3 className="text-xl font-semibold text-gray-800 mb-4 border-t pt-6 mt-6">Financial Analytics</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div>
          <label htmlFor="cost" className="block text-sm font-medium text-gray-700">Purchase Cost ($)</label>
          <input
            type="number"
            id="cost"
            name="cost"
            value={formData.cost || 0}
            onChange={handleChange}
            min="0"
            step="0.01"
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label htmlFor="developmentHours" className="block text-sm font-medium text-gray-700">Development Hours</label>
          <input
            type="number"
            id="developmentHours"
            name="developmentHours"
            value={formData.developmentHours || 0}
            onChange={handleChange}
            min="0"
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label htmlFor="maintenanceEfforts" className="block text-sm font-medium text-gray-700">Maintenance Efforts (Hours/Month)</label>
          <input
            type="number"
            id="maintenanceEfforts"
            name="maintenanceEfforts"
            value={formData.maintenanceEfforts || 0}
            onChange={handleChange}
            min="0"
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
        </div>
      </div>

      <h3 className="text-xl font-semibold text-gray-800 mb-4 border-t pt-6 mt-6">Code Repository</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div>
          <label htmlFor="versionControlSystem" className="block text-sm font-medium text-gray-700">Version Control System</label>
          <input
            type="text"
            id="versionControlSystem"
            name="versionControlSystem"
            value={formData.versionControlSystem || ''}
            onChange={handleChange}
            placeholder="e.g., Git, SVN, Perforce"
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label htmlFor="repositoryUrl" className="block text-sm font-medium text-gray-700">Repository URL</label>
          <input
            type="url"
            id="repositoryUrl"
            name="repositoryUrl"
            value={formData.repositoryUrl || ''}
            onChange={handleChange}
            placeholder="e.g., https://github.com/org/repo"
            disabled={formDisabled}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
        </div>
      </div>

      {/* COTS Risk Assessment Section (new) */}
      {formData.type === ApplicationType.COTS && (
        <>
          <h3 className="text-xl font-semibold text-gray-800 mb-4 border-t pt-6 mt-6">COTS Risk Assessment (AI Assistant)</h3>
          <div className="grid grid-cols-1 gap-4 mb-6">
            <div>
              <button
                type="button"
                onClick={handleAssessCotsRisk}
                disabled={formDisabled || isAssessingCots || !formData.vendorName?.trim() || !formData.description?.trim()}
                className={`mt-2 px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 ${
                  (formDisabled || isAssessingCots || !formData.vendorName?.trim() || !formData.description?.trim()) ? 'bg-orange-400 cursor-not-allowed' : 'bg-orange-600 hover:bg-orange-700'
                }`}
              >
                {isAssessingCots ? 'Assessing Risk...' : 'Assess COTS Risk (AI)'}
              </button>
              {cotsAssessmentError && <p className="text-red-500 text-sm mt-2">{cotsAssessmentError}</p>}
            </div>
          </div>
        </>
      )}


      {formData.type === ApplicationType.OPEN_SOURCE && (
        <>
          <h3 className="text-xl font-semibold text-gray-800 mb-4 border-t pt-6 mt-6">Open Source Compliance (AI Assistant)</h3>
          <div className="grid grid-cols-1 gap-4 mb-6">
            <div>
              <label htmlFor="openSourceRepoLink" className="block text-sm font-medium text-gray-700">Open Source Repository Link</label>
              <input
                type="url"
                id="openSourceRepoLink"
                name="openSourceRepoLink"
                value={formData.openSourceRepoLink || ''}
                onChange={handleChange}
                placeholder="e.g., https://github.com/reactjs/react"
                disabled={formDisabled}
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
              />
              <button
                type="button"
                onClick={handleOpenSourceAnalysis}
                disabled={formDisabled || isAnalyzingOS || !formData.openSourceRepoLink}
                className={`mt-2 px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 ${
                  (formDisabled || isAnalyzingOS || !formData.openSourceRepoLink) ? 'bg-purple-400 cursor-not-allowed' : 'bg-purple-600 hover:bg-purple-700'
                }`}
              >
                {isAnalyzingOS ? 'Analyzing...' : 'Analyze License with AI'}
              </button>
              {osAnalysisError && <p className="text-red-500 text-sm mt-2">{osAnalysisError}</p>}
            </div>
            {formData.openSourceLicenseInfo && (
              <div>
                <label className="block text-sm font-medium text-gray-700">AI-Generated License Info</label>
                <textarea
                  readOnly
                  value={formData.openSourceLicenseInfo}
                  rows={5}
                  disabled={formDisabled} // Added disabled prop
                  className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 bg-gray-50 text-gray-600 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
                ></textarea>
              </div>
            )}
            <div>
              <label htmlFor="complianceStatus" className="block text-sm font-medium text-gray-700">Compliance Status</label>
              <input
                type="text"
                id="complianceStatus"
                name="complianceStatus"
                value={formData.complianceStatus || ''}
                onChange={handleChange}
                placeholder="e.g., Compliant, Non-compliant, Pending Review"
                disabled={formDisabled}
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
              />
            </div>
          </div>
        </>
      )}

      <h3 className="text-xl font-semibold text-gray-800 mb-4 border-t pt-6 mt-6">Lifecycle Milestones</h3>
      <div className="flex justify-end gap-2 mb-4">
        <button
          type="button"
          onClick={handleSuggestMilestones}
          disabled={formDisabled || isSuggestingMilestones}
          className={`px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 ${
            (formDisabled || isSuggestingMilestones) ? 'bg-teal-400 cursor-not-allowed' : 'bg-teal-600 hover:bg-teal-700'
          }`}
        >
          {isSuggestingMilestones ? 'Suggesting...' : 'Suggest Milestones (AI)'}
        </button>
        <button
          type="button"
          onClick={handleAddMilestone}
          disabled={formDisabled}
          className={`px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 ${
            formDisabled ? 'bg-green-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'
          }`}
        >
          Add Milestone
        </button>
      </div>
      {milestoneSuggestionError && <p className="text-red-500 text-sm mt-2">{milestoneSuggestionError}</p>}
      <div className="space-y-4 mb-6">
        {(formData.lifecycleMilestones || []).map((milestone, index) => (
          <div key={milestone.id} className="grid grid-cols-1 md:grid-cols-5 gap-4 p-4 border border-gray-200 rounded-md bg-gray-50"> {/* Adjusted to md:grid-cols-5 */}
            <div className="md:col-span-1">
              <label htmlFor={`milestone-name-${milestone.id}`} className="block text-sm font-medium text-gray-700">Milestone Name</label>
              <input
                type="text"
                id={`milestone-name-${milestone.id}`}
                value={milestone.name}
                onChange={(e) => handleMilestoneChange(milestone.id, 'name', e.target.value)}
                disabled={formDisabled}
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
                placeholder="e.g., UAT Complete"
              />
            </div>
            <div className="md:col-span-1">
              <label htmlFor={`milestone-dueDate-${milestone.id}`} className="block text-sm font-medium text-gray-700">Due Date</label>
              <input
                type="date"
                id={`milestone-dueDate-${milestone.id}`}
                value={milestone.dueDate}
                onChange={(e) => handleMilestoneChange(milestone.id, 'dueDate', e.target.value)}
                disabled={formDisabled}
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 bg-white disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
              />
            </div>
            <div className="md:col-span-1">
              <label htmlFor={`milestone-status-${milestone.id}`} className="block text-sm font-medium text-gray-700">Status</label>
              <select
                id={`milestone-status-${milestone.id}`}
                value={milestone.status}
                onChange={(e) => handleMilestoneChange(milestone.id, 'status', e.target.value as MilestoneStatus)}
                disabled={formDisabled}
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 bg-white disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
              >
                {MILESTONE_STATUSES.map(status => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-1"> {/* New column for Dependencies */}
              <label htmlFor={`milestone-dependsOn-${milestone.id}`} className="block text-sm font-medium text-gray-700">Depends On</label>
              <select
                id={`milestone-dependsOn-${milestone.id}`}
                multiple
                value={milestone.dependsOn || []}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => // Cast e to HTMLSelectElement
                  handleMilestoneDependencyChange(
                    milestone.id,
                    Array.from(e.target.selectedOptions, (option: HTMLOptionElement) => option.value) // Explicitly cast option
                  )
                }
                disabled={formDisabled}
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 bg-white disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed h-20" // Fixed height for multi-select
              >
                {availableMilestones
                  .filter(available => available.id !== milestone.id) // Cannot depend on itself
                  .map(available => (
                    <option key={available.id} value={available.id}>
                      {available.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="md:col-span-1 flex items-end justify-end">
              <button
                type="button"
                onClick={() => handleRemoveMilestone(milestone.id)}
                disabled={formDisabled}
                className={`px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 ${
                  formDisabled ? 'bg-gray-400 cursor-not-allowed' : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        {/* The 'Add Milestone' button is now above the list with 'Suggest Milestones' */}
      </div>


      <h3 className="text-xl font-semibold text-gray-800 mb-4 border-t pt-6 mt-6">Integration Layer</h3>
      <div className="flex justify-end mb-4">
        <button
          type="button"
          onClick={handleSuggestIntegrations}
          disabled={formDisabled || isSuggestingIntegrations || !formData.function.trim()}
          className={`px-4 py-2 rounded-md font-semibold text-white transition-colors duration-200 ${
            (formDisabled || isSuggestingIntegrations || !formData.function.trim()) ? 'bg-indigo-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700'
          }`}
        >
          {isSuggestingIntegrations ? 'Suggesting...' : 'Suggest Integrations (AI)'}
        </button>
      </div>
      {integrationSuggestionError && <p className="text-red-500 text-sm mt-2">{integrationSuggestionError}</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-6">
        {INTEGRATION_SYSTEMS.map(system => (
          <div key={system} className="flex items-center">
            <input
              type="checkbox"
              id={`integration-${system}`}
              name="integratedSystems"
              value={system}
              checked={formData.integratedSystems?.includes(system) || false}
              onChange={handleCheckboxChange}
              disabled={formDisabled}
              className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
            />
            <label htmlFor={`integration-${system}`} className="ml-2 text-sm font-medium text-gray-700">{system}</label>
          </div>
        ))}
      </div>

      <h3 className="text-xl font-semibold text-gray-800 mb-4 border-t pt-6 mt-6">Additional Notes</h3>
      <div className="mb-6">
        <label htmlFor="notes" className="block text-sm font-medium text-gray-700">Notes</label>
        <textarea
          id="notes"
          name="notes"
          value={formData.notes || ''}
          onChange={handleChange}
          rows={4}
          disabled={formDisabled}
          className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
        ></textarea>
      </div>

      <div className="flex justify-end space-x-4">
        <button
          type="button"
          onClick={onCancel}
          className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors duration-200 font-semibold"
          disabled={isLoading || isAnalyzingOS || isSuggestingDescription || isAssessingCots || isSuggestingMilestones || isSuggestingIntegrations}
        >
          Cancel
        </button>
        <button
          type="submit"
          className={`px-6 py-2 rounded-md text-white font-semibold transition-colors duration-200 ${
            formDisabled ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
          }`}
          disabled={formDisabled}
          title={!canEdit ? "You do not have permission to save changes" : (application ? "Update Application" : "Add Application")}
        >
          {isLoading ? 'Saving...' : (application ? 'Update Application' : 'Add Application')}
        </button>
      </div>

      {pendingStageChange && (
        <ApprovalModal
          isOpen={isApprovalModalOpen}
          onClose={() => setIsApprovalModalOpen(false)}
          onConfirm={handleApprovalConfirm}
          stageName={pendingStageChange.newStage}
          isLoading={isLoading || isAnalyzingOS || isSuggestingDescription || isAssessingCots || isSuggestingMilestones || isSuggestingIntegrations}
        />
      )}
    </form>
  );
};

export default ApplicationForm;