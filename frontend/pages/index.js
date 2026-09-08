import { useState, useEffect } from 'react';
import axios from 'axios';

export default function Home() {
  const [loginData, setLoginData] = useState({ email: '', password: '' });
  const [registerData, setRegisterData] = useState({
    email: '', 
    username: '', 
    password: '', 
    firstName: '', 
    lastName: ''
  });
  const [isLogin, setIsLogin] = useState(true);
  const [message, setMessage] = useState('');
  const [user, setUser] = useState(null);
  const [currentPage, setCurrentPage] = useState('home');
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [techniques, setTechniques] = useState([]);
  const [filteredTechniques, setFilteredTechniques] = useState([]);
  const [loadingTechniques, setLoadingTechniques] = useState(false);
  const [showAddTechniqueForm, setShowAddTechniqueForm] = useState(false);
  const [selectedTechnique, setSelectedTechnique] = useState(null);
  const [showTechniqueModal, setShowTechniqueModal] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [filters, setFilters] = useState({
    difficulty: 'ALL',
    position: 'ALL',
    trainingType: 'ALL'
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [newTechnique, setNewTechnique] = useState({
    name: '',
    description: '',
    difficulty: 'BEGINNER',
    position: 'CLOSED_GUARD',
    trainingType: 'BOTH',
    bodyTypes: ['AVERAGE'],
    steps: [{ description: '', keyPoints: [], commonMistakes: [] }],
    tags: [],
    videoUrl: '',
    thumbnailUrl: ''
  });

  // Fetch techniques when techniques page or My Game page is accessed
  useEffect(() => {
    if (currentPage === 'techniques' || currentPage === 'my-game') {
      fetchTechniques();
    }
  }, [currentPage]);

  // Filter techniques based on filters and search
  useEffect(() => {
    let filtered = techniques;
    
    // Apply difficulty filter
    if (filters.difficulty !== 'ALL') {
      filtered = filtered.filter(tech => tech.difficulty === filters.difficulty);
    }
    
    // Apply position filter
    if (filters.position !== 'ALL') {
      filtered = filtered.filter(tech => tech.position === filters.position);
    }
    
    // Apply training type filter
    if (filters.trainingType !== 'ALL') {
      filtered = filtered.filter(tech => tech.trainingType === filters.trainingType);
    }
    
    // Apply search query
    if (searchQuery) {
      filtered = filtered.filter(tech => 
        tech.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tech.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (tech.tags && tech.tags.some(tag => 
          (tag.name || tag).toLowerCase().includes(searchQuery.toLowerCase())
        ))
      );
    }
    
    setFilteredTechniques(filtered);
  }, [techniques, filters, searchQuery]);

  // Load favorites from localStorage
  useEffect(() => {
    const savedFavorites = localStorage.getItem('favorites');
    if (savedFavorites) {
      setFavorites(JSON.parse(savedFavorites));
    }
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post('http://localhost:8080/api/auth/login', loginData);
      setMessage('Login successful!');
      setUser(response.data.user);
      localStorage.setItem('token', response.data.token);
    } catch (error) {
      setMessage(error.response?.data?.error || 'Login failed');
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post('http://localhost:8080/api/auth/register', registerData);
      setMessage('Registration successful!');
      setUser(response.data.user);
      localStorage.setItem('token', response.data.token);
    } catch (error) {
      setMessage(error.response?.data?.error || 'Registration failed');
    }
  };

  const handleLogout = () => {
    setUser(null);
    setMessage('');
    localStorage.removeItem('token');
  };

  const fetchTechniques = async () => {
    setLoadingTechniques(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:8080/api/techniques?limit=100', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTechniques(response.data.techniques || response.data || []);
    } catch (error) {
      console.error('Failed to fetch techniques:', error);
      setTechniques([]);
    } finally {
      setLoadingTechniques(false);
    }
  };

  const toggleFavorite = (techniqueId) => {
    const newFavorites = favorites.includes(techniqueId)
      ? favorites.filter(id => id !== techniqueId)
      : [...favorites, techniqueId];
    
    setFavorites(newFavorites);
    localStorage.setItem('favorites', JSON.stringify(newFavorites));
  };

  const openTechniqueModal = (technique) => {
    setSelectedTechnique(technique);
    setShowTechniqueModal(true);
  };

  const handleFilterChange = (filterType, value) => {
    setFilters(prev => ({...prev, [filterType]: value}));
  };

  const clearFilters = () => {
    setFilters({ difficulty: 'ALL', position: 'ALL', trainingType: 'ALL' });
    setSearchQuery('');
  };

  const getTrainingTypeColor = (trainingType) => {
    switch(trainingType) {
      case 'GI_ONLY': return 'bg-blue-100 text-blue-700';
      case 'NOGI_ONLY': return 'bg-red-100 text-red-700';
      case 'BOTH': return 'bg-green-100 text-green-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const getTrainingTypeLabel = (trainingType) => {
    switch(trainingType) {
      case 'GI_ONLY': return 'Gi Only';
      case 'NOGI_ONLY': return 'No-Gi Only';
      case 'BOTH': return 'Gi & No-Gi';
      default: return trainingType;
    }
  };

  // Video URL helpers
  const getVideoEmbedUrl = (url) => {
    if (!url) return null;
    
    // YouTube URL patterns
    const youtubeRegex = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/;
    const youtubeMatch = url.match(youtubeRegex);
    if (youtubeMatch) {
      return `https://www.youtube.com/embed/${youtubeMatch[1]}`;
    }
    
    // Vimeo URL patterns
    const vimeoRegex = /(?:vimeo\.com\/)(\d+)/;
    const vimeoMatch = url.match(vimeoRegex);
    if (vimeoMatch) {
      return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
    }
    
    // If already an embed URL, return as is
    if (url.includes('embed') || url.includes('player')) {
      return url;
    }
    
    // Return original URL if no pattern matches
    return url;
  };

  const getVideoThumbnail = (url) => {
    if (!url) return null;
    
    // YouTube thumbnail
    const youtubeRegex = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/;
    const youtubeMatch = url.match(youtubeRegex);
    if (youtubeMatch) {
      return `https://img.youtube.com/vi/${youtubeMatch[1]}/maxresdefault.jpg`;
    }
    
    // Vimeo thumbnail (would need API call, return placeholder for now)
    const vimeoRegex = /(?:vimeo\.com\/)(\d+)/;
    if (url.match(vimeoRegex)) {
      return '/images/vimeo-placeholder.jpg'; // Placeholder
    }
    
    return null;
  };

  const isValidVideoUrl = (url) => {
    if (!url) return true; // Empty URL is valid (optional field)
    
    const videoPatterns = [
      /^https?:\/\/(www\.)?youtube\.com\/watch\?v=[^&\n?#]+/,
      /^https?:\/\/(www\.)?youtu\.be\/[^&\n?#]+/,
      /^https?:\/\/(www\.)?vimeo\.com\/\d+/,
      /^https?:\/\/player\.vimeo\.com\/video\/\d+/,
      /^https?:\/\/(www\.)?youtube\.com\/embed\/[^&\n?#]+/
    ];
    
    return videoPatterns.some(pattern => pattern.test(url));
  };

  const getTechniqueThumbnail = (technique) => {
    // Use provided thumbnail URL if available
    if (technique.thumbnailUrl) {
      return technique.thumbnailUrl;
    }
    
    // Auto-generate from video URL if available
    if (technique.videoUrl) {
      const autoThumbnail = getVideoThumbnail(technique.videoUrl);
      if (autoThumbnail) {
        return autoThumbnail;
      }
    }
    
    // Default thumbnail - using a data URL since static files aren't served properly in Docker
    return 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIwIiBoZWlnaHQ9IjE4MCIgdmlld0JveD0iMCAwIDMyMCAxODAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJiampHcmFkaWVudCIgeDE9IjAlIiB5MT0iMCUiIHgyPSIxMDAlIiB5Mj0iMTAwJSI+PHN0b3Agb2Zmc2V0PSIwJSIgc3R5bGU9InN0b3AtY29sb3I6IzFlNDBhZjtzdG9wLW9wYWNpdHk6MSIgLz48c3RvcCBvZmZzZXQ9IjEwMCUiIHN0eWxlPSJzdG9wLWNvbG9yOiMzNzMwYTM7c3RvcC1vcGFjaXR5OjEiIC8+PC9saW5lYXJHcmFkaWVudD48cGF0dGVybiBpZD0idGF0YW1pIiBwYXR0ZXJuVW5pdHM9InVzZXJTcGFjZU9uVXNlIiB3aWR0aD0iMjAiIGhlaWdodD0iMjAiPjxyZWN0IHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCIgZmlsbD0iI2YzZjRmNiIvPjxyZWN0IHdpZHRoPSIxOSIgaGVpZ2h0PSIxOSIgZmlsbD0iI2U1ZTdlYiIgeD0iMC41IiB5PSIwLjUiLz48L3BhdHRlcm4+PC9kZWZzPjxyZWN0IHdpZHRoPSIzMjAiIGhlaWdodD0iMTgwIiBmaWxsPSJ1cmwoI3RhdGFtaSkiLz48cmVjdCB3aWR0aD0iMzIwIiBoZWlnaHQ9IjE4MCIgZmlsbD0idXJsKCNiampHcmFkaWVudCkiIG9wYWNpdHk9IjAuOSIvPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDE2MCwgOTApIj48cmVjdCB4PSItMzAiIHk9Ii00MCIgd2lkdGg9IjYwIiBoZWlnaHQ9IjgwIiByeD0iOCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjAuOSIvPjxyZWN0IHg9Ii0zNSIgeT0iMTAiIHdpZHRoPSI3MCIgaGVpZ2h0PSI4IiByeD0iNCIgZmlsbD0iI2ZiYmYyNCIvPjxyZWN0IHg9Ii0zNSIgeT0iMTgiIHdpZHRoPSI3MCIgaGVpZ2h0PSI0IiByeD0iMiIgZmlsbD0iI2Y1OWUwYiIvPjxwYXRoIGQ9Ik0tMjAsLTQwIEwtMTUsLTQ1IEwxNSwtNDUgTDIwLC00MCBMMTUsLTM1IEwtMTUsLTM1IFoiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIwLjgiLz48L2c+PHRleHQgeD0iMTYwIiB5PSIxNTAiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZpbGw9IndoaXRlIiBmb250LWZhbWlseT0iQXJpYWwsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTYiIGZvbnQtd2VpZ2h0PSJib2xkIiBvcGFjaXR5PSIwLjkiPkJKSiBURUNITklRVUU8L3RleHQ+PGNpcmNsZSBjeD0iMjgwIiBjeT0iNDAiIHI9IjMwIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMC4xIi8+PGNpcmNsZSBjeD0iNDAiIGN5PSIxNDAiIHI9IjI1IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMC4xIi8+PC9zdmc+';
  };

  const isJudoTechnique = (technique) => {
    const judoIndicators = ['judo', 'throw', 'osoto', 'uchi', 'seoi', 'harai', 'kouchi', 'ouchi'];
    return judoIndicators.some(indicator => 
      technique.name.toLowerCase().includes(indicator) ||
      technique.description.toLowerCase().includes(indicator) ||
      (technique.tags && technique.tags.some(tag => 
        (tag.name || tag).toLowerCase().includes(indicator)
      ))
    );
  };

  const isWrestlingTechnique = (technique) => {
    const wrestlingIndicators = ['wrestling', 'takedown', 'single leg', 'double leg', 'sprawl', 'underhook', 'arm drag'];
    return wrestlingIndicators.some(indicator => 
      technique.name.toLowerCase().includes(indicator) ||
      technique.description.toLowerCase().includes(indicator) ||
      (technique.tags && technique.tags.some(tag => 
        (tag.name || tag).toLowerCase().includes(indicator)
      ))
    );
  };

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddTechnique = async (e) => {
    e.preventDefault();
    
    // Check if user is logged in
    if (!user) {
      setMessage('Please log in to add techniques');
      return;
    }
    
    // Validate required fields
    if (!newTechnique.name.trim()) {
      setMessage('Please enter a technique name');
      return;
    }
    
    if (!newTechnique.description.trim()) {
      setMessage('Please enter a technique description');
      return;
    }
    
    if (newTechnique.steps.some(step => !step.description.trim())) {
      setMessage('Please fill in all step descriptions');
      return;
    }
    
    // Validate video URL if provided
    if (newTechnique.videoUrl && !isValidVideoUrl(newTechnique.videoUrl)) {
      setMessage('Please provide a valid YouTube or Vimeo URL');
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      const token = localStorage.getItem('token');
      
      if (!token) {
        setMessage('Authentication required. Please log in again.');
        setIsSubmitting(false);
        return;
      }
      
      // Auto-generate thumbnail if video URL is provided but thumbnail URL is not
      const techniqueData = { ...newTechnique };
      if (techniqueData.videoUrl && !techniqueData.thumbnailUrl) {
        const autoThumbnail = getVideoThumbnail(techniqueData.videoUrl);
        if (autoThumbnail) {
          techniqueData.thumbnailUrl = autoThumbnail;
        }
      }
      
      console.log('Submitting technique data:', techniqueData);
      
      const response = await axios.post('http://localhost:8080/api/techniques', techniqueData, {
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log('Technique created successfully:', response.data);
      
      setMessage('Technique added successfully!');
      setShowAddTechniqueForm(false);
      setNewTechnique({
        name: '',
        description: '',
        difficulty: 'BEGINNER',
        position: 'CLOSED_GUARD',
        trainingType: 'BOTH',
        bodyTypes: ['AVERAGE'],
        steps: [{ description: '', keyPoints: [], commonMistakes: [] }],
        tags: [],
        videoUrl: '',
        thumbnailUrl: ''
      });
      
      // Refresh the techniques list
      fetchTechniques();
      
      // Clear message after 3 seconds
      setTimeout(() => setMessage(''), 3000);
      
    } catch (error) {
      console.error('Error adding technique:', error);
      
      if (error.response?.status === 401) {
        setMessage('Authentication expired. Please log in again.');
        setUser(null);
        localStorage.removeItem('token');
      } else if (error.response?.data?.details) {
        // Handle validation errors
        const details = error.response.data.details;
        const firstError = details[0];
        setMessage(`Validation error: ${firstError.msg} for field '${firstError.path}'`);
      } else {
        setMessage(error.response?.data?.error || 'Failed to add technique. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderHomePage = () => (
    <div>
      <div className="text-center py-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">Welcome to BJJ Brain</h1>
        <p className="text-xl text-gray-600 mb-8">Your Ultimate Brazilian Jiu-Jitsu Knowledge Platform</p>
        
        <div className="max-w-4xl mx-auto mb-12">
          <p className="text-lg text-gray-700 mb-8">
            BJJ Brain is a comprehensive platform designed to revolutionize how martial artists learn, practice, and master Brazilian Jiu-Jitsu, Judo, and Wrestling techniques. 
            Our innovative approach combines traditional technique learning with cutting-edge technology to create an immersive training experience.
          </p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
        <div className="bg-white rounded-lg shadow-lg p-8 text-center">
          <div className="mb-6">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
              <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </div>
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-4">Technique Library</h3>
          <p className="text-gray-600">
            Build your comprehensive technique library with detailed instructions, variations, and progressions for BJJ, Judo, and Wrestling moves.
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-8 text-center">
          <div className="mb-6">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-4">BJJ Chess Game</h3>
          <p className="text-gray-600">
            Experience strategic martial arts gameplay where you make tactical decisions against AI opponents of varying skill levels.
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-8 text-center">
          <div className="mb-6">
            <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto">
              <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
              </svg>
            </div>
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-4">3D Mind Map</h3>
          <p className="text-gray-600">
            Visualize technique connections and flows in an interactive 3D environment to understand the deeper relationships between moves.
          </p>
        </div>
      </div>

      <div className="bg-gradient-to-r from-gray-900 to-gray-700 rounded-lg p-12 text-center text-white">
        <h2 className="text-3xl font-bold mb-6">Master the Art of Grappling</h2>
        <p className="text-xl mb-8 opacity-90">
          Whether you're training in Brazilian Jiu-Jitsu, Judo, or Wrestling, BJJ Brain provides the tools and insights you need to elevate your game.
        </p>
        <div className="flex justify-center space-x-8 text-6xl mb-8">
          <span title="Brazilian Jiu-Jitsu">🥋</span>
          <span title="Judo">🥋</span>
          <span title="Wrestling">🤼</span>
        </div>
        <button 
          onClick={() => setCurrentPage('techniques')}
          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-8 rounded-lg transition duration-200"
        >
          Start Building Your Technique Library
        </button>
      </div>
    </div>
  );

  const renderTechniquesPage = () => {
    return (
      <div>
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">BJJ Techniques</h1>
            <p className="text-gray-600 mt-1">
              Showing {filteredTechniques.length} of {techniques.length} techniques
            </p>
          </div>
          <button 
            onClick={() => setShowAddTechniqueForm(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition duration-200"
          >
            + Add Technique
          </button>
        </div>

        {/* Search and Filters */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Search */}
            <div className="lg:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
              <input
                type="text"
                placeholder="Search techniques..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Difficulty Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Difficulty</label>
              <select
                value={filters.difficulty}
                onChange={(e) => handleFilterChange('difficulty', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">All Levels</option>
                <option value="FUNDAMENTAL">Fundamental</option>
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
                <option value="EXPERT">Expert</option>
              </select>
            </div>

            {/* Position Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Position</label>
              <select
                value={filters.position}
                onChange={(e) => handleFilterChange('position', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">All Positions</option>
                <option value="STANDING">Standing</option>
                <option value="CLOSED_GUARD">Closed Guard</option>
                <option value="OPEN_GUARD">Open Guard</option>
                <option value="HALF_GUARD">Half Guard</option>
                <option value="SIDE_CONTROL">Side Control</option>
                <option value="MOUNT">Mount</option>
                <option value="BACK_CONTROL">Back Control</option>
                <option value="TAKEDOWN">Takedown</option>
                <option value="SUBMISSION">Submission</option>
                <option value="ESCAPE">Escape</option>
                <option value="SWEEP">Sweep</option>
                <option value="COUNTER">Counter</option>
                <option value="GUARD_PASS">Guard Pass</option>
              </select>
            </div>

            {/* Training Type Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Training Type</label>
              <select
                value={filters.trainingType}
                onChange={(e) => handleFilterChange('trainingType', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">All Types</option>
                <option value="BOTH">Gi & No-Gi</option>
                <option value="GI_ONLY">Gi Only</option>
                <option value="NOGI_ONLY">No-Gi Only</option>
              </select>
            </div>
          </div>
          
          {/* Clear Filters */}
          <div className="mt-4 flex justify-between items-center">
            <button
              onClick={clearFilters}
              className="text-blue-600 hover:text-blue-800 text-sm font-medium"
            >
              Clear Filters
            </button>
            <div className="text-sm text-gray-500">
              {(filters.difficulty !== 'ALL' || filters.position !== 'ALL' || filters.trainingType !== 'ALL' || searchQuery) && 
                'Filters active'
              }
            </div>
          </div>
        </div>

        {loadingTechniques ? (
          <div className="bg-white shadow rounded-lg p-6">
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-500">Loading techniques...</p>
            </div>
          </div>
        ) : filteredTechniques.length === 0 ? (
          <div className="bg-white shadow rounded-lg p-6">
            <div className="text-center py-12">
              <div className="mb-4">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
                  <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                {techniques.length === 0 ? 'No techniques yet' : 'No techniques match your filters'}
              </h3>
              <p className="text-gray-500 mb-4">
                {techniques.length === 0 
                  ? 'Start building your technique library by adding your first technique.'
                  : 'Try adjusting your search criteria or clearing the filters.'
                }
              </p>
              <button 
                onClick={techniques.length === 0 ? () => setShowAddTechniqueForm(true) : clearFilters}
                className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 transition duration-200"
              >
                {techniques.length === 0 ? 'Add Your First Technique' : 'Clear Filters'}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTechniques.map((technique) => (
              <div 
                key={technique.id} 
                className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-200 cursor-pointer overflow-hidden"
                onClick={() => openTechniqueModal(technique)}
              >
                {/* Thumbnail */}
                <div className="relative h-48 bg-gray-200">
                  <img 
                    src={getTechniqueThumbnail(technique)}
                    alt={technique.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIwIiBoZWlnaHQ9IjE4MCIgdmlld0JveD0iMCAwIDMyMCAxODAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJiampHcmFkaWVudCIgeDE9IjAlIiB5MT0iMCUiIHgyPSIxMDAlIiB5Mj0iMTAwJSI+PHN0b3Agb2Zmc2V0PSIwJSIgc3R5bGU9InN0b3AtY29sb3I6IzFlNDBhZjtzdG9wLW9wYWNpdHk6MSIgLz48c3RvcCBvZmZzZXQ9IjEwMCUiIHN0eWxlPSJzdG9wLWNvbG9yOiMzNzMwYTM7c3RvcC1vcGFjaXR5OjEiIC8+PC9saW5lYXJHcmFkaWVudD48cGF0dGVybiBpZD0idGF0YW1pIiBwYXR0ZXJuVW5pdHM9InVzZXJTcGFjZU9uVXNlIiB3aWR0aD0iMjAiIGhlaWdodD0iMjAiPjxyZWN0IHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCIgZmlsbD0iI2YzZjRmNiIvPjxyZWN0IHdpZHRoPSIxOSIgaGVpZ2h0PSIxOSIgZmlsbD0iI2U1ZTdlYiIgeD0iMC41IiB5PSIwLjUiLz48L3BhdHRlcm4+PC9kZWZzPjxyZWN0IHdpZHRoPSIzMjAiIGhlaWdodD0iMTgwIiBmaWxsPSJ1cmwoI3RhdGFtaSkiLz48cmVjdCB3aWR0aD0iMzIwIiBoZWlnaHQ9IjE4MCIgZmlsbD0idXJsKCNiampHcmFkaWVudCkiIG9wYWNpdHk9IjAuOSIvPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDE2MCwgOTApIj48cmVjdCB4PSItMzAiIHk9Ii00MCIgd2lkdGg9IjYwIiBoZWlnaHQ9IjgwIiByeD0iOCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjAuOSIvPjxyZWN0IHg9Ii0zNSIgeT0iMTAiIHdpZHRoPSI3MCIgaGVpZ2h0PSI4IiByeD0iNCIgZmlsbD0iI2ZiYmYyNCIvPjxyZWN0IHg9Ii0zNSIgeT0iMTgiIHdpZHRoPSI3MCIgaGVpZ2h0PSI0IiByeD0iMiIgZmlsbD0iI2Y1OWUwYiIvPjxwYXRoIGQ9Ik0tMjAsLTQwIEwtMTUsLTQ1IEwxNSwtNDUgTDIwLC00MCBMMTUsLTM1IEwtMTUsLTM1IFoiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIwLjgiLz48L2c+PHRleHQgeD0iMTYwIiB5PSIxNTAiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZpbGw9IndoaXRlIiBmb250LWZhbWlseT0iQXJpYWwsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTYiIGZvbnQtd2VpZ2h0PSJib2xkIiBvcGFjaXR5PSIwLjkiPkJKSiBURUNITklRVUU8L3RleHQ+PGNpcmNsZSBjeD0iMjgwIiBjeT0iNDAiIHI9IjMwIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMC4xIi8+PGNpcmNsZSBjeD0iNDAiIGN5PSIxNDAiIHI9IjI1IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMC4xIi8+PC9zdmc+';
                    }}
                  />
                  {technique.videoUrl && (
                    <div className="absolute top-2 left-2 bg-black bg-opacity-70 text-white px-2 py-1 rounded text-xs flex items-center">
                      <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z"/>
                      </svg>
                      Video
                    </div>
                  )}
                  <div className="absolute top-2 right-2 flex space-x-1">
                    {technique.videoUrl && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          window.open(technique.videoUrl, '_blank');
                        }}
                        className="p-1 bg-white bg-opacity-90 rounded-full text-blue-500 hover:text-blue-600 hover:bg-white transition-colors duration-200"
                        title="Watch video"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(technique.id);
                      }}
                      className={`p-1 bg-white bg-opacity-90 rounded-full transition-colors duration-200 ${
                        favorites.includes(technique.id)
                          ? 'text-red-500 hover:text-red-600'
                          : 'text-gray-300 hover:text-red-500'
                      }`}
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                      </svg>
                    </button>
                  </div>
                </div>
                <div className="p-6">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="text-lg font-semibold text-gray-900 flex-1">{technique.name}</h3>
                  </div>
                  
                  {technique.description && (
                    <p className="text-gray-600 text-sm mb-4 line-clamp-3">
                      {technique.description.length > 150 
                        ? `${technique.description.substring(0, 150)}...` 
                        : technique.description}
                    </p>
                  )}

                  <div className="flex flex-col space-y-2 mb-4">
                    {technique.position && (
                      <div className="text-sm">
                        <span className="font-medium text-gray-700">Position:</span>
                        <span className="ml-2 text-gray-600">{technique.position}</span>
                      </div>
                    )}
                    
                    {technique.difficulty && (
                      <div className="text-sm">
                        <span className="font-medium text-gray-700">Difficulty:</span>
                        <span className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${
                          technique.difficulty === 'FUNDAMENTAL' ? 'bg-gray-100 text-gray-700' :
                          technique.difficulty === 'BEGINNER' ? 'bg-green-100 text-green-700' :
                          technique.difficulty === 'INTERMEDIATE' ? 'bg-yellow-100 text-yellow-700' :
                          technique.difficulty === 'ADVANCED' ? 'bg-orange-100 text-orange-700' :
                          'bg-red-100 text-red-700'
                        }`}>
                          {technique.difficulty}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 mb-3">
                    {/* Training type tag */}
                    {technique.trainingType && (
                      <span className={`px-2 py-1 text-xs rounded-md ${getTrainingTypeColor(technique.trainingType)}`}>
                        {getTrainingTypeLabel(technique.trainingType)}
                      </span>
                    )}
                    
                    {/* Art type tags */}
                    {isJudoTechnique(technique) && (
                      <span className="px-2 py-1 bg-orange-100 text-orange-700 text-xs rounded-md">
                        Judo
                      </span>
                    )}
                    {isWrestlingTechnique(technique) && (
                      <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded-md">
                        Wrestling
                      </span>
                    )}
                    
                    {/* Position tag */}
                    {technique.position && (
                      <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-md">
                        {technique.position.toLowerCase().replace('_', ' ')}
                      </span>
                    )}
                    
                    {/* API tags */}
                    {technique.tags && technique.tags.length > 0 && 
                      technique.tags.slice(0, 3).map((tag, index) => (
                        <span key={index} className="px-2 py-1 bg-gray-200 text-gray-700 text-xs rounded-md">
                          {tag.name || tag}
                        </span>
                      ))
                    }
                    
                    {/* Show more tags indicator */}
                    {technique.tags && technique.tags.length > 3 && (
                      <span className="px-2 py-1 bg-gray-100 text-gray-500 text-xs rounded-md">
                        +{technique.tags.length - 3} more
                      </span>
                    )}
                  </div>
                  
                  {/* Click indicator */}
                  <div className="text-center">
                    <span className="text-xs text-blue-600 font-medium">Click for details</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}


        {/* Add Technique Modal */}
        {showAddTechniqueForm && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-10 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-2/3 xl:w-1/2 shadow-lg rounded-md bg-white">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold text-gray-900">Add New Technique</h2>
                <button 
                  onClick={() => setShowAddTechniqueForm(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <form onSubmit={handleAddTechnique} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                    <input
                      type="text"
                      required
                      value={newTechnique.name}
                      onChange={(e) => setNewTechnique({...newTechnique, name: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="e.g., Rear Naked Choke"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Difficulty</label>
                    <select
                      value={newTechnique.difficulty}
                      onChange={(e) => setNewTechnique({...newTechnique, difficulty: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="FUNDAMENTAL">Fundamental</option>
                      <option value="BEGINNER">Beginner</option>
                      <option value="INTERMEDIATE">Intermediate</option>
                      <option value="ADVANCED">Advanced</option>
                      <option value="EXPERT">Expert</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Position</label>
                    <select
                      value={newTechnique.position}
                      onChange={(e) => setNewTechnique({...newTechnique, position: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="STANDING">Standing</option>
                      <option value="CLINCH">Clinch</option>
                      <option value="TAKEDOWN">Takedown</option>
                      <option value="CLOSED_GUARD">Closed Guard</option>
                      <option value="OPEN_GUARD">Open Guard</option>
                      <option value="HALF_GUARD">Half Guard</option>
                      <option value="BUTTERFLY_GUARD">Butterfly Guard</option>
                      <option value="DE_LA_RIVA">De La Riva</option>
                      <option value="SPIDER_GUARD">Spider Guard</option>
                      <option value="RUBBER_GUARD">Rubber Guard</option>
                      <option value="SIDE_CONTROL">Side Control</option>
                      <option value="MOUNT">Mount</option>
                      <option value="BACK_CONTROL">Back Control</option>
                      <option value="KNEE_ON_BELLY">Knee on Belly</option>
                      <option value="NORTH_SOUTH">North South</option>
                      <option value="TURTLE">Turtle</option>
                      <option value="SCRAMBLE">Scramble</option>
                      <option value="GUARD_PASS">Guard Pass</option>
                      <option value="SWEEP">Sweep</option>
                      <option value="ESCAPE">Escape</option>
                      <option value="SUBMISSION">Submission</option>
                      <option value="COUNTER">Counter</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Training Type</label>
                    <select
                      value={newTechnique.trainingType}
                      onChange={(e) => setNewTechnique({...newTechnique, trainingType: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="BOTH">Both (Gi & No-Gi)</option>
                      <option value="GI_ONLY">Gi Only</option>
                      <option value="NOGI_ONLY">No-Gi Only</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    required
                    value={newTechnique.description}
                    onChange={(e) => setNewTechnique({...newTechnique, description: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows="3"
                    placeholder="Describe the technique, its purpose, and key concepts..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Steps</label>
                  {newTechnique.steps.map((step, index) => (
                    <div key={index} className="mb-3 p-3 border border-gray-200 rounded-md">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium text-gray-700">Step {index + 1}</span>
                        {newTechnique.steps.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const newSteps = newTechnique.steps.filter((_, i) => i !== index);
                              setNewTechnique({...newTechnique, steps: newSteps});
                            }}
                            className="text-red-500 hover:text-red-700 text-sm"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <textarea
                        required
                        value={step.description}
                        onChange={(e) => {
                          const newSteps = [...newTechnique.steps];
                          newSteps[index].description = e.target.value;
                          setNewTechnique({...newTechnique, steps: newSteps});
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        rows="2"
                        placeholder="Describe this step..."
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const newSteps = [...newTechnique.steps, { description: '', keyPoints: [], commonMistakes: [] }];
                      setNewTechnique({...newTechnique, steps: newSteps});
                    }}
                    className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                  >
                    + Add Step
                  </button>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Video URL (optional)</label>
                  <input
                    type="url"
                    value={newTechnique.videoUrl}
                    onChange={(e) => setNewTechnique({...newTechnique, videoUrl: e.target.value})}
                    className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      newTechnique.videoUrl && !isValidVideoUrl(newTechnique.videoUrl)
                        ? 'border-red-300 bg-red-50' 
                        : 'border-gray-300'
                    }`}
                    placeholder="https://youtube.com/watch?v=... or https://vimeo.com/..."
                  />
                  {newTechnique.videoUrl && !isValidVideoUrl(newTechnique.videoUrl) && (
                    <p className="mt-1 text-sm text-red-600">
                      Please enter a valid YouTube or Vimeo URL
                    </p>
                  )}
                  {newTechnique.videoUrl && isValidVideoUrl(newTechnique.videoUrl) && (
                    <div className="mt-2 text-sm text-green-600 flex items-center">
                      <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Valid video URL - thumbnail will be auto-generated
                    </div>
                  )}
                  <div className="mt-1 text-xs text-gray-500">
                    Supported platforms: YouTube, Vimeo. Videos will be embedded directly in the technique view.
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Thumbnail URL (optional)</label>
                  <input
                    type="url"
                    value={newTechnique.thumbnailUrl}
                    onChange={(e) => setNewTechnique({...newTechnique, thumbnailUrl: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="https://example.com/image.jpg"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tags (comma-separated)</label>
                  <input
                    type="text"
                    value={newTechnique.tags.join(', ')}
                    onChange={(e) => {
                      const tags = e.target.value.split(',').map(tag => tag.trim()).filter(tag => tag);
                      setNewTechnique({...newTechnique, tags});
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., choke, submission, back control"
                  />
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowAddTechniqueForm(false)}
                    className="px-4 py-2 text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300 transition duration-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`px-4 py-2 text-white rounded-md transition duration-200 ${
                      isSubmitting 
                        ? 'bg-gray-400 cursor-not-allowed' 
                        : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    {isSubmitting ? 'Adding Technique...' : 'Add Technique'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderBJJChessPage = () => (
    <div>
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">BJJ Chess</h1>
        <div className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-yellow-100 text-yellow-800 mb-6">
          Coming Soon
        </div>
      </div>
      
      <div className="bg-white shadow rounded-lg p-8">
        <div className="text-center mb-8">
          <div className="mb-6">
            <div className="w-24 h-24 bg-gray-800 rounded-full flex items-center justify-center mx-auto">
              <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Strategic BJJ Game</h2>
          <p className="text-lg text-gray-600 mb-6">
            Experience Brazilian Jiu-Jitsu like never before with our chess-like strategic game
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div>
            <h3 className="text-xl font-semibold text-gray-900 mb-4">How It Works</h3>
            <ul className="space-y-3 text-gray-600">
              <li className="flex items-start">
                <span className="text-blue-500 mr-2">•</span>
                Choose your fighter profile (body type, age, experience level)
              </li>
              <li className="flex items-start">
                <span className="text-blue-500 mr-2">•</span>
                Select your opponent's difficulty (beginner, intermediate, advanced)
              </li>
              <li className="flex items-start">
                <span className="text-blue-500 mr-2">•</span>
                Start from standing positions and make strategic decisions
              </li>
              <li className="flex items-start">
                <span className="text-blue-500 mr-2">•</span>
                Choose between engaging or pulling guard
              </li>
              <li className="flex items-start">
                <span className="text-blue-500 mr-2">•</span>
                React to opponent's moves with defensive techniques
              </li>
              <li className="flex items-start">
                <span className="text-blue-500 mr-2">•</span>
                Win by submission (chokes or joint locks)
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xl font-semibold text-gray-900 mb-4">Game Features</h3>
            <ul className="space-y-3 text-gray-600">
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                AI opponents with varying skill levels
              </li>
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                Realistic technique database integration
              </li>
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                Strategic decision making with time pressure
              </li>
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                Detailed position-specific options (underhooks, knee shields, etc.)
              </li>
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                Learn counters and defenses in context
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 text-center">
          <button className="bg-gray-400 text-white px-8 py-3 rounded-md cursor-not-allowed" disabled>
            Coming Soon - In Development
          </button>
        </div>
      </div>
    </div>
  );

  const renderMyGamePage = () => {
    const favoriteTechniques = techniques.filter(tech => favorites.includes(tech.id));
    
    return (
      <div>
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">My Game</h1>
            <p className="text-gray-600 mt-1">
              {favoriteTechniques.length} favorite techniques
            </p>
          </div>
          <button 
            onClick={() => setCurrentPage('techniques')}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition duration-200"
          >
            Browse More Techniques
          </button>
        </div>

        {favoriteTechniques.length === 0 ? (
          <div className="bg-white shadow rounded-lg p-6">
            <div className="text-center py-12">
              <div className="mb-4">
                <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto">
                  <svg className="w-8 h-8 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                  </svg>
                </div>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No favorite techniques yet</h3>
              <p className="text-gray-500 mb-4">Your favorited techniques will appear here to help you focus on your preferred moves.</p>
              <button 
                onClick={() => setCurrentPage('techniques')}
                className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 transition duration-200"
              >
                Browse Techniques
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {favoriteTechniques.map((technique) => (
              <div 
                key={technique.id} 
                className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-200 cursor-pointer overflow-hidden"
                onClick={() => openTechniqueModal(technique)}
              >
                {/* Thumbnail */}
                <div className="relative h-48 bg-gray-200">
                  <img 
                    src={getTechniqueThumbnail(technique)}
                    alt={technique.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIwIiBoZWlnaHQ9IjE4MCIgdmlld0JveD0iMCAwIDMyMCAxODAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJiampHcmFkaWVudCIgeDE9IjAlIiB5MT0iMCUiIHgyPSIxMDAlIiB5Mj0iMTAwJSI+PHN0b3Agb2Zmc2V0PSIwJSIgc3R5bGU9InN0b3AtY29sb3I6IzFlNDBhZjtzdG9wLW9wYWNpdHk6MSIgLz48c3RvcCBvZmZzZXQ9IjEwMCUiIHN0eWxlPSJzdG9wLWNvbG9yOiMzNzMwYTM7c3RvcC1vcGFjaXR5OjEiIC8+PC9saW5lYXJHcmFkaWVudD48cGF0dGVybiBpZD0idGF0YW1pIiBwYXR0ZXJuVW5pdHM9InVzZXJTcGFjZU9uVXNlIiB3aWR0aD0iMjAiIGhlaWdodD0iMjAiPjxyZWN0IHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCIgZmlsbD0iI2YzZjRmNiIvPjxyZWN0IHdpZHRoPSIxOSIgaGVpZ2h0PSIxOSIgZmlsbD0iI2U1ZTdlYiIgeD0iMC41IiB5PSIwLjUiLz48L3BhdHRlcm4+PC9kZWZzPjxyZWN0IHdpZHRoPSIzMjAiIGhlaWdodD0iMTgwIiBmaWxsPSJ1cmwoI3RhdGFtaSkiLz48cmVjdCB3aWR0aD0iMzIwIiBoZWlnaHQ9IjE4MCIgZmlsbD0idXJsKCNiampHcmFkaWVudCkiIG9wYWNpdHk9IjAuOSIvPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDE2MCwgOTApIj48cmVjdCB4PSItMzAiIHk9Ii00MCIgd2lkdGg9IjYwIiBoZWlnaHQ9IjgwIiByeD0iOCIgZmlsbD0id2hpdGUiIG9wYWNpdHk9IjAuOSIvPjxyZWN0IHg9Ii0zNSIgeT0iMTAiIHdpZHRoPSI3MCIgaGVpZ2h0PSI4IiByeD0iNCIgZmlsbD0iI2ZiYmYyNCIvPjxyZWN0IHg9Ii0zNSIgeT0iMTgiIHdpZHRoPSI3MCIgaGVpZ2h0PSI0IiByeD0iMiIgZmlsbD0iI2Y1OWUwYiIvPjxwYXRoIGQ9Ik0tMjAsLTQwIEwtMTUsLTQ1IEwxNSwtNDUgTDIwLC00MCBMMTUsLTM1IEwtMTUsLTM1IFoiIGZpbGw9IndoaXRlIiBvcGFjaXR5PSIwLjgiLz48L2c+PHRleHQgeD0iMTYwIiB5PSIxNTAiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZpbGw9IndoaXRlIiBmb250LWZhbWlseT0iQXJpYWwsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTYiIGZvbnQtd2VpZ2h0PSJib2xkIiBvcGFjaXR5PSIwLjkiPkJKSiBURUNITklRVUU8L3RleHQ+PGNpcmNsZSBjeD0iMjgwIiBjeT0iNDAiIHI9IjMwIiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMC4xIi8+PGNpcmNsZSBjeD0iNDAiIGN5PSIxNDAiIHI9IjI1IiBmaWxsPSJ3aGl0ZSIgb3BhY2l0eT0iMC4xIi8+PC9zdmc+';
                    }}
                  />
                  {technique.videoUrl && (
                    <div className="absolute top-2 left-2 bg-black bg-opacity-70 text-white px-2 py-1 rounded text-xs flex items-center">
                      <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z"/>
                      </svg>
                      Video
                    </div>
                  )}
                  <div className="absolute top-2 right-2 flex space-x-1">
                    {technique.videoUrl && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          window.open(technique.videoUrl, '_blank');
                        }}
                        className="p-1 bg-white bg-opacity-90 rounded-full text-blue-500 hover:text-blue-600 hover:bg-white transition-colors duration-200"
                        title="Watch video"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </button>
                    )}
                    <div className="p-1 bg-white bg-opacity-90 rounded-full text-red-500">
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                      </svg>
                    </div>
                  </div>
                </div>
                <div className="p-6">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="text-lg font-semibold text-gray-900 flex-1">{technique.name}</h3>
                  </div>
                  
                  {technique.description && (
                    <p className="text-gray-600 text-sm mb-4 line-clamp-3">
                      {technique.description.length > 150 
                        ? `${technique.description.substring(0, 150)}...` 
                        : technique.description}
                    </p>
                  )}

                  <div className="flex flex-col space-y-2 mb-4">
                    {technique.position && (
                      <div className="text-sm">
                        <span className="font-medium text-gray-700">Position:</span>
                        <span className="ml-2 text-gray-600">{technique.position}</span>
                      </div>
                    )}
                    
                    {technique.difficulty && (
                      <div className="text-sm">
                        <span className="font-medium text-gray-700">Difficulty:</span>
                        <span className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${
                          technique.difficulty === 'FUNDAMENTAL' ? 'bg-gray-100 text-gray-700' :
                          technique.difficulty === 'BEGINNER' ? 'bg-green-100 text-green-700' :
                          technique.difficulty === 'INTERMEDIATE' ? 'bg-yellow-100 text-yellow-700' :
                          technique.difficulty === 'ADVANCED' ? 'bg-orange-100 text-orange-700' :
                          'bg-red-100 text-red-700'
                        }`}>
                          {technique.difficulty}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 mb-3">
                    {technique.trainingType && (
                      <span className={`px-2 py-1 text-xs rounded-md ${getTrainingTypeColor(technique.trainingType)}`}>
                        {getTrainingTypeLabel(technique.trainingType)}
                      </span>
                    )}
                    
                    {isJudoTechnique(technique) && (
                      <span className="px-2 py-1 bg-orange-100 text-orange-700 text-xs rounded-md">
                        Judo
                      </span>
                    )}
                    {isWrestlingTechnique(technique) && (
                      <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded-md">
                        Wrestling
                      </span>
                    )}
                  </div>
                  
                  <div className="text-center">
                    <span className="text-xs text-blue-600 font-medium">Click for details</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderMindMapPage = () => (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Mind Map</h1>
      <div className="bg-white shadow rounded-lg p-6">
        <div className="text-center py-12">
          <div className="mb-4">
            <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto">
              <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
              </svg>
            </div>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">3D Technique Mind Map</h3>
          <p className="text-gray-500 mb-4">
            Visualize the interconnections between BJJ techniques in an interactive 3D mind map.
            See how techniques flow and connect to build your understanding of the art.
          </p>
          <div className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800 mb-4">
            Requires techniques in your library
          </div>
          <br />
          <button 
            onClick={() => setCurrentPage('techniques')}
            className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 transition duration-200"
          >
            Add Techniques First
          </button>
        </div>
      </div>
    </div>
  );

  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'home':
        return renderHomePage();
      case 'techniques':
        return renderTechniquesPage();
      case 'bjj-chess':
        return renderBJJChessPage();
      case 'my-game':
        return renderMyGamePage();
      case 'mind-map':
        return renderMindMapPage();
      default:
        return renderHomePage();
    }
  };

  const ProfileModal = () => (
    showProfileModal && (
      <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
        <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-900">Your Profile</h2>
            <button 
              onClick={() => setShowProfileModal(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          
          <div className="px-6 py-4">
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-6">
              <div>
                <dt className="text-sm font-medium text-gray-500">Full Name</dt>
                <dd className="mt-1 text-sm text-gray-900">{user.firstName} {user.lastName}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Email</dt>
                <dd className="mt-1 text-sm text-gray-900">{user.email}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Username</dt>
                <dd className="mt-1 text-sm text-gray-900">{user.username}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Skill Level</dt>
                <dd className="mt-1 text-sm text-gray-900">{user.skillLevel?.replace('_', ' ')}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Body Type</dt>
                <dd className="mt-1 text-sm text-gray-900">{user.bodyType}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Training Focus</dt>
                <dd className="mt-1 text-sm text-gray-900">{user.trainingFocus}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Member Since</dt>
                <dd className="mt-1 text-sm text-gray-900">{new Date(user.createdAt).toLocaleDateString()}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Account Status</dt>
                <dd className="mt-1">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    user.isVerified 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-yellow-100 text-yellow-800'
                  }`}>
                    {user.isVerified ? 'Verified' : 'Unverified'}
                  </span>
                </dd>
              </div>
            </dl>
          </div>
          
          <div className="flex justify-end mt-6">
            <button 
              onClick={() => setShowProfileModal(false)}
              className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition duration-200"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    )
  );

  if (user) {
    return (
      <div className="min-h-screen bg-gray-100">
        <nav className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between h-16">
              <div className="flex items-center">
                <h1 className="text-2xl font-bold text-gray-900">BJJ Brain</h1>
              </div>
              <div className="flex items-center space-x-4">
                <span className="text-gray-600">Welcome, {user.firstName}!</span>
                <button 
                  onClick={() => setShowProfileModal(true)}
                  className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-full transition duration-200"
                  title="Profile"
                >
                  👤
                </button>
                <button 
                  onClick={handleLogout}
                  className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 transition duration-200"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>
        </nav>

        <div className="bg-gray-50 border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="flex space-x-8 py-3">
              <button
                onClick={() => setCurrentPage('home')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition duration-200 ${
                  currentPage === 'home'
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                Home
              </button>
              <button
                onClick={() => setCurrentPage('techniques')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition duration-200 ${
                  currentPage === 'techniques'
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                Techniques
              </button>
              <button
                onClick={() => setCurrentPage('bjj-chess')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition duration-200 ${
                  currentPage === 'bjj-chess'
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                BJJ Chess
              </button>
              <button
                onClick={() => setCurrentPage('my-game')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition duration-200 ${
                  currentPage === 'my-game'
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                My Game
              </button>
              <button
                onClick={() => setCurrentPage('mind-map')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition duration-200 ${
                  currentPage === 'mind-map'
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                Mind Map
              </button>
            </nav>
          </div>
        </div>

        {/* Global Message Display */}
        {message && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className={`rounded-md p-4 ${
              message.includes('successful') || message.includes('added') 
                ? 'bg-green-50 text-green-700 border border-green-200' 
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}>
              <div className="flex">
                <div className="flex-shrink-0">
                  {message.includes('successful') || message.includes('added') ? (
                    <svg className="h-5 w-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium">{message}</p>
                </div>
                <div className="ml-auto pl-3">
                  <div className="-mx-1.5 -my-1.5">
                    <button
                      onClick={() => setMessage('')}
                      className={`inline-flex rounded-md p-1.5 ${
                        message.includes('successful') || message.includes('added')
                          ? 'text-green-500 hover:bg-green-100 focus:ring-green-600'
                          : 'text-red-500 hover:bg-red-100 focus:ring-red-600'
                      } focus:outline-none focus:ring-2 focus:ring-offset-2`}
                    >
                      <span className="sr-only">Dismiss</span>
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <div className="px-4 py-6 sm:px-0">
            {renderCurrentPage()}
          </div>
        </main>
        <ProfileModal />
        
        {/* Technique Detail Modal - Available on all pages */}
        {showTechniqueModal && selectedTechnique && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-10 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-2/3 xl:w-1/2 shadow-lg rounded-md bg-white max-h-screen overflow-y-auto">
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1">
                  <h2 className="text-2xl font-semibold text-gray-900 mb-2">{selectedTechnique.name}</h2>
                  <div className="flex flex-wrap gap-2 mb-4">
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      selectedTechnique.difficulty === 'FUNDAMENTAL' ? 'bg-gray-100 text-gray-700' :
                      selectedTechnique.difficulty === 'BEGINNER' ? 'bg-green-100 text-green-700' :
                      selectedTechnique.difficulty === 'INTERMEDIATE' ? 'bg-yellow-100 text-yellow-700' :
                      selectedTechnique.difficulty === 'ADVANCED' ? 'bg-orange-100 text-orange-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {selectedTechnique.difficulty}
                    </span>
                    <span className="px-3 py-1 bg-blue-100 text-blue-700 text-sm rounded-full">
                      {selectedTechnique.position?.replace('_', ' ')}
                    </span>
                    <span className={`px-3 py-1 text-sm rounded-full ${getTrainingTypeColor(selectedTechnique.trainingType)}`}>
                      {getTrainingTypeLabel(selectedTechnique.trainingType)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => toggleFavorite(selectedTechnique.id)}
                    className={`p-2 rounded-full transition-colors duration-200 ${
                      favorites.includes(selectedTechnique.id)
                        ? 'text-red-500 hover:text-red-600 bg-red-50'
                        : 'text-gray-300 hover:text-red-500 hover:bg-red-50'
                    }`}
                  >
                    <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
                      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                    </svg>
                  </button>
                  <button 
                    onClick={() => setShowTechniqueModal(false)}
                    className="text-gray-400 hover:text-gray-600 p-2"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              
              {/* Description */}
              {selectedTechnique.description && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Description</h3>
                  <p className="text-gray-700 leading-relaxed">{selectedTechnique.description}</p>
                </div>
              )}

              {/* Video URL Section */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Video</h3>
                {selectedTechnique.videoUrl ? (
                  <div className="space-y-4">
                    <div className="aspect-w-16 aspect-h-9 bg-black rounded-lg overflow-hidden">
                      <iframe
                        src={getVideoEmbedUrl(selectedTechnique.videoUrl)}
                        title={selectedTechnique.name}
                        className="w-full h-64 rounded-lg"
                        allowFullScreen
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      />
                    </div>
                    <div className="flex items-center justify-between text-sm text-gray-500">
                      <span>Video demonstration</span>
                      <button
                        onClick={() => window.open(selectedTechnique.videoUrl, '_blank')}
                        className="flex items-center space-x-1 text-blue-600 hover:text-blue-700 hover:underline"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                        <span>Watch on original platform</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                    <svg className="w-8 h-8 text-gray-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    <p className="text-gray-500">No video available for this technique</p>
                    <p className="text-xs text-gray-400 mt-1">Video links can be added by technique contributors</p>
                    <p className="text-xs text-gray-400 mt-1">Supported: YouTube, Vimeo</p>
                  </div>
                )}
              </div>

              {/* Step-by-Step Instructions */}
              {selectedTechnique.steps && selectedTechnique.steps.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Step-by-Step Instructions</h3>
                  <div className="space-y-4">
                    {selectedTechnique.steps.map((step, index) => (
                      <div key={step.id || index} className="bg-gray-50 rounded-lg p-4">
                        <div className="flex items-start">
                          <div className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-semibold text-sm">
                            {step.stepNumber || index + 1}
                          </div>
                          <div className="ml-4 flex-1">
                            <p className="text-gray-900 font-medium mb-2">{step.instruction || step.description}</p>
                            
                            {step.keyPoints && step.keyPoints.length > 0 && (
                              <div className="mb-2">
                                <h4 className="text-sm font-medium text-green-700 mb-1">Key Points:</h4>
                                <ul className="text-sm text-green-600 list-disc list-inside space-y-1">
                                  {step.keyPoints.map((point, idx) => (
                                    <li key={idx}>{point}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            
                            {step.commonMistakes && step.commonMistakes.length > 0 && (
                              <div>
                                <h4 className="text-sm font-medium text-red-700 mb-1">Common Mistakes:</h4>
                                <ul className="text-sm text-red-600 list-disc list-inside space-y-1">
                                  {step.commonMistakes.map((mistake, idx) => (
                                    <li key={idx}>{mistake}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Tags */}
              {selectedTechnique.tags && selectedTechnique.tags.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-3">Tags</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedTechnique.tags.map((tag, index) => (
                      <span key={index} className="px-3 py-1 bg-gray-200 text-gray-700 text-sm rounded-full">
                        {tag.name || tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Action Buttons */}
              <div className="flex justify-between items-center pt-4 border-t">
                <div className="flex space-x-2">
                  <button
                    onClick={() => toggleFavorite(selectedTechnique.id)}
                    className={`px-4 py-2 rounded-md transition duration-200 ${
                      favorites.includes(selectedTechnique.id)
                        ? 'bg-red-100 text-red-700 hover:bg-red-200'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {favorites.includes(selectedTechnique.id) ? 'Remove from Favorites' : 'Add to Favorites'}
                  </button>
                </div>
                <button 
                  onClick={() => setShowTechniqueModal(false)}
                  className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 transition duration-200"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center">
      <div className="max-w-md w-full bg-white rounded-lg shadow-md p-6">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">🥋 BJJ Brain</h1>
          <p className="text-gray-600">The ultimate BJJ techniques knowledge graph</p>
        </div>

        <div className="flex mb-6">
          <button
            onClick={() => setIsLogin(true)}
            className={`flex-1 py-2 px-4 text-sm font-medium rounded-l-md border ${
              isLogin 
                ? 'bg-blue-600 text-white border-blue-600' 
                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
            }`}
          >
            Login
          </button>
          <button
            onClick={() => setIsLogin(false)}
            className={`flex-1 py-2 px-4 text-sm font-medium rounded-r-md border-t border-r border-b ${
              !isLogin 
                ? 'bg-blue-600 text-white border-blue-600' 
                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
            }`}
          >
            Register
          </button>
        </div>

        {message && (
          <div className={`mb-4 p-3 rounded-md ${
            message.includes('successful') 
              ? 'bg-green-100 text-green-700' 
              : 'bg-red-100 text-red-700'
          }`}>
            {message}
          </div>
        )}

        {isLogin ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={loginData.email}
                onChange={(e) => setLoginData({...loginData, email: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={loginData.password}
                onChange={(e) => setLoginData({...loginData, password: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition duration-200"
            >
              Login
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
                <input
                  type="text"
                  required
                  value={registerData.firstName}
                  onChange={(e) => setRegisterData({...registerData, firstName: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
                <input
                  type="text"
                  required
                  value={registerData.lastName}
                  onChange={(e) => setRegisterData({...registerData, lastName: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
              <input
                type="text"
                required
                value={registerData.username}
                onChange={(e) => setRegisterData({...registerData, username: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={registerData.email}
                onChange={(e) => setRegisterData({...registerData, email: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={registerData.password}
                onChange={(e) => setRegisterData({...registerData, password: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700 transition duration-200"
            >
              Register
            </button>
          </form>
        )}

        <div className="mt-6 text-center text-sm text-gray-500">
          <p>Test user: admin@bjjbrain.com / admin123</p>
        </div>
      </div>
    </div>
  );
}