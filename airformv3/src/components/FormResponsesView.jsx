import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Download, Filter, Search, Calendar, User, Mail } from 'lucide-react';
import { getFormById, getFormSubmissions } from '../utils/formApi';
import Navigation from './Navigation';

const FormResponsesView = () => {
  const { formId } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch form details
        const formResponse = await getFormById(formId);
        if (formResponse.response) {
          setForm(formResponse.form);
        }

        // Fetch form submissions
        const submissionsResponse = await getFormSubmissions(formId, { limit: 100 });
        if (submissionsResponse.response) {
          setSubmissions(submissionsResponse.submissions);
        }
      } catch (error) {
        console.error('Error fetching form responses:', error);
      } finally {
        setLoading(false);
      }
    };

    if (formId) {
      fetchData();
    }
  }, [formId]);

  const filteredSubmissions = submissions.filter(submission => {
    const matchesSearch = searchTerm === '' || 
      submission.submitterInfo?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      submission.responses.some(response => 
        response.answer?.toString().toLowerCase().includes(searchTerm.toLowerCase())
      );

    const matchesStatus = statusFilter === 'all' || submission.status === statusFilter;

    const matchesDate = dateFilter === 'all' || (() => {
      const submissionDate = new Date(submission.submittedAt);
      const now = new Date();
      const daysDiff = (now - submissionDate) / (1000 * 60 * 60 * 24);

      switch (dateFilter) {
        case 'today': return daysDiff < 1;
        case 'week': return daysDiff < 7;
        case 'month': return daysDiff < 30;
        default: return true;
      }
    })();

    return matchesSearch && matchesStatus && matchesDate;
  });

  const exportToCSV = () => {
    if (!form || !filteredSubmissions.length) return;

    // Create CSV headers
    const headers = [
      'Submission ID',
      'Submitted At',
      'Submitter Email',
      'Status',
      'Time Spent (seconds)',
      'Device Type',
      ...form.questions.map(q => q.question)
    ];

    // Create CSV rows
    const rows = filteredSubmissions.map(submission => {
      const baseData = [
        submission._id,
        new Date(submission.submittedAt).toLocaleString(),
        submission.submitterInfo?.email || 'Anonymous',
        submission.status,
        submission.metadata?.timeSpent || 'N/A',
        submission.metadata?.deviceType || 'N/A'
      ];

      // Add response data for each question
      const responseData = form.questions.map(question => {
        const response = submission.responses.find(r => r.questionId === question.id);
        if (!response) return '';
        
        // Handle array responses (checkboxes)
        if (Array.isArray(response.answer)) {
          return response.answer.join(', ');
        }
        
        return response.answer || '';
      });

      return [...baseData, ...responseData];
    });

    // Convert to CSV format
    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    // Download CSV file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${form.title}_responses_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getResponseValue = (submission, questionId) => {
    const response = submission.responses.find(r => r.questionId === questionId);
    if (!response) return '-';
    
    if (Array.isArray(response.answer)) {
      return response.answer.join(', ');
    }
    
    return response.answer || '-';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading form responses...</p>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Form not found</h2>
          <button
            onClick={() => navigate('/dashboard')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <Navigation />
      
      <div className="pt-20 min-h-screen bg-gray-50">
        {/* Header */}
        <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-4">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/dashboard')}
                className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Dashboard
              </button>
              <div>
                <h1 className="text-2xl font-semibold text-gray-900">{form.title}</h1>
                <p className="text-sm text-gray-500">
                  {filteredSubmissions.length} responses • Created {new Date(form.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <button
                onClick={exportToCSV}
                disabled={!filteredSubmissions.length}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-wrap items-center gap-4">
            {/* Search */}
            <div className="relative flex-1 min-w-64">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search responses..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Status</option>
              <option value="new">New</option>
              <option value="reviewed">Reviewed</option>
              <option value="processed">Processed</option>
            </select>

            {/* Date Filter */}
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
            </select>
          </div>
        </div>
      </div>

      {/* Responses Table */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {filteredSubmissions.length > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-lg border border-gray-200 overflow-hidden"
          >
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                  <tr>
                    {/* Fixed columns */}
                    <th className="sticky left-0 bg-gradient-to-r from-gray-50 to-gray-100 px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider border-r border-gray-200">
                      #
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider border-r border-gray-200">
                      Submitter
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider border-r border-gray-200">
                      Date & Time
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider border-r border-gray-200">
                      Status
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider border-r border-gray-200">
                      Time Spent
                    </th>
                    
                    {/* Dynamic question columns */}
                    {form.questions.map((question, qIndex) => (
                      <th
                        key={question.id}
                        className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider min-w-48 border-r border-gray-200"
                      >
                        <div className="flex items-center gap-2">
                          <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded font-medium">
                            Q{qIndex + 1}
                          </span>
                          <span className="truncate" title={question.question}>
                            {question.question.length > 25 
                              ? question.question.substring(0, 25) + '...' 
                              : question.question
                            }
                          </span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredSubmissions.map((submission, index) => (
                    <tr key={submission._id} className="hover:bg-blue-50 transition-colors group">
                      {/* Fixed columns */}
                      <td className="sticky left-0 bg-white px-6 py-4 whitespace-nowrap border-r border-gray-100 group-hover:bg-blue-50">
                        <div className="flex items-center justify-center w-8 h-8 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
                          {index + 1}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap border-r border-gray-100">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                            <User className="w-4 h-4 text-blue-600" />
                          </div>
                          <div>
                            <div className="text-sm font-medium text-gray-900">
                              {submission.submitterInfo?.email || submission.submittedBy || 'Anonymous User'}
                            </div>
                            <div className="text-xs text-gray-500">
                              {submission.metadata?.deviceType || 'Unknown'} • {submission.metadata?.browser || 'Unknown'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap border-r border-gray-100">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {new Date(submission.submittedAt).toLocaleDateString()}
                          </div>
                          <div className="text-xs text-gray-500">
                            {new Date(submission.submittedAt).toLocaleTimeString()}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap border-r border-gray-100">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                          submission.status === 'new' ? 'bg-blue-100 text-blue-800 border border-blue-200' :
                          submission.status === 'reviewed' ? 'bg-yellow-100 text-yellow-800 border border-yellow-200' :
                          'bg-green-100 text-green-800 border border-green-200'
                        }`}>
                          {submission.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 border-r border-gray-100">
                        <span className="bg-gray-100 px-2 py-1 rounded text-xs">
                          {submission.metadata?.timeSpent ? `${submission.metadata.timeSpent}s` : 'N/A'}
                        </span>
                      </td>
                      
                      {/* Dynamic response columns */}
                      {form.questions.map((question) => (
                        <td key={question.id} className="px-6 py-4 text-sm text-gray-900 max-w-xs border-r border-gray-100">
                          <div className="truncate bg-gray-50 px-2 py-1 rounded text-xs" title={getResponseValue(submission, question.id)}>
                            {getResponseValue(submission, question.id)}
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-lg border border-gray-200 p-12 text-center"
          >
            <div className="text-4xl mb-4">📝</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No responses found</h3>
            <p className="text-gray-500 mb-6">
              {submissions.length === 0 
                ? "This form hasn't received any responses yet." 
                : "No responses match your current filters."
              }
            </p>
            {submissions.length === 0 && (
              <div className="flex items-center justify-center gap-4">
                <button
                  onClick={() => {
                    const formUrl = `${window.location.origin}/form/${form.shareableLink}`;
                    navigator.clipboard.writeText(formUrl);
                    alert('Form link copied to clipboard!');
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Copy Form Link
                </button>
                <button
                  onClick={() => window.open(`/form/${form.shareableLink}`, '_blank')}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Preview Form
                </button>
              </div>
            )}
          </motion.div>
        )}
      </div>
      </div>
    </div>
  );
};

export default FormResponsesView;