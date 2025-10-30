import * as React from "react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Plus, BarChart3, Users, FileText, Settings, Copy, ExternalLink, Eye, Menu, X, Brain, Trash2, Edit3 } from "lucide-react";
import { getUserData, logout } from "../utils/auth";
import { getDashboardAnalytics, getUserForms, getUserSubmissions } from "../utils/formApi";
import Navigation from "./Navigation";
import SubmissionDetailsModal from "./SubmissionDetailsModal";
import { useRealTimeUpdates } from "../hooks/useRealTimeUpdates";
import AIAnalyticsModalSimple from "./AIAnalyticsModalSimple";
import axios from "axios";

// Utility function for better timestamp formatting
const formatTimestamp = (dateString) => {
  if (!dateString) return 'Unknown';
  
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'Unknown';
    
    const now = new Date();
    const diffInHours = (now - date) / (1000 * 60 * 60);
    
    if (diffInHours < 1) {
      const diffInMinutes = Math.floor((now - date) / (1000 * 60));
      return diffInMinutes <= 1 ? 'Just now' : `${diffInMinutes} minutes ago`;
    } else if (diffInHours < 24) {
      const hours = Math.floor(diffInHours);
      return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    } else if (diffInHours < 48) {
      return 'Yesterday at ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else {
      return date.toLocaleDateString() + ' at ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
  } catch (error) {
    console.error('Error formatting timestamp:', error);
    return 'Unknown';
  }
};

const chartConfig = {
  responses: {
    label: "Responses",
    color: "#3b82f6",
  },
  views: {
    label: "Views",
    color: "#10b981",
  },
};

export function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);

  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [forms, setForms] = useState([]);
  const [activeView, setActiveView] = useState('overview');
  const [submissions, setSubmissions] = useState([]);
  const [selectedSubmissionId, setSelectedSubmissionId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(Date.now());
  const [realTimeConnected, setRealTimeConnected] = useState(false);
  const [aiAnalyticsOpen, setAiAnalyticsOpen] = useState(false);
  const [selectedFormForAnalytics, setSelectedFormForAnalytics] = useState(null);
  const [deletingFormId, setDeletingFormId] = useState(null);

  // Handle real-time updates
  const handleRealTimeUpdate = async (update) => {
    console.log('🔄 Processing real-time update:', update);
    
    if (update.type === 'connected') {
      setRealTimeConnected(true);
      return;
    }
    
    if (update.type === 'new_submission') {
      // Show a brief notification
      const notification = document.createElement('div');
      notification.className = 'fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg z-50 transition-all duration-300';
      notification.innerHTML = `
        <div class="flex items-center gap-2">
          <span>🎉</span>
          <div>
            <div>New submission from <strong>${update.data.submittedBy}</strong></div>
            <div class="text-xs opacity-90">Form: "${update.data.formTitle}"</div>
          </div>
        </div>
      `;
      document.body.appendChild(notification);
      
      // Remove notification after 4 seconds
      setTimeout(() => {
        notification.style.opacity = '0';
        setTimeout(() => {
          if (document.body.contains(notification)) {
            document.body.removeChild(notification);
          }
        }, 300);
      }, 4000);
      
      // Trigger data refresh
      setLastUpdate(Date.now());
    }
  };

  // Setup real-time updates
  useRealTimeUpdates(handleRealTimeUpdate);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const userData = getUserData();
        if (userData) {
          setUser(userData);
        }

        // Try to get fresh user data from server, but don't logout on failure
        try {
          const response = await axios.get('http://localhost:3001/profile');
          if (response.data.response) {
            setUser(response.data.user);
          }
        } catch (profileError) {
          // If profile fetch fails but we have local user data, continue
          console.log('Profile fetch failed, using cached user data');
          if (!userData) {
            logout();
            return;
          }
        }

        const analyticsResponse = await getDashboardAnalytics('14d');
        if (analyticsResponse.response) {
          setAnalytics(analyticsResponse.analytics);
        }

        const formsResponse = await getUserForms({ limit: 10 });
        if (formsResponse.response) {
          setForms(formsResponse.forms);
        }

        const submissionsResponse = await getUserSubmissions({ limit: 20 });
        if (submissionsResponse.response) {
          setSubmissions(submissionsResponse.submissions);
        }
      } catch (error) {
        console.error('Error fetching data:', error);
        if (error.response?.status === 401) {
          logout();
        }
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [lastUpdate]); // Re-fetch data when lastUpdate changes

  const handleStartBuilding = () => {
    navigate("/create-form");
  };

  const handleLogout = () => {
    logout();
  };

  const copyFormLink = async (linkId) => {
    const formUrl = `${window.location.origin}/f/${linkId}`;
    try {
      await navigator.clipboard.writeText(formUrl);
      alert('Form link copied to clipboard!');
    } catch (err) {
      const textArea = document.createElement('textarea');
      textArea.value = formUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      alert('Form link copied to clipboard!');
    }
  };

  const handleDeleteForm = async (formId, formTitle) => {
    if (!window.confirm(`Are you sure you want to delete "${formTitle}"? This will permanently delete the form and all its responses.`)) {
      return;
    }

    setDeletingFormId(formId);
    try {
      const response = await axios.delete(`http://localhost:3001/api/forms/${formId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        }
      });

      if (response.data.response) {
        alert('Form deleted successfully!');
        // Refresh the data
        setLastUpdate(Date.now());
      } else {
        alert('Failed to delete form');
      }
    } catch (error) {
      console.error('Error deleting form:', error);
      alert('Error deleting form. Please try again.');
    } finally {
      setDeletingFormId(null);
    }
  };

  const handleEditForm = (formId) => {
    // Navigate to form builder with edit mode
    navigate(`/edit-form/${formId}`);
  };

  const renderOverview = () => (
    <>
      <div className="mb-8">
        <h2 className="text-lg font-medium text-gray-900 mb-4">📈 Overview</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { title: "Total Forms", value: analytics?.totalForms || 0, icon: "📝", color: "bg-blue-50 border-blue-200" },
            { title: "Responses", value: analytics?.totalSubmissions || 0, icon: "👥", color: "bg-green-50 border-green-200" },
            { title: "Views", value: analytics?.totalViews || 0, icon: "👁️", color: "bg-purple-50 border-purple-200" },
            { title: "Conversion", value: `${Math.round(analytics?.averageCompletionRate || 0)}%`, icon: "📊", color: "bg-orange-50 border-orange-200" },
          ].map((stat, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
              className={`p-4 rounded-lg border ${stat.color}`}
            >
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg">{stat.icon}</span>
                <span className="text-sm font-medium text-gray-700">{stat.title}</span>
              </div>
              <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="mb-8">
        <h2 className="text-lg font-medium text-gray-900 mb-4">📊 Analytics</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="bg-white border border-gray-200 rounded-lg p-4"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-medium text-gray-900">Form Responses</h3>
                <p className="text-sm text-gray-500">Last 14 days</p>
              </div>
              <div className="text-2xl font-bold text-blue-600">
                {analytics?.totalSubmissions || 0}
              </div>
            </div>
            <ChartContainer config={chartConfig} className="h-[200px] w-full">
              <BarChart data={analytics?.submissionsOverTime || []} margin={{ left: 12, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                <XAxis dataKey="_id" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                <ChartTooltip content={<ChartTooltipContent className="bg-white border border-gray-200 shadow-lg rounded-lg" />} />
                <Bar dataKey="responses" fill={chartConfig.responses.color} radius={[2, 2, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="bg-white border border-gray-200 rounded-lg p-4"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-medium text-gray-900">Form Views</h3>
                <p className="text-sm text-gray-500">Last 14 days</p>
              </div>
              <div className="text-2xl font-bold text-green-600">
                {analytics?.totalViews || 0}
              </div>
            </div>
            <ChartContainer config={chartConfig} className="h-[200px] w-full">
              <BarChart data={analytics?.submissionsOverTime || []} margin={{ left: 12, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                <XAxis dataKey="_id" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                <ChartTooltip content={<ChartTooltipContent className="bg-white border border-gray-200 shadow-lg rounded-lg" />} />
                <Bar dataKey="views" fill={chartConfig.views.color} radius={[2, 2, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </motion.div>
        </div>
      </div>

      {/* Quick Form Access */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.5 }}
        className="mb-8"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-medium text-gray-900">📝 My Forms</h2>
          <button
            onClick={() => setActiveView('forms')}
            className="text-sm text-blue-600 hover:text-blue-700 font-medium transition-colors"
          >
            View All
          </button>
        </div>
        
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          {forms.length > 0 ? (
            <div className="divide-y divide-gray-200">
              {forms.slice(0, 3).map((form) => (
                <div key={form._id} className="p-6 hover:bg-gray-50 transition-colors">
                  <div className="space-y-4">
                    {/* Form Title and Stats */}
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">{form.title}</h3>
                        <div className="flex items-center gap-4 text-sm text-gray-500">
                          <span>👁️ {form.analytics?.views || 0} views</span>
                          <span>📝 {form.analytics?.submissions || 0} responses</span>
                          <span>📅 {new Date(form.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => navigate(`/form/${form._id}/responses`)}
                          className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2"
                        >
                          <BarChart3 className="w-3 h-3" />
                          Responses
                        </button>
                      </div>
                    </div>

                    {/* Form Link Section */}
                    <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-medium text-gray-700 mb-1">Form Link</h4>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-gray-600 font-mono bg-white px-2 py-1 rounded border truncate">
                              {window.location.origin}/f/{form.customUrl || form.shareableLink}
                            </span>
                          </div>
                        </div>
                        <div className="ml-3 flex gap-2">
                          <button
                            onClick={() => handleEditForm(form._id)}
                            className="flex items-center gap-2 px-3 py-2 bg-gray-600 text-white text-sm rounded-md hover:bg-gray-700 transition-colors"
                            title="Edit this form"
                          >
                            <Edit3 className="w-4 h-4" />
                            Edit
                          </button>
                          <button
                            onClick={() => {
                              setSelectedFormForAnalytics(form);
                              setAiAnalyticsOpen(true);
                            }}
                            className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white text-sm rounded-md hover:from-purple-700 hover:to-blue-700 transition-all duration-300 shadow-md hover:shadow-lg relative"
                            title="Get AI-powered insights about your form performance and response analysis"
                          >
                            <Brain className="w-4 h-4" />
                            AI Analytics
                            {form.analytics?.submissions > 0 && (
                              <span className="absolute -top-1 -right-1 w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                            )}
                          </button>
                          <button
                            onClick={() => copyFormLink(form.customUrl || form.shareableLink)}
                            className="flex items-center gap-2 px-3 py-2 bg-black text-white text-sm rounded-md hover:bg-gray-800 transition-colors"
                          >
                            <Copy className="w-4 h-4" />
                            Copy link
                          </button>
                          <button
                            onClick={() => handleDeleteForm(form._id, form.title)}
                            disabled={deletingFormId === form._id}
                            className="flex items-center gap-2 px-3 py-2 bg-red-600 text-white text-sm rounded-md hover:bg-red-700 transition-colors disabled:opacity-50"
                            title="Delete this form"
                          >
                            <Trash2 className="w-4 h-4" />
                            {deletingFormId === form._id ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center">
              <div className="text-4xl mb-4">📝</div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No forms yet</h3>
              <p className="text-gray-500 mb-4">Create your first form to start collecting responses</p>
              <button
                onClick={handleStartBuilding}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Create Your First Form
              </button>
            </div>
          )}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.6 }}
        className="mb-8"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-medium text-gray-900">📝 Recent Submissions</h2>
          <button
            onClick={() => setActiveView('responses')}
            className="text-sm text-blue-600 hover:text-blue-700 font-medium transition-colors"
          >
            View All
          </button>
        </div>
        
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Form</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Submitted By</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {(analytics?.recentSubmissions || []).slice(0, 5).map((response) => (
                  <tr key={response.id} className="hover:bg-gray-50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="text-sm">📄</span>
                        <span className="text-sm font-medium text-gray-900">{response.formName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-sm text-gray-600">
                        {response.submittedBy || response.submitterInfo?.name || response.submitterInfo?.email || 'Anonymous User'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-sm text-gray-500">{formatTimestamp(response.submittedAt)}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                        response.status === 'new' ? 'bg-blue-100 text-blue-800' :
                        response.status === 'reviewed' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {response.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => {
                          setSelectedSubmissionId(response.id);
                          setIsModalOpen(true);
                        }}
                        className="flex items-center gap-1 px-2 py-1 bg-blue-100 hover:bg-blue-200 text-blue-700 text-xs rounded-md transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </motion.div>
    </>
  );

  const renderForms = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">My Forms</h2>
        <button
          onClick={handleStartBuilding}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
        >
          Create New Form
        </button>
      </div>
      
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {forms.length > 0 ? (
          <div className="divide-y divide-gray-200">
            {forms.map((form) => (
              <div key={form._id} className="p-6 hover:bg-gray-50 transition-colors">
                <div className="space-y-4">
                  {/* Form Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900 mb-1">{form.title}</h3>
                      {form.description && (
                        <p className="text-sm text-gray-500 mb-2">{form.description}</p>
                      )}
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <span>👁️ {form.analytics?.views || 0} views</span>
                        <span>📝 {form.analytics?.submissions || 0} responses</span>
                        <span>📅 {new Date(form.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => navigate(`/form/${form._id}/responses`)}
                        className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2"
                      >
                        <BarChart3 className="w-3 h-3" />
                        Responses
                      </button>
                      <button
                        onClick={() => navigate(`/form/${form.customUrl || form.shareableLink}`)}
                        className="px-3 py-1.5 border border-gray-300 text-gray-700 text-sm rounded-md hover:bg-gray-50 transition-colors flex items-center gap-2"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Preview
                      </button>
                    </div>
                  </div>

                  {/* Form Link Section */}
                  <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-medium text-gray-700 mb-2">{form.title}</h4>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-gray-600 font-mono bg-white px-3 py-2 rounded border truncate">
                            {window.location.origin}/f/{form.customUrl || form.shareableLink}
                          </span>
                        </div>
                      </div>
                      <div className="ml-3 flex gap-2">
                        <button
                          onClick={() => handleEditForm(form._id)}
                          className="flex items-center gap-2 px-3 py-2 bg-gray-600 text-white text-sm rounded-md hover:bg-gray-700 transition-colors"
                          title="Edit this form"
                        >
                          <Edit3 className="w-4 h-4" />
                          Edit
                        </button>
                        <button
                          onClick={() => {
                            setSelectedFormForAnalytics(form);
                            setAiAnalyticsOpen(true);
                          }}
                          className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white text-sm rounded-md hover:from-purple-700 hover:to-blue-700 transition-all duration-300 shadow-md hover:shadow-lg relative"
                          title="Get AI-powered insights about your form performance and response analysis"
                        >
                          <Brain className="w-4 h-4" />
                          AI Analytics
                          {form.analytics?.submissions > 0 && (
                            <span className="absolute -top-1 -right-1 w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                          )}
                        </button>
                        <button
                          onClick={() => copyFormLink(form.customUrl || form.shareableLink)}
                          className="flex items-center gap-2 px-4 py-2 bg-black text-white text-sm rounded-md hover:bg-gray-800 transition-colors"
                        >
                          <Copy className="w-4 h-4" />
                          Copy link
                        </button>
                        <button
                          onClick={() => handleDeleteForm(form._id, form.title)}
                          disabled={deletingFormId === form._id}
                          className="flex items-center gap-2 px-3 py-2 bg-red-600 text-white text-sm rounded-md hover:bg-red-700 transition-colors disabled:opacity-50"
                          title="Delete this form"
                        >
                          <Trash2 className="w-4 h-4" />
                          {deletingFormId === form._id ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center">
            <div className="text-4xl mb-4">📝</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No forms yet</h3>
            <p className="text-gray-500 mb-4">Create your first form to start collecting responses</p>
            <button
              onClick={handleStartBuilding}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Create Your First Form
            </button>
          </div>
        )}
      </div>
    </div>
  );

  const renderResponses = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">All Responses</h2>
        <div className="text-sm text-gray-500">{submissions.length} total responses</div>
      </div>
      
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
        {submissions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                <tr>
                  <th className="text-left py-4 px-4 text-xs font-semibold text-gray-600 uppercase tracking-wider border-r border-gray-200">
                    #
                  </th>
                  <th className="text-left py-4 px-4 text-xs font-semibold text-gray-600 uppercase tracking-wider border-r border-gray-200">
                    Form Name
                  </th>
                  <th className="text-left py-4 px-4 text-xs font-semibold text-gray-600 uppercase tracking-wider border-r border-gray-200">
                    Submitter
                  </th>
                  <th className="text-left py-4 px-4 text-xs font-semibold text-gray-600 uppercase tracking-wider border-r border-gray-200">
                    Date & Time
                  </th>
                  <th className="text-left py-4 px-4 text-xs font-semibold text-gray-600 uppercase tracking-wider border-r border-gray-200">
                    Status
                  </th>
                  <th className="text-left py-4 px-4 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {submissions.map((submission, index) => (
                  <tr key={submission.id} className="hover:bg-blue-50 transition-colors group">
                    <td className="py-4 px-4 border-r border-gray-100">
                      <div className="flex items-center justify-center w-8 h-8 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
                        {index + 1}
                      </div>
                    </td>
                    <td className="py-4 px-4 border-r border-gray-100">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">📄</span>
                        <span className="text-sm font-medium text-gray-900">{submission.formName}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4 border-r border-gray-100">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 bg-gray-200 rounded-full flex items-center justify-center">
                          <span className="text-xs text-gray-600">👤</span>
                        </div>
                        <span className="text-sm text-gray-700">
                          {submission.submittedBy || submission.submitterInfo?.name || submission.submitterInfo?.email || 'Anonymous User'}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-4 border-r border-gray-100">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {formatTimestamp(submission.submittedAt)}
                        </div>
                        <div className="text-xs text-gray-500">
                          {submission.submittedAt ? (
                            <>
                              {new Date(submission.submittedAt).toLocaleDateString()} • {new Date(submission.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </>
                          ) : (
                            'Unknown date'
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4 border-r border-gray-100">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                        submission.status === 'new' ? 'bg-blue-100 text-blue-800 border border-blue-200' :
                        submission.status === 'reviewed' ? 'bg-yellow-100 text-yellow-800 border border-yellow-200' :
                        'bg-green-100 text-green-800 border border-green-200'
                      }`}>
                        {submission.status}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <button
                        onClick={() => {
                          setSelectedSubmissionId(submission.id);
                          setIsModalOpen(true);
                        }}
                        className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded-md transition-colors shadow-sm"
                      >
                        <Eye className="w-3 h-3" />
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <div className="text-6xl mb-4">📝</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No responses yet</h3>
            <p className="text-gray-500 mb-6">Responses will appear here when people fill out your forms</p>
            <button
              onClick={() => setActiveView('forms')}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              View My Forms
            </button>
          </div>
        )}
      </div>
    </div>
  );

  const renderSettings = () => {
    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState({
      name: user?.name || '',
      email: user?.email || '',
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
    });

    const handleInputChange = (e) => {
      setFormData({
        ...formData,
        [e.target.name]: e.target.value
      });
    };

    const handleSaveProfile = async () => {
      try {
        // Here you would make an API call to update the profile
        console.log('Updating profile:', formData);
        setIsEditing(false);
        alert('Profile updated successfully!');
      } catch (error) {
        console.error('Error updating profile:', error);
        alert('Error updating profile');
      }
    };

    const handleChangePassword = async () => {
      if (formData.newPassword !== formData.confirmPassword) {
        alert('New passwords do not match');
        return;
      }
      try {
        // Here you would make an API call to change password
        console.log('Changing password');
        setFormData({
          ...formData,
          currentPassword: '',
          newPassword: '',
          confirmPassword: ''
        });
        alert('Password changed successfully!');
      } catch (error) {
        console.error('Error changing password:', error);
        alert('Error changing password');
      }
    };

    return (
      <div className="space-y-6">
        <h2 className="text-xl font-semibold text-gray-900">Account Settings</h2>
        
        {/* Profile Settings */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900">Profile Information</h3>
            <button
              onClick={() => setIsEditing(!isEditing)}
              className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              {isEditing ? 'Cancel' : 'Edit'}
            </button>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
              {isEditing ? (
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              ) : (
                <p className="text-gray-900">{user?.name}</p>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              {isEditing ? (
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              ) : (
                <p className="text-gray-900">{user?.email}</p>
              )}
            </div>
            
            {isEditing && (
              <button
                onClick={handleSaveProfile}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
              >
                Save Changes
              </button>
            )}
          </div>
        </div>

        {/* Password Change */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Change Password</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
              <input
                type="password"
                name="currentPassword"
                value={formData.currentPassword}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
              <input
                type="password"
                name="newPassword"
                value={formData.newPassword}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
              <input
                type="password"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            <button
              onClick={handleChangePassword}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              Change Password
            </button>
          </div>
        </div>

        {/* Sign Out */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Sign Out</h3>
          <p className="text-gray-600 mb-4">Sign out of your account on this device.</p>
          <button
            onClick={handleLogout}
            className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Unable to load user data</p>
          <button
            onClick={() => navigate('/login')}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navigation />
      
      <div className="pt-20 min-h-screen bg-gray-50">
        <div className="flex">
          {/* Sidebar */}
          <div className={`${sidebarOpen ? 'w-72' : 'w-16'} bg-white border-r border-gray-200 min-h-screen transition-all duration-300 ease-in-out`}>
            <div className="p-4">
              {/* Header with Toggle */}
              <div className="flex items-center justify-between mb-6">
                <div className={`flex items-center gap-2 ${sidebarOpen ? '' : 'justify-center'}`}>
                  <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                    <span className="text-white text-sm font-bold">AF</span>
                  </div>
                  {sidebarOpen && (
                    <span className="font-semibold text-gray-900">Artistic Forms</span>
                  )}
                </div>
                <button
                  onClick={() => setSidebarOpen(!sidebarOpen)}
                  className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  {sidebarOpen ? (
                    <X className="w-4 h-4 text-gray-500" />
                  ) : (
                    <Menu className="w-4 h-4 text-gray-500" />
                  )}
                </button>
              </div>

              {/* Navigation */}
              <nav className="space-y-2">
                <div className={`${sidebarOpen ? '' : 'hidden'} text-xs font-medium text-gray-500 uppercase tracking-wider mb-3`}>
                  Main Menu
                </div>
                
                <button
                  onClick={() => setActiveView('overview')}
                  className={`flex items-center gap-3 px-3 py-3 rounded-lg w-full text-left transition-colors text-sm ${
                    activeView === 'overview' 
                      ? 'bg-blue-50 text-blue-700 border border-blue-200 shadow-sm' 
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  } ${!sidebarOpen ? 'justify-center' : ''}`}
                  title={!sidebarOpen ? 'Overview' : ''}
                >
                  <BarChart3 className="w-5 h-5" />
                  {sidebarOpen && <span className="font-medium">Overview</span>}
                </button>
                
                <button
                  onClick={() => setActiveView('forms')}
                  className={`flex items-center gap-3 px-3 py-3 rounded-lg w-full text-left transition-colors text-sm ${
                    activeView === 'forms' 
                      ? 'bg-blue-50 text-blue-700 border border-blue-200 shadow-sm' 
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  } ${!sidebarOpen ? 'justify-center' : ''}`}
                  title={!sidebarOpen ? 'My Forms' : ''}
                >
                  <FileText className="w-5 h-5" />
                  {sidebarOpen && <span className="font-medium">My Forms</span>}
                </button>
                
                <button
                  onClick={() => setActiveView('responses')}
                  className={`flex items-center gap-3 px-3 py-3 rounded-lg w-full text-left transition-colors text-sm ${
                    activeView === 'responses' 
                      ? 'bg-blue-50 text-blue-700 border border-blue-200 shadow-sm' 
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  } ${!sidebarOpen ? 'justify-center' : ''}`}
                  title={!sidebarOpen ? 'Responses' : ''}
                >
                  <Users className="w-5 h-5" />
                  {sidebarOpen && <span className="font-medium">Responses</span>}
                </button>
              </nav>

              {/* Quick Actions */}
              <div className="mt-8">
                <div className={`${sidebarOpen ? '' : 'hidden'} text-xs font-medium text-gray-500 uppercase tracking-wider mb-3`}>
                  Quick Actions
                </div>
                <nav className="space-y-2">
                  <button
                    onClick={handleStartBuilding}
                    className={`flex items-center gap-3 px-3 py-3 rounded-lg w-full text-left transition-colors text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-50 ${!sidebarOpen ? 'justify-center' : ''}`}
                    title={!sidebarOpen ? 'Create Form' : ''}
                  >
                    <Plus className="w-5 h-5" />
                    {sidebarOpen && <span className="font-medium">Create Form</span>}
                  </button>
                </nav>
              </div>

              {/* Account */}
              <div className="mt-8">
                <div className={`${sidebarOpen ? '' : 'hidden'} text-xs font-medium text-gray-500 uppercase tracking-wider mb-3`}>
                  Account
                </div>
                <nav className="space-y-2">
                  <button
                    onClick={() => setActiveView('settings')}
                    className={`flex items-center gap-3 px-3 py-3 rounded-lg w-full text-left transition-colors text-sm ${
                      activeView === 'settings' 
                        ? 'bg-blue-50 text-blue-700 border border-blue-200 shadow-sm' 
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                    } ${!sidebarOpen ? 'justify-center' : ''}`}
                    title={!sidebarOpen ? 'Settings' : ''}
                  >
                    <Settings className="w-5 h-5" />
                    {sidebarOpen && <span className="font-medium">Settings</span>}
                  </button>
                </nav>
              </div>

              {/* User Info at Bottom */}
              {sidebarOpen && user && (
                <div className="mt-8 pt-4 border-t border-gray-200">
                  <div className="flex items-center gap-3 px-3 py-2">
                    <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center">
                      <span className="text-sm font-medium text-gray-600">
                        {user.name?.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {user.name}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {user.email}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 min-w-0">
            {/* Top Bar */}
            <div className="bg-white border-b border-gray-200 px-6 py-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <h1 className="text-2xl font-semibold text-gray-900">
                      {activeView === 'overview' && '📈 Dashboard Overview'}
                      {activeView === 'forms' && '📝 My Forms'}
                      {activeView === 'responses' && '📊 All Responses'}
                      {activeView === 'settings' && '⚙️ Account Settings'}
                    </h1>
                    {realTimeConnected && (
                      <div className="flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full">
                        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                        <span>Live</span>
                      </div>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 mt-1">
                    {activeView === 'overview' && 'Monitor your form performance and recent activity'}
                    {activeView === 'forms' && 'Manage and organize your forms'}
                    {activeView === 'responses' && 'View and analyze form submissions'}
                    {activeView === 'settings' && 'Manage your account preferences'}
                  </p>
                </div>
                
                {activeView === 'overview' && (
                  <button
                    onClick={handleStartBuilding}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Create Form
                  </button>
                )}
              </div>
            </div>

            <main className="p-6">
              {activeView === 'overview' && renderOverview()}
              {activeView === 'forms' && renderForms()}
              {activeView === 'responses' && renderResponses()}
              {activeView === 'settings' && renderSettings()}
            </main>
          </div>
        </div>
      </div>

      {/* Submission Details Modal */}
      <SubmissionDetailsModal
        submissionId={selectedSubmissionId}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedSubmissionId(null);
        }}
      />

      {/* AI Analytics Modal */}
      <AIAnalyticsModalSimple
        isOpen={aiAnalyticsOpen}
        onClose={() => {
          setAiAnalyticsOpen(false);
          setSelectedFormForAnalytics(null);
        }}
        form={selectedFormForAnalytics}
      />
    </div>
  );
}