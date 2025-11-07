import React, { useState } from 'react';
import Modal from './Modal';

interface ApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  stageName: string;
  isLoading: boolean;
}

const ApprovalModal: React.FC<ApprovalModalProps> = ({ isOpen, onClose, onConfirm, stageName, isLoading }) => {
  const [approvalReason, setApprovalReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!approvalReason.trim()) {
      setError('Approval reason is required to proceed.');
      return;
    }
    onConfirm(approvalReason);
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Approve Transition to ${stageName}`}>
      <form onSubmit={handleSubmit} className="p-4">
        <p className="text-gray-700 mb-4">
          Changing the lifecycle stage to "<span className="font-semibold">{stageName}</span>" requires approval.
          Please provide a reason for this transition.
        </p>
        <div className="mb-4">
          <label htmlFor="approvalReason" className="block text-sm font-medium text-gray-700">Approval Reason <span className="text-red-500">*</span></label>
          <textarea
            id="approvalReason"
            value={approvalReason}
            onChange={(e) => {
              setApprovalReason(e.target.value);
              setError(null); // Clear error on input change
            }}
            rows={4}
            required
            disabled={isLoading}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
            placeholder="e.g., 'UAT completed, ready for production deployment', 'Application officially decommissioned due to obsolescence'."
            aria-invalid={error ? "true" : "false"}
            aria-describedby={error ? "approval-reason-error" : undefined}
          ></textarea>
          {error && <p id="approval-reason-error" className="text-red-500 text-xs mt-1">{error}</p>}
        </div>

        <div className="flex justify-end space-x-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors duration-200 font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className={`px-6 py-2 rounded-md text-white font-semibold transition-colors duration-200 ${
              isLoading ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {isLoading ? 'Approving...' : 'Approve Transition'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ApprovalModal;