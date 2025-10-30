import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, User, Calendar, Clock, Monitor, Globe } from 'lucide-react';
import { getSubmissionDetails } from '../utils/formApi';

const SubmissionDetailsModal = ({ submissionId, isOpen, onClose }) => {
  const [submission, setSubmission] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && submissionId) {
      fetchSubmissionDetails();
    }
  }, [isOpen, submissionId]);

  const fetchSubmissionDetails = async () => {
    setLoading(true);
    try {
      const response = await getSubmissionDetails(submissionId);
      if (response.response) {
        setSubmission(response.submission);
      }
    } catch (error) {
      console.error('Error fetching submission details:', error);
      alert('Error loading submission details');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'new': return 'bg-blue-100 text-blue-800';
      case 'reviewed': return 'bg-yellow-100 text-yellow-800';
      case 'processed': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const renderAnswer = (response) => {
    const { answer, questionType } = response;

    if (Array.isArray(answer)) {
      return (
        <div className="space-y-1">
          {answer.map((item, index) => (
            <span key={index} className="inline-block bg-blue-50 text-blue-700 px-2 py-1 rounded text-sm mr-2">
              {item}
            </span>
          ))}
        </div>
      );
    }

    if (questionType === 'email') {
      return (
        <a href={`mailto:${answer}`} className="text-blue-600 hover:text-blue-700 underline">
          {answer}
        </a>
      );
    }

    if (questionType === 'url') {
      return (
        <a href={answer} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 underline">
          {answer}
        </a>
      );
    }

    return <span className="text-gray-900">{answer}</span>;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50"
            onClick={onClose}
          />

          {/* Modal */}
          <div className="flex min-h-full items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-4xl bg-white rounded-xl shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-200">
                <div>
                  <h2 className="text-xl font-semibold text-gray-900">Submission Details</h2>
                  <p className="text-sm text-gray-500 mt-1">
                    {submission?.formId?.title || 'Form Submission'}
                  </p>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>

              {/* Content */}
              <div className="p-6">
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="w-8 h-8 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin"></div>
                  </div>
                ) : submission ? (
                  <div className="space-y-6">
                    {/* Submission Info */}
                    <div className="bg-gray-50 rounded-lg p-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-gray-500" />
                          <div>
                            <p className="text-xs text-gray-500">Submitted By</p>
                            <p className="text-sm font-medium text-gray-900">
                              {submission.submitterInfo?.email || 'Anonymous'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-gray-500" />
                          <div>
                            <p className="text-xs text-gray-500">Date</p>
                            <p className="text-sm font-medium text-gray-900">
                              {formatDate(submission.submittedAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-gray-500" />
                          <div>
                            <p className="text-xs text-gray-500">Time Spent</p>
                            <p className="text-sm font-medium text-gray-900">
                              {submission.metadata?.timeSpent ? `${submission.metadata.timeSpent}s` : 'N/A'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Monitor className="w-4 h-4 text-gray-500" />
                          <div>
                            <p className="text-xs text-gray-500">Device</p>
                            <p className="text-sm font-medium text-gray-900">
                              {submission.metadata?.deviceType || 'Unknown'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Globe className="w-4 h-4 text-gray-500" />
                          <span className="text-sm text-gray-600">
                            Browser: {submission.metadata?.browser || 'Unknown'}
                          </span>
                        </div>
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(submission.status)}`}>
                          {submission.status}
                        </span>
                      </div>
                    </div>

                    {/* Form Responses */}
                    <div>
                      <h3 className="text-lg font-medium text-gray-900 mb-4">Form Responses</h3>
                      <div className="space-y-4">
                        {submission.responses?.map((response, index) => (
                          <div key={index} className="border border-gray-200 rounded-lg p-4">
                            <div className="mb-2">
                              <h4 className="font-medium text-gray-900">{response.question}</h4>
                              <p className="text-xs text-gray-500 mt-1">
                                Question {index + 1} • {response.questionType}
                              </p>
                            </div>
                            <div className="mt-3">
                              {renderAnswer(response)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Additional Info */}
                    {submission.submitterInfo && Object.keys(submission.submitterInfo).length > 1 && (
                      <div>
                        <h3 className="text-lg font-medium text-gray-900 mb-4">Additional Information</h3>
                        <div className="bg-gray-50 rounded-lg p-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {submission.submitterInfo.ipAddress && (
                              <div>
                                <p className="text-xs text-gray-500">IP Address</p>
                                <p className="text-sm text-gray-900">{submission.submitterInfo.ipAddress}</p>
                              </div>
                            )}
                            {submission.submitterInfo.location?.country && (
                              <div>
                                <p className="text-xs text-gray-500">Location</p>
                                <p className="text-sm text-gray-900">
                                  {submission.submitterInfo.location.city}, {submission.submitterInfo.location.country}
                                </p>
                              </div>
                            )}
                            {submission.metadata?.referrer && (
                              <div>
                                <p className="text-xs text-gray-500">Referrer</p>
                                <p className="text-sm text-gray-900">{submission.metadata.referrer}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <p className="text-gray-500">No submission data found</p>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  Close
                </button>
                {submission && (
                  <button
                    onClick={() => {
                      // TODO: Implement status update
                      alert('Status update functionality coming soon!');
                    }}
                    className="px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg transition-colors"
                  >
                    Mark as Reviewed
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default SubmissionDetailsModal;