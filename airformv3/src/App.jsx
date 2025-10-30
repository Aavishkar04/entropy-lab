import React, { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useParams } from 'react-router-dom'
import FormBuilder from './components/FormBuilder'
import FormPreview from './components/FormPreview'
import { LoginForm } from './components/auth/LoginForm'
import { RegisterForm } from './components/auth/RegisterForm'
import { Dashboard } from './components/Dashboard'
import ProtectedRoute from './components/ProtectedRoute'
import FormView from './components/FormView'
import FormResponsesView from './components/FormResponsesView'
import DetailedAnalyticsPage from './components/DetailedAnalyticsPage'
import { setupAxiosInterceptors } from './utils/auth'

import { PlaceholdersAndVanishInput } from './components/ui/placeholders-and-vanish-input'
import { generateFormFromPrompt } from './utils/geminiApi'
import { sampleImages } from './data/sampleImages'
import { sampleVideos } from './data/sampleVideos'
import Navigation from './components/Navigation'

// Form Builder Wrapper Component
function FormBuilderApp({ editMode = false }) {
  const { formId } = useParams();
  const [mode, setMode] = useState('builder') // 'builder', 'preview', or 'processing'
  const [searchQuery, setSearchQuery] = useState('')
  const [showBuilder, setShowBuilder] = useState(editMode) // Show builder immediately in edit mode
  const [formConfig, setFormConfig] = useState({
    backgroundMedia: null,
    selectedMediaData: null,
    questions: [],
    title: '',
    description: '',
    requireName: true,
    requireEmail: false,
    showTitle: true,
    showDescription: true
  })
  const [loading, setLoading] = useState(editMode)

  // Load existing form data in edit mode
  useEffect(() => {
    if (editMode && formId) {
      loadFormData();
    }
  }, [editMode, formId]);

  const loadFormData = async () => {
    try {
      const response = await fetch(`http://localhost:3001/api/forms/${formId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.response) {
          const form = data.form;
          setFormConfig({
            backgroundMedia: form.backgroundMedia?.url || null,
            selectedMediaData: form.backgroundMedia || null,
            questions: form.questions || [],
            title: form.title || '',
            description: form.description || '',
            requireName: form.settings?.requireName !== false,
            requireEmail: form.settings?.requireEmail === true,
            showTitle: form.settings?.showTitle !== false,
            showDescription: form.settings?.showDescription !== false
          });
        }
      }
    } catch (error) {
      console.error('Error loading form data:', error);
      alert('Error loading form data');
    } finally {
      setLoading(false);
    }
  };

  const handleFormUpdate = (config) => {
    setFormConfig(config)
  }

  const handleModeSwitch = (newMode) => {
    setMode(newMode)
  }

  const handleGetStarted = () => {
    setShowBuilder(false) // Reset to show search input
  }

  const handleSearchSubmit = async (e) => {
    e.preventDefault()
    const input = e.target.querySelector('input')
    const query = input?.value || searchQuery
    if (query.trim()) {
      setSearchQuery(query)
      setMode('processing')

      try {
        // Call Gemini API to generate form
        const geminiResponse = await generateFormFromPrompt(query)
        console.log('Gemini API Response:', geminiResponse)

        // Convert Gemini response to our form format
        const generatedQuestions = geminiResponse.fields.map(field => ({
          id: field.id || Date.now() + Math.random(),
          question: field.question,
          type: field.type,
          placeholder: field.placeholder || '',
          options: field.options || []
        }))

        setFormConfig(prev => ({
          ...prev,
          questions: generatedQuestions,
          title: geminiResponse.title,
          description: geminiResponse.description
        }))

        setShowBuilder(true) // Show the full builder interface
        setMode('builder')
      } catch (error) {
        console.error('Error generating form:', error)
        // Show error message instead of fallback
        alert('Failed to generate form using AI. Please try again or create questions manually using the form builder.')
        setMode('builder')
        setShowBuilder(true)
      }
    }
  }



  if (mode === 'preview') {
    return (
      <FormPreview
        formConfig={formConfig}
        onModeSwitch={handleModeSwitch}
      />
    )
  }

  if (mode === 'processing') {
    return (
      <div className="min-h-screen">
        {/* Navigation */}
        <Navigation />

        <div className="pt-20 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-6"></div>
            <h2 className="text-2xl font-semibold text-white mb-2">Creating your form...</h2>
            <p className="text-white/70">Using AI to analyze "{searchQuery}" and generate questions</p>
          </div>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen">
        {/* Navigation */}
        <Navigation />

        <div className="pt-20 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-6"></div>
            <h2 className="text-2xl font-semibold text-white mb-2">Loading form...</h2>
            <p className="text-white/70">Please wait while we load your form data</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <Navigation 
        mode={mode}
        handleModeSwitch={handleModeSwitch}
        handleGetStarted={handleGetStarted}
      />

      {/* Main Content */}
      <div className="pt-20">
        {!showBuilder ? (
          // Show search input initially
          <div className="flex items-center justify-center min-h-[80vh]">
            <div className="w-full max-w-2xl mx-auto px-4">
              <div className="text-center mb-8">
                <h1 className="text-4xl md:text-6xl font-bold text-white mb-4">
                  What would you like to create?
                </h1>
                <p className="text-xl text-white/80 mb-8">
                  Describe your form and we'll help you build it
                </p>
              </div>

              <PlaceholdersAndVanishInput
                placeholders={[
                  "Create a contact form for my website",
                  "Build a survey for customer feedback",
                  "Make a registration form for events",
                  "Design a job application form",
                  "Create a newsletter signup form",
                  "Build a product feedback form"
                ]}
                onChange={(e) => setSearchQuery(e.target.value)}
                onSubmit={handleSearchSubmit}
              />

              <div className="text-center mt-6">
                <p className="text-white/60 text-sm mb-4">Or</p>
                <button
                  onClick={() => setShowBuilder(true)}
                  className="px-6 py-3 bg-white/10 hover:bg-white/20 border border-white/20 text-white rounded-xl font-medium transition-all duration-300 backdrop-blur-sm"
                >
                  Create Yourself
                </button>
              </div>
            </div>
          </div>
        ) : (
          // Show full builder interface after search
          <FormBuilder
            formConfig={formConfig}
            onFormUpdate={handleFormUpdate}
            sampleImages={sampleImages}
            sampleVideos={sampleVideos}
            editMode={editMode}
            formId={formId}
          />
        )}
      </div>
    </div>
  )
}

// Main App Component with Routing
function App() {
  useEffect(() => {
    // Setup Axios interceptors when app loads
    setupAxiosInterceptors();
  }, []);

  return (
    <Router>
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<LoginForm />} />
        <Route path="/register" element={<RegisterForm />} />
        <Route path="/home" element={<FormBuilderApp />} />
        <Route path="/form/:shareableLink" element={<FormView />} />
        <Route path="/f/:shareableLink" element={<FormView />} />

        {/* Protected Routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/create-form"
          element={
            <ProtectedRoute>
              <FormBuilderApp />
            </ProtectedRoute>
          }
        />
        <Route
          path="/edit-form/:formId"
          element={
            <ProtectedRoute>
              <FormBuilderApp editMode={true} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/builder"
          element={
            <ProtectedRoute>
              <FormBuilderApp />
            </ProtectedRoute>
          }
        />
        <Route
          path="/responses"
          element={
            <ProtectedRoute>
              <div className="min-h-screen flex items-center justify-center">
                <h1 className="text-2xl text-white">Responses Page - Coming Soon</h1>
              </div>
            </ProtectedRoute>
          }
        />
        <Route
          path="/form/:formId/responses"
          element={
            <ProtectedRoute>
              <FormResponsesView />
            </ProtectedRoute>
          }
        />
        <Route
          path="/form/:formId/ai-analytics"
          element={
            <ProtectedRoute>
              <DetailedAnalyticsPage />
            </ProtectedRoute>
          }
        />

        {/* Default redirect */}
        <Route path="/" element={<Navigate to="/home" />} />
      </Routes>
    </Router>
  )
}

// Uncomment one of these to test individual pages:

// Test Login Page
// function App() {
//   return <LoginForm />
// }

// Test Register Page  
// function App() {
//   return <RegisterForm />
// }

// Test Dashboard Page
// function App() {
//   return <Dashboard />
// }

// Test Form Builder Page
// function App() {
//   return <FormBuilderApp />
// }

export default App