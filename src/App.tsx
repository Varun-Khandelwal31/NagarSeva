import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  MapPin, AlertTriangle, CheckCircle, Clock, Eye, Send, Mic, MicOff,
  Image as ImageIcon, Loader2, BarChart2, Calendar, Shield, Share2,
  ListFilter, RefreshCw, Layers, PlusCircle, ArrowRight, UserCheck, CheckSquare, ChevronRight, Menu, X, HelpCircle,
  LogIn, LogOut, User, Lock, Mail, LayoutDashboard, Map, Sparkles, Activity, MessageSquare
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, LineChart, Line, CartesianGrid, PieChart, Pie, Cell, Legend
} from 'recharts';

// Import Firebase Client SDK and Configured services
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import { AuthPage } from './components/AuthPage';
import { DigitalTwinPage } from './components/DigitalTwinPage';
import { CitizenProfilePage } from './components/CitizenProfilePage';
import { IssueDetailPage as PremiumIssueDetailPage } from './components/IssueDetailPage';
import { CommunityFeedPage } from './components/CommunityFeedPage';
import { AICivicAssistantPage } from './components/AICivicAssistantPage';
import { translations } from './translations';
import { compressImage } from './utils/imageCompressor';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  signInWithPopup,
  GoogleAuthProvider
} from 'firebase/auth';
import {
  collection,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  onSnapshot,
  query,
  where,
  getDocs
} from 'firebase/firestore';

// --- CONFIGURATION & CONSTANTS ---
const CATEGORIES = [
  { id: 'Pothole', label: 'Pothole', hindi: 'गड्ढा', icon: '🕳️', color: 'bg-red-100 text-red-700 border-red-200' },
  { id: 'Streetlight', label: 'Streetlight', hindi: 'सड़क की बत्ती', icon: '💡', color: 'bg-amber-100 text-amber-700 border-amber-200' },
  { id: 'Water Leakage', label: 'Water Leakage', hindi: 'पानी का रिसाव', icon: '🚰', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  { id: 'Garbage', label: 'Garbage Dump', hindi: 'कचरा संचय', icon: '🗑️', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  { id: 'Sewage', label: 'Sewage Leak', hindi: 'गंदा पानी', icon: '🌀', color: 'bg-purple-100 text-purple-700 border-purple-200' },
  { id: 'Tree Fall', label: 'Tree Fall', hindi: 'पेड़ का गिरना', icon: '🌳', color: 'bg-teal-100 text-teal-700 border-teal-200' },
  { id: 'Other', label: 'Other Issue', hindi: 'अन्य समस्या', icon: '📋', color: 'bg-slate-100 text-slate-700 border-slate-200' }
];

const URGENCY_LEVELS = [
  { id: 'Low', label: 'Low', color: 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200' },
  { id: 'Medium', label: 'Medium', color: 'bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-200' },
  { id: 'High', label: 'High', color: 'bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-200' },
  { id: 'Critical', label: 'Critical', color: 'bg-red-100 text-red-700 border-red-200 hover:bg-red-200' }
];

const STATUS_COLORS = {
  'Open': { text: 'text-red-700', bg: 'bg-red-50 border-red-100', badge: 'bg-red-100 text-red-800' },
  'In Progress': { text: 'text-amber-700', bg: 'bg-amber-50 border-amber-100', badge: 'bg-amber-100 text-amber-800' },
  'Resolved': { text: 'text-green-700', bg: 'bg-green-50 border-green-100', badge: 'bg-green-100 text-green-800' }
};

import { StatusHistoryItem, Issue } from './types';

// Custom hook to handle Leaflet custom pin creations
const getCategoryEmoji = (category: string) => {
  const cat = CATEGORIES.find(c => c.id === category);
  return cat ? cat.icon : '📋';
};

// --- HELPER FUNCTIONS FOR GAMIFICATION & HYPERLOCAL FOCUS ---
export function calculateDistanceInMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000; // meters
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const deltaPhi = (lat2 - lat1) * Math.PI / 180;
  const deltaLambda = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

export function getDeterministicName(id: string): string {
  if (!id || id === 'anonymous') return 'Anonymous Citizen';
  
  const firstNames = ["Aarav", "Ananya", "Kabir", "Meera", "Rohan", "Priya", "Vikram", "Neha", "Siddharth", "Aditya", "Riya", "Karan", "Diya", "Raj", "Amit", "Sanjay", "Sunita", "Rahul", "Preeti", "Alok"];
  const areas = ["Sardar", "Shivaji", "Indira", "Nehru", "Tagore", "Gandhi", "Subhash", "Patel", "Tilak", "Ashoka"];
  
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }
  hash = Math.abs(hash);
  
  const firstName = firstNames[hash % firstNames.length];
  const area = areas[(hash >> 2) % areas.length];
  const suffix = id.replace('rep_', '').substring(0, 4).toUpperCase();
  
  return `${firstName} (${area} Ward #${suffix})`;
}

export function getIssueWard(reporterId: string): string {
  if (!reporterId || reporterId === 'anonymous') return 'General Ward';
  const areas = ["Sardar", "Shivaji", "Indira", "Nehru", "Tagore", "Gandhi", "Subhash", "Patel", "Tilak", "Ashoka"];
  let hash = 0;
  for (let i = 0; i < reporterId.length; i++) {
    hash = reporterId.charCodeAt(i) + ((hash << 5) - hash);
  }
  hash = Math.abs(hash);
  return `${areas[(hash >> 2) % areas.length]} Ward`;
}

export function getLevelBadge(score: number): { name: string; icon: string; nextLevel: string; progress: number } {
  if (score < 20) {
    return { name: 'Vigilant Citizen', icon: '🎯', nextLevel: 'Community Sentinel (20 pts)', progress: Math.min(100, (score / 20) * 100) };
  } else if (score < 50) {
    return { name: 'Community Sentinel', icon: '🌟', nextLevel: 'Ward Hero (50 pts)', progress: Math.min(100, ((score - 20) / 30) * 100) };
  } else if (score < 100) {
    return { name: 'Ward Hero', icon: '🏆', nextLevel: 'Nagar Guardian (100 pts)', progress: Math.min(100, ((score - 50) / 50) * 100) };
  } else {
    return { name: 'Nagar Guardian', icon: '👑', nextLevel: 'Max Level Reached! 🎉', progress: 100 };
  }
}

export function calculateCivicScore(repId: string, allIssues: Issue[]): number {
  if (!repId) return 0;
  const userIssues = allIssues.filter(i => i.reporter_id === repId);
  const reportsCount = userIssues.length;
  const votesCount = userIssues.reduce((sum, i) => sum + (i.votes || 0), 0);
  const resolvedCount = userIssues.filter(i => i.status === 'Resolved').length;
  
  return (reportsCount * 10) + (votesCount * 2) + (resolvedCount * 5);
}

export default function App() {
  const [lang, setLang] = useState<'en' | 'hi'>((localStorage.getItem('nagar_seva_lang') as 'en' | 'hi') || 'en');
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [user, setUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<{ id: string; name: string; email: string; ward: string } | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [seeding, setSeeding] = useState<boolean>(false);
  const [userLocation, setUserLocation] = useState<{lat: number; lng: number} | null>(null);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          console.log('User denied or failed geolocation:', error);
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }
  }, []);
  
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);
  const [modalReporterName, setModalReporterName] = useState<string>('');
  const [currentHash, setCurrentHash] = useState<string>('#/');
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const fetchIssues = () => {}; // No-op because Firestore onSnapshot handles updates in real-time

  const openProfileModal = () => {
    setModalReporterName(userProfile?.name || 'Citizen');
    setProfileModalOpen(true);
  };

  // Authentication & Profile loading
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (authUser) => {
      setAuthLoading(true);
      if (authUser) {
        setUser(authUser);
        try {
          const profileDoc = await getDoc(doc(db, 'users', authUser.uid));
          if (profileDoc.exists()) {
            const data = profileDoc.data();
            setUserProfile({
              id: authUser.uid,
              name: data.name || authUser.displayName || 'Citizen',
              email: data.email || authUser.email || '',
              ward: data.ward || 'Shivaji Ward'
            });
          } else {
            // Create user profile
            const newProfile = {
              id: authUser.uid,
              name: authUser.displayName || 'Citizen',
              email: authUser.email || '',
              ward: 'Shivaji Ward'
            };
            try {
              await setDoc(doc(db, 'users', authUser.uid), newProfile);
              setUserProfile(newProfile);
            } catch (err) {
              console.error('Failed to create user profile:', err);
              setUserProfile(newProfile); // Fallback to local state if write fails
            }
          }
        } catch (err) {
          console.error('Error fetching user profile from Firestore:', err);
        }
      } else {
        setUser(null);
        setUserProfile(null);
      }
      setAuthLoading(false);
    });

    return () => {
      unsubscribeAuth();
    };
  }, []);

  // Sync Issues Real-time when signed in
  useEffect(() => {
    if (!user) {
      setIssues([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(collection(db, 'issues'));
    const unsubscribeIssues = onSnapshot(q, (snapshot) => {
      const issuesList: Issue[] = [];
      snapshot.forEach((docSnapshot) => {
        issuesList.push(docSnapshot.data() as Issue);
      });

      if (issuesList.length > 0) {
        // Sort by created_at descending by default
        issuesList.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      }
      setIssues(issuesList);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'issues');
    });

    return () => {
      unsubscribeIssues();
    };
  }, [user]);

  // Handle Hash routing changes
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash || '#/ ';
      const cleanedHash = hash.trim();
      
      // Strict redirect: If not signed in or profile incomplete, restrict to Landing Page or Auth Page
      if (!user || !userProfile) {
        if (cleanedHash !== '#/' && cleanedHash !== '#/auth') {
          window.location.hash = '#/';
          setCurrentHash('#/');
          return;
        }
      } else {
        // If signed in, prevent visiting #/auth, instead redirect to #/dashboard
        if (cleanedHash === '#/auth') {
          window.location.hash = '#/dashboard';
          setCurrentHash('#/dashboard');
          return;
        }
      }

      setCurrentHash(cleanedHash);
      setMobileMenuOpen(false);
    };

    window.addEventListener('hashchange', handleHashChange);
    handleHashChange();

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [user, userProfile]);

  // Seeding realistic starting data
  const seedInitialIssues = async () => {
    if (seeding) return;
    setSeeding(true);
    try {
      const initialIssues = [
        {
          id: 'seed_issue_1',
          category: 'Pothole',
          description: 'Large, dangerous pothole near the main crossing on MG Road, causing traffic bottlenecks and accidents.',
          latitude: 28.6139,
          longitude: 77.2090,
          address: 'MG Road Crossing, New Delhi',
          urgency: 'High',
          photo_url: null,
          ai_category: 'Pothole',
          ai_severity: 'High',
          ai_analysis: 'A severe pothole on a major arterial road. High risk of traffic delay and minor accidents.',
          ai_resolution_suggestion: 'Department: Public Works Department. Timeframe: 3-5 business days. Temporary Measure: Please place warning tape or a barrier around it.',
          status: 'In Progress',
          votes: 18,
          reporter_id: 'seed_reporter_1',
          reporter_name: 'Anil Kumar (Gandhi Ward #F4A)',
          created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
          resolved_at: null,
          status_history: [
            { status: 'Open', timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() },
            { status: 'In Progress', timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() }
          ],
          voted_users: []
        },
        {
          id: 'seed_issue_2',
          category: 'Streetlight',
          description: 'Streetlight is flickering continuously and then going completely dark during night hours. Safety hazard for women and kids.',
          latitude: 28.6200,
          longitude: 77.2150,
          address: 'Sector 4 main park walkway, New Delhi',
          urgency: 'Medium',
          photo_url: null,
          ai_category: 'Streetlight',
          ai_severity: 'Medium',
          ai_analysis: 'Flickering and non-functional street lamp causing localized low-visibility pockets.',
          ai_resolution_suggestion: 'Department: Power & Electricity Dept. Timeframe: 5-7 business days. Temporary Measure: Ensure you walk in groups and use smartphone flashlights.',
          status: 'Open',
          votes: 8,
          reporter_id: 'seed_reporter_2',
          reporter_name: 'Pooja Sharma (Sardar Ward #A1B)',
          created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
          resolved_at: null,
          status_history: [
            { status: 'Open', timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() }
          ],
          voted_users: []
        },
        {
          id: 'seed_issue_3',
          category: 'Garbage',
          description: 'Massive garbage pile accumulated over the last week. Stray animals dispersing trash everywhere, foul smell.',
          latitude: 28.6080,
          longitude: 77.2000,
          address: 'Pocket B Market entrance, New Delhi',
          urgency: 'Critical',
          photo_url: null,
          ai_category: 'Garbage',
          ai_severity: 'Critical',
          ai_analysis: 'Large, unmanaged civic solid waste dump blocking public market pathways and creating health hazards.',
          ai_resolution_suggestion: 'Department: Municipal Corporation Waste Mgmt. Timeframe: 24-48 hours. Temporary Measure: Avoid leaving edible food waste exposed; keep bags tightly sealed.',
          status: 'Open',
          votes: 24,
          reporter_id: 'seed_reporter_3',
          reporter_name: 'Vikram Singh (Shivaji Ward #C7D)',
          created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
          resolved_at: null,
          status_history: [
            { status: 'Open', timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() }
          ],
          voted_users: []
        }
      ];

      for (const item of initialIssues) {
        await setDoc(doc(db, 'issues', item.id), item);
      }
    } catch (err) {
      console.error('Failed to seed initial issues:', err);
    } finally {
      setSeeding(false);
      setLoading(false);
    }
  };

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  const navigateTo = (hash: string) => {
    window.location.hash = hash;
  };

  // Extract navigation routes
  const isHome = currentHash === '#/';
  const isReport = currentHash === '#/report';
  const isMap = currentHash === '#/map';
  const isDashboard = currentHash === '#/dashboard';
  const isFeed = currentHash === '#/feed';
  const isDigitalTwin = currentHash === '#/digital-twin';
  const isProfile = currentHash === '#/profile';
  const isAssistant = currentHash === '#/assistant';
  const isAuth = currentHash === '#/auth';
  const isDetail = currentHash.startsWith('#/issue/');
  const activeDetailId = isDetail ? currentHash.replace('#/issue/', '') : null;

  const reporterId = user?.uid || '';
  const reporterName = userProfile?.name || 'Citizen';
  const myScore = calculateCivicScore(reporterId, issues);
  const t = translations[lang];

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a] flex flex-col font-sans">
      {/* Toast Notification */}
      {notification && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg transition-all transform animate-bounce duration-300 ${
          notification.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {notification.type === 'success' ? (
            <CheckSquare className="w-5 h-5 text-green-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
          )}
          <span className="text-sm font-semibold">{notification.message}</span>
        </div>
      )}

      {/* Navigation Header */}
      <header className="sticky top-0 z-40 w-full bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4 cursor-pointer select-none group" onClick={() => navigateTo('#/')}>
            <div className="bg-[#1a56db] text-white p-3 rounded-2xl flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-300">
              <Shield className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <div className="space-y-0.5">
              <h1 className="text-2xl font-black tracking-tight text-[#0f172a] group-hover:text-[#1a56db] transition-colors">{t.appName}</h1>
              <p className="text-[10px] sm:text-xs text-slate-500 font-bold uppercase tracking-widest">{t.appTagline}</p>
            </div>
          </div>

          {/* Header Action Elements */}
          <div className="flex items-center gap-4">
            {/* Language Toggle Button */}
            <button
              onClick={() => {
                const nextLang = lang === 'en' ? 'hi' : 'en';
                setLang(nextLang);
                localStorage.setItem('nagar_seva_lang', nextLang);
                showToast(nextLang === 'hi' ? 'भाषा बदलकर हिंदी कर दी गई है।' : 'Language changed to English.');
              }}
              className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100 border border-slate-200/60 rounded-xl px-4 py-2 shadow-sm text-sm font-bold text-slate-800 transition-all hover:scale-105 hover:shadow cursor-pointer select-none shrink-0"
              title={lang === 'en' ? 'Switch to Hindi / हिंदी में बदलें' : 'Switch to English / अंग्रेजी में बदलें'}
            >
              <span className="text-lg">🌐</span>
              <span>{lang === 'en' ? 'हिंदी' : 'English'}</span>
            </button>

            {user && userProfile ? (
              <>
                {/* Civic Score badge */}
                <button
                  onClick={() => navigateTo('#/profile')}
                  className="flex items-center gap-2 bg-gradient-to-r from-amber-50 to-orange-50 hover:from-amber-100 hover:to-orange-100 border border-amber-200/60 rounded-xl px-4 py-2 shadow-sm text-sm font-bold text-amber-800 transition-all hover:scale-105 hover:shadow cursor-pointer select-none shrink-0"
                  title="Click to view Civic Profile & Level"
                >
                  <span className="text-lg">🏆</span>
                  <span className="hidden sm:inline truncate max-w-[120px]">{reporterName}</span>
                  <span className="bg-amber-100 text-amber-900 px-2 py-1 rounded-md font-black text-xs">{myScore}</span>
                </button>

                {/* Sign Out Button */}
                <button
                  onClick={async () => {
                    await signOut(auth);
                    showToast(lang === 'en' ? 'Signed out successfully. Have a nice day!' : 'सफलतापूर्वक साइन आउट किया गया। आपका दिन शुभ हो!');
                    navigateTo('#/');
                  }}
                  className="hidden sm:flex p-3 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                  title={t.signOut}
                >
                  <LogOut className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </>
            ) : (
              <button
                onClick={() => navigateTo('#/auth')}
                className="bg-[#1a56db] hover:bg-[#1140a3] text-white text-sm font-extrabold px-6 py-2.5 rounded-xl flex items-center gap-2 shadow-sm transition-all hover:shadow-md"
              >
                <LogIn className="w-5 h-5" />
                {t.signInSignUp}
              </button>
            )}

            {/* Mobile Menu Button - Only visible if logged in */}
            {user && userProfile && (
              <div className="md:hidden">
                <button
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className="p-2 text-slate-600 hover:text-[#1a56db] hover:bg-slate-50 rounded-lg transition-colors"
                >
                  {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && user && userProfile && (
          <div className="md:hidden border-t border-[#e2e8f0] bg-white px-4 py-3 space-y-2 shadow-inner">
            <button
              onClick={() => { navigateTo('#/dashboard'); setMobileMenuOpen(false); }}
              className={`block w-full text-left text-sm font-bold p-3 rounded-xl ${isDashboard ? 'text-[#1a56db] bg-blue-50' : 'text-slate-600'}`}
            >
              {t.dashboard}
            </button>
            <button
              onClick={() => { navigateTo('#/feed'); setMobileMenuOpen(false); }}
              className={`block w-full text-left text-sm font-bold p-3 rounded-xl ${isFeed ? 'text-[#1a56db] bg-blue-50' : 'text-slate-600'}`}
            >
              {t.communityFeed}
            </button>
            <button
              onClick={() => { navigateTo('#/map'); setMobileMenuOpen(false); }}
              className={`block w-full text-left text-sm font-bold p-3 rounded-xl ${isMap ? 'text-[#1a56db] bg-blue-50' : 'text-slate-600'}`}
            >
              {t.liveMap}
            </button>
            <button
              onClick={() => { navigateTo('#/digital-twin'); setMobileMenuOpen(false); }}
              className={`block w-full text-left text-sm font-bold p-3 rounded-xl ${isDigitalTwin ? 'text-[#1a56db] bg-blue-50' : 'text-slate-600'}`}
            >
              {t.digitalTwin}
            </button>
            <button
              onClick={() => { navigateTo('#/profile'); setMobileMenuOpen(false); }}
              className={`block w-full text-left text-sm font-bold p-3 rounded-xl ${isProfile ? 'text-[#1a56db] bg-blue-50' : 'text-slate-600'}`}
            >
              {t.citizenProfile}
            </button>
            <button
              onClick={() => { navigateTo('#/assistant'); setMobileMenuOpen(false); }}
              className={`block w-full text-left text-sm font-bold p-3 rounded-xl ${isAssistant ? 'text-[#1a56db] bg-blue-50' : 'text-slate-600'}`}
            >
              ✨ {t.aiAssistant}
            </button>
            <button
              onClick={() => { navigateTo('#/report'); setMobileMenuOpen(false); }}
              className="w-full bg-[#1a56db] text-white text-sm font-bold p-3 rounded-xl flex items-center justify-center gap-2 shadow-sm"
            >
              <PlusCircle className="w-4 h-4" />
              {t.reportIssue}
            </button>
            <button
              onClick={async () => {
                await signOut(auth);
                setMobileMenuOpen(false);
                showToast(lang === 'en' ? 'Signed out successfully. Have a nice day!' : 'सफलतापूर्वक साइन आउट किया गया। आपका दिन शुभ हो!');
                navigateTo('#/');
              }}
              className="w-full text-left text-sm font-bold p-3 text-red-600 rounded-xl hover:bg-red-50 flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              {t.signOut}
            </button>
          </div>
        )}
      </header>

      {/* Main Content Areas with Sidebar Layout */}
      <div className="flex-1 flex flex-col md:flex-row relative">
        {user && userProfile && !isHome && !isAuth && (
          <aside className="hidden md:flex flex-col w-72 border-r border-slate-200 bg-white sticky top-20 h-[calc(100vh-80px)] p-6 space-y-3 z-30 shrink-0 shadow-sm">
            <button
              onClick={() => navigateTo('#/dashboard')}
              className={`flex items-center gap-3 w-full text-left text-[15px] font-bold px-5 py-4 rounded-xl transition-all ${isDashboard ? 'text-[#1a56db] bg-blue-50/80 shadow-sm' : 'text-slate-600 hover:text-[#1a56db] hover:bg-slate-50'}`}
            >
              <LayoutDashboard className="w-5 h-5 shrink-0" />
              {t.dashboard}
            </button>
            <button
              onClick={() => navigateTo('#/feed')}
              className={`flex items-center gap-3 w-full text-left text-[15px] font-bold px-5 py-4 rounded-xl transition-all ${isFeed ? 'text-[#1a56db] bg-blue-50/80 shadow-sm' : 'text-slate-600 hover:text-[#1a56db] hover:bg-slate-50'}`}
            >
              <MessageSquare className="w-5 h-5 shrink-0" />
              {t.communityFeed}
            </button>
            <button
              onClick={() => navigateTo('#/map')}
              className={`flex items-center gap-3 w-full text-left text-[15px] font-bold px-5 py-4 rounded-xl transition-all ${isMap ? 'text-[#1a56db] bg-blue-50/80 shadow-sm' : 'text-slate-600 hover:text-[#1a56db] hover:bg-slate-50'}`}
            >
              <Map className="w-5 h-5 shrink-0" />
              {t.liveMap}
            </button>
            <button
              onClick={() => navigateTo('#/digital-twin')}
              className={`flex items-center gap-3 w-full text-left text-[15px] font-bold px-5 py-4 rounded-xl transition-all ${isDigitalTwin ? 'text-[#1a56db] bg-blue-50/80 shadow-sm' : 'text-slate-600 hover:text-[#1a56db] hover:bg-slate-50'}`}
            >
              <Activity className="w-5 h-5 shrink-0" />
              {t.digitalTwin}
            </button>
            <button
              onClick={() => navigateTo('#/profile')}
              className={`flex items-center gap-3 w-full text-left text-[15px] font-bold px-5 py-4 rounded-xl transition-all ${isProfile ? 'text-[#1a56db] bg-blue-50/80 shadow-sm' : 'text-slate-600 hover:text-[#1a56db] hover:bg-slate-50'}`}
            >
              <User className="w-5 h-5 shrink-0" />
              {t.citizenProfile}
            </button>
            <button
              onClick={() => navigateTo('#/assistant')}
              className={`flex items-center gap-3 w-full text-left text-[15px] font-bold px-5 py-4 rounded-xl transition-all ${isAssistant ? 'text-[#1a56db] bg-blue-50/80 shadow-sm' : 'text-slate-600 hover:text-[#1a56db] hover:bg-slate-50'}`}
            >
              <Sparkles className="w-5 h-5 shrink-0 text-amber-500 animate-pulse" />
              {t.aiAssistant}
            </button>
            <div className="pt-6 mt-4 border-t border-slate-100">
              <button
                onClick={() => navigateTo('#/report')}
                className="w-full bg-[#1a56db] hover:bg-[#1140a3] text-white text-[15px] font-bold px-5 py-4 rounded-xl flex items-center justify-center gap-3 shadow-md transition-all hover:shadow-lg hover:-translate-y-0.5"
              >
                <PlusCircle className="w-5 h-5 shrink-0" />
                {t.reportIssue}
              </button>
            </div>
          </aside>
        )}

        <main className="flex-1 flex flex-col min-w-0 bg-[#f8fafc] overflow-x-hidden">
          {loading && !isMap && (
            <div className="flex-1 flex flex-col items-center justify-center min-h-[400px] p-6">
              <Loader2 className="w-12 h-12 text-[#1a56db] animate-spin mb-4" />
              <h3 className="text-lg font-bold text-slate-800">
                {lang === 'en' ? 'Loading NagarSeva...' : 'नगरसेवा लोड हो रहा है...'}
              </h3>
              <p className="text-sm text-slate-500">
                {lang === 'en' ? 'Connecting to hyperlocal community grid...' : 'हाइपरलोकल सामुदायिक ग्रिड से जुड़ रहा है...'}
              </p>
            </div>
          )}

          {!loading && isHome && (
            <LandingPage issues={issues} navigateTo={navigateTo} user={user} userProfile={userProfile} lang={lang} />
          )}

          {isAuth && (
            <AuthPage user={user} userProfile={userProfile} showToast={showToast} navigateTo={navigateTo} lang={lang} />
          )}

          {isReport && (
            <ReportIssuePage reporterId={reporterId} reporterName={reporterName} navigateTo={navigateTo} showToast={showToast} fetchIssues={fetchIssues} issues={issues} lang={lang} userLocation={userLocation} />
          )}

          {isMap && (
            <LiveMapPage issues={issues} navigateTo={navigateTo} fetchIssues={fetchIssues} lang={lang} userLocation={userLocation} />
          )}

          {isDashboard && (
            <DashboardPage issues={issues} navigateTo={navigateTo} reporterId={reporterId} reporterName={reporterName} lang={lang} />
          )}

          {isDigitalTwin && (
            <DigitalTwinPage issues={issues} lang={lang} navigateTo={navigateTo} />
          )}

          {isFeed && (
            <CommunityFeedPage
              issues={issues}
              reporterId={reporterId}
              reporterName={reporterName}
              lang={lang}
              navigateTo={navigateTo}
              showToast={showToast}
            />
          )}

          {isProfile && (
            <CitizenProfilePage
              issues={issues}
              reporterId={reporterId}
              reporterName={reporterName}
              lang={lang}
              onUpdateName={async (newName) => {
                if (user) {
                  try {
                    const userRef = doc(db, 'users', user.uid);
                    await updateDoc(userRef, { name: newName });
                    setUserProfile((prev: any) => prev ? { ...prev, name: newName } : null);
                    localStorage.setItem('nagar_seva_reporter_name', newName);
                    showToast(lang === 'en' ? 'Display name updated successfully!' : 'नाम सफलतापूर्वक अपडेट किया गया!');
                  } catch (err: any) {
                    console.error('Error saving updated name to Firestore:', err);
                    showToast(lang === 'en' ? 'Failed to save updated name.' : 'नाम सहेजने में असमर्थ।', 'error');
                  }
                }
              }}
            />
          )}

          {isDetail && activeDetailId && (
            <IssueDetailPage
              issueId={activeDetailId}
              reporterId={reporterId}
              navigateTo={navigateTo}
              showToast={showToast}
              fetchIssues={fetchIssues}
              lang={lang}
            />
          )}

          {isAssistant && (
            <AICivicAssistantPage
              issues={issues}
              userLocation={userLocation}
              userId={reporterId}
              navigateTo={navigateTo}
              lang={lang}
            />
          )}
        </main>
      </div>

      {/* Footer */}
      <footer className="bg-white border-t border-[#e2e8f0] py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 {t.appName}. {lang === 'en' ? 'Hyperlocal Community Infrastructure Platform.' : 'हाइपरलोकल सामुदायिक बुनियादी ढांचा मंच।'}</p>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 font-semibold text-[#1a56db]">
              <Shield className="w-4 h-4" />
              {lang === 'en' ? 'Satyameva Jayate' : 'सत्यमेव जयते'}
            </span>
            <span className="text-slate-300">|</span>
            <span>{lang === 'en' ? 'Developed for National Civic Hackathon' : 'राष्ट्रीय नागरिक हैकाथॉन के लिए विकसित'}</span>
          </div>
        </div>
      </footer>

      {/* Custom interactive profile overlay modal */}
      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl p-6 relative overflow-hidden space-y-6">
            <button 
              onClick={() => setProfileModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="bg-amber-100 text-amber-800 p-2.5 rounded-xl text-xl">🏆</div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {lang === 'en' ? 'Your Civic Profile' : 'आपकी नागरिक प्रोफ़ाइल'}
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                  {lang === 'en' ? 'Citizen Hero Dashboard' : 'नागरिक हीरो डैशबोर्ड'}
                </p>
              </div>
            </div>

            {/* Name Input */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">
                {lang === 'en' ? 'Customize Your Leaderboard Name' : 'लीडरबोर्ड पर अपना नाम बदलें'}
              </label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={modalReporterName} 
                  onChange={(e) => setModalReporterName(e.target.value)} 
                  placeholder={lang === 'en' ? 'Enter custom citizen name...' : 'कस्टम नागरिक नाम दर्ज करें...'}
                  className="flex-1 px-3.5 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#1a56db]/20 focus:bg-white"
                />
                <button 
                  onClick={async () => {
                    if (user && modalReporterName.trim()) {
                      try {
                        const userRef = doc(db, 'users', user.uid);
                        await updateDoc(userRef, { name: modalReporterName.trim() });
                        setUserProfile((prev: any) => prev ? { ...prev, name: modalReporterName.trim() } : null);
                        localStorage.setItem('nagar_seva_reporter_name', modalReporterName.trim());
                        showToast(lang === 'en' ? 'Display name updated successfully!' : 'नाम सफलतापूर्वक अपडेट किया गया!');
                        setProfileModalOpen(false);
                      } catch (err: any) {
                        console.error('Error saving updated name to Firestore:', err);
                        showToast(lang === 'en' ? 'Failed to save updated name.' : 'नाम सहेजने में असमर्थ।', 'error');
                      }
                    } else {
                      showToast(lang === 'en' ? 'Name cannot be empty.' : 'नाम खाली नहीं हो सकता।', 'error');
                    }
                  }}
                  className="bg-[#1a56db] hover:bg-[#1140a3] text-white text-xs font-bold px-4 rounded-xl shadow-sm transition-all"
                >
                  {lang === 'en' ? 'Save' : 'सहेजें'}
                </button>
              </div>
              <p className="text-[9px] text-slate-400">
                {lang === 'en' ? 'Deterministic ID:' : 'पहचान संख्या:'} <span className="font-mono">{reporterId}</span>
              </p>
            </div>

            {/* Level Badge details */}
            {(() => {
              const badge = getLevelBadge(myScore);
              return (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xl">{badge.icon}</span>
                      <span className="text-xs font-black text-slate-700 uppercase tracking-wide">
                        {lang === 'en' ? `Rank: ${badge.name}` : `रैंक: ${badge.name === 'Bronze Citizen' ? 'कांस्य नागरिक' : badge.name === 'Silver Citizen' ? 'रजत नागरिक' : badge.name === 'Gold Citizen' ? 'स्वर्ण नागरिक' : 'प्लैटिनम नागरिक'}`}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                      {lang === 'en' ? 'Level' : 'स्तर'} {myScore < 20 ? 1 : myScore < 50 ? 2 : myScore < 100 ? 3 : 4}
                    </span>
                  </div>
                  {/* Progress bar */}
                  <div className="space-y-1">
                    <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500 rounded-full transition-all duration-500" style={{ width: `${badge.progress}%` }}></div>
                    </div>
                    <div className="flex justify-between text-[9px] text-slate-400 font-bold">
                      <span>
                        {lang === 'en' ? `Next Rank: ${badge.nextLevel}` : `अगली रैंक: ${badge.nextLevel === 'Silver' ? 'रजत' : badge.nextLevel === 'Gold' ? 'स्वर्ण' : badge.nextLevel === 'Platinum' ? 'प्लैटिनम' : 'शीर्ष'}`}
                      </span>
                      <span>{Math.round(badge.progress)}%</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Stats Breakdown */}
            <div className="space-y-2">
              <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">
                {lang === 'en' ? 'Score Telemetry Breakdown' : 'नागरिक स्कोर विवरण'}
              </h4>
              <div className="grid grid-cols-3 gap-2">
                {(() => {
                  const userIssues = issues.filter(i => i.reporter_id === reporterId);
                  const reports = userIssues.length;
                  const votes = userIssues.reduce((sum, i) => sum + (i.votes || 0), 0);
                  const resolved = userIssues.filter(i => i.status === 'Resolved').length;

                  return (
                    <>
                      <div className="bg-slate-50/60 border border-slate-100 rounded-xl p-2.5 text-center">
                        <span className="text-lg block">📝</span>
                        <span className="text-xs font-black text-slate-800 block mt-1">{reports}</span>
                        <span className="text-[8px] font-bold text-slate-400 uppercase block mt-0.5">
                          {lang === 'en' ? 'Reports (+10)' : 'शिकायतें (+10)'}
                        </span>
                      </div>
                      <div className="bg-slate-50/60 border border-slate-100 rounded-xl p-2.5 text-center">
                        <span className="text-lg block">👍</span>
                        <span className="text-xs font-black text-slate-800 block mt-1">{votes}</span>
                        <span className="text-[8px] font-bold text-slate-400 uppercase block mt-0.5">
                          {lang === 'en' ? 'Upvotes (+2)' : 'समर्थन (+2)'}
                        </span>
                      </div>
                      <div className="bg-slate-50/60 border border-slate-100 rounded-xl p-2.5 text-center">
                        <span className="text-lg block">✅</span>
                        <span className="text-xs font-black text-slate-800 block mt-1">{resolved}</span>
                        <span className="text-[8px] font-bold text-slate-400 uppercase block mt-0.5">
                          {lang === 'en' ? 'Resolved (+5)' : 'समाधान (+5)'}
                        </span>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}

// --- SUBCOMPONENTS ---

// 1. LANDING PAGE
function LandingPage({
  issues,
  navigateTo,
  user,
  userProfile,
  lang = 'en'
}: {
  issues: Issue[];
  navigateTo: (h: string) => void;
  user: any;
  userProfile: any;
  lang?: 'en' | 'hi';
}) {
  const t = translations[lang];

  // core platform benefits/features
  const features = [
    {
      emoji: '🎙️',
      title: lang === 'en' ? 'Bilingual Voice Reports' : 'द्विभाषी वॉयस रिपोर्ट',
      desc: lang === 'en' 
        ? 'Speak your issue in Hindi or English. Our integrated voice recognition transcribes details instantly.'
        : 'हिंदी या अंग्रेजी में अपनी समस्या बोलें। हमारी एकीकृत आवाज पहचान तुरंत विवरण लिख देती है।',
      color: 'from-blue-500/10 to-indigo-500/10 text-blue-600'
    },
    {
      emoji: '🤖',
      title: lang === 'en' ? 'Gemini AI Vision Assessment' : 'जेमिनी एआई विजन मूल्यांकन',
      desc: lang === 'en'
        ? 'Upload photo evidence. Gemini analyzes severity, categorizes issues, and suggests immediate safety guidelines.'
        : 'फोटो साक्ष्य अपलोड करें। जेमिनी गंभीरता का विश्लेषण करता है, समस्याओं को वर्गीकृत करता है और तत्काल सुरक्षा उपाय सुझाता है।',
      color: 'from-purple-500/10 to-pink-500/10 text-purple-600'
    },
    {
      emoji: '🛡️',
      title: lang === 'en' ? 'Anti-Spam Voter Verification' : 'एंटी-स्पैम वोटर सत्यापन',
      desc: lang === 'en'
        ? 'Prevent fake reporting. Nearby citizens upvote valid issues to verify them, prioritizing real local issues.'
        : 'फर्जी रिपोर्टिंग रोकें। वास्तविक स्थानीय मुद्दों को प्राथमिकता देते हुए, आस-पास के नागरिक पुष्टि करने के लिए वोट करते हैं।',
      color: 'from-emerald-500/10 to-teal-500/10 text-emerald-600'
    },
    {
      emoji: '🏆',
      title: lang === 'en' ? 'Civic Gamification & Levels' : 'नागरिक गेमीफिकेशन और स्तर',
      desc: lang === 'en'
        ? 'Earn +10 points for filing, +5 for verification, and +15 for resolution. Rise from Vigilant Citizen to Nagar Guardian!'
        : 'फाइल करने के लिए +10 अंक, सत्यापन के लिए +5 और समाधान के लिए +15 अंक अर्जित करें। नागरिक से नगर संरक्षक बनें!',
      color: 'from-amber-500/10 to-orange-500/10 text-amber-600'
    }
  ];

  // How It Works Steps
  const steps = [
    {
      num: '01',
      title: lang === 'en' ? 'Report in Seconds' : 'सेकंड में रिपोर्ट करें',
      desc: lang === 'en' ? 'Snap a photo or speak your mind to log a localized issue.' : 'एक फोटो लें या अपनी बात बोलकर स्थानीय समस्या दर्ज करें।',
      icon: '📸'
    },
    {
      num: '02',
      title: lang === 'en' ? 'Gemini AI Triages' : 'जेमिनी एआई वर्गीकरण',
      desc: lang === 'en' ? 'AI processes the image, tags severity, and alerts department.' : 'एआई छवि का विश्लेषण करता है, गंभीरता को टैग करता है और विभाग को सचेत करता है।',
      icon: '🧠'
    },
    {
      num: '03',
      title: lang === 'en' ? 'Neighbors Verify' : 'पड़ोसी सत्यापित करते हैं',
      desc: lang === 'en' ? 'Local community members upvote and confirm the issue exists.' : 'स्थानीय समुदाय के सदस्य वोट करके समस्या के अस्तित्व की पुष्टि करते हैं।',
      icon: '👍'
    },
    {
      num: '04',
      title: lang === 'en' ? 'Resolve & Earn' : 'समाधान करें और कमाएं',
      desc: lang === 'en' ? 'Officer updates status. Reporter confirms to claim civic points!' : 'अधिकारी स्थिति अपडेट करते हैं। रिपोर्टर नागरिक अंकों का दावा करने की पुष्टि करता है।',
      icon: '🎉'
    }
  ];

  return (
    <div className="flex-1 flex flex-col bg-slate-50/50">
      {/* 3D-styled Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#1a56db]/8 via-slate-50 to-slate-50 py-16 sm:py-24 border-b border-slate-100 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          {/* Hero Left Content */}
          <motion.div 
            className="lg:col-span-7 space-y-6"
            initial="hidden"
            animate="visible"
            variants={{
              hidden: { opacity: 0, x: -30 },
              visible: { 
                opacity: 1, 
                x: 0,
                transition: {
                  staggerChildren: 0.12,
                  delayChildren: 0.1,
                  duration: 0.8,
                  ease: [0.16, 1, 0.3, 1]
                }
              }
            }}
          >
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 15 },
                visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100 } }
              }}
              className="inline-flex items-center gap-2 px-3 py-1 bg-blue-100 border border-blue-200 text-[#1a56db] rounded-full text-xs font-extrabold uppercase tracking-wide animate-pulse"
            >
              🌐 {lang === 'en' ? 'Hyperlocal Civic Tech Platform' : 'हाइपरलोकल नागरिक मंच'}
            </motion.div>
            
            <motion.h1 
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }
              }}
              className="text-4xl sm:text-5xl lg:text-6xl font-black text-[#0f172a] leading-tight tracking-tight"
            >
              {lang === 'en' ? 'Your Voice,' : 'आपका अधिकार,'} <span className="text-[#1a56db]">{lang === 'en' ? 'Your City' : 'आपका शहर'}</span>
              <span className="block mt-2 text-xl sm:text-2xl lg:text-3xl font-bold text-slate-600 font-sans leading-normal">
                {lang === 'en' ? 'Report civic issues. Track resolution in real time.' : 'नागरिक समस्याओं की शिकायत करें। वास्तविक समय में समाधान ट्रैक करें।'}
              </span>
            </motion.h1>

            <motion.p 
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }
              }}
              className="text-base sm:text-lg text-slate-500 max-w-xl font-medium"
            >
              {lang === 'en' 
                ? 'NagarSeva empowers Indian citizens to directly report local issues like potholed roads, faulty streetlights, sewage leaks, or dumped garbage. Backed by real-time tracking, upvotes, and Gemini AI analysis.'
                : 'नगरसेवा भारतीय नागरिकों को गड्ढों वाली सड़कों, खराब स्ट्रीटलाइट्स, सीवेज लीक या फेंके गए कचरे जैसी स्थानीय समस्याओं की सीधे रिपोर्ट करने का अधिकार देती है। जो रियल-टाइम ट्रैकिंग, समर्थन और जेमिनी एआई विश्लेषण द्वारा समर्थित है।'}
            </motion.p>

            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }
              }}
              className="flex flex-col sm:flex-row gap-4 pt-2"
            >
              <button
                onClick={() => {
                  if (!user || !userProfile) {
                    navigateTo('#/auth');
                  } else {
                    navigateTo('#/report');
                  }
                }}
                className="bg-[#1a56db] hover:bg-[#1140a3] text-white font-bold text-base px-8 py-4 rounded-xl flex items-center justify-center gap-2.5 shadow-lg shadow-blue-500/20 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
              >
                <PlusCircle className="w-5 h-5" />
                {t.reportCivicIssueNow}
              </button>
              <button
                onClick={() => {
                  if (!user || !userProfile) {
                    navigateTo('#/auth');
                  } else {
                    navigateTo('#/map');
                  }
                }}
                className="bg-white hover:bg-slate-50 text-[#1a56db] border-2 border-[#1a56db] font-bold text-base px-8 py-4 rounded-xl flex items-center justify-center gap-2 shadow-sm hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
              >
                <MapPin className="w-5 h-5 text-[#1a56db]" />
                {t.exploreLiveIssuesMap}
              </button>
            </motion.div>
          </motion.div>

          {/* Hero Right: High Fidelity Aesthetic Live Mockup */}
          <motion.div 
            className="lg:col-span-5 flex justify-center"
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 1.2, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="relative w-full max-w-[420px] bg-white border border-[#e2e8f0] rounded-3xl shadow-2xl overflow-hidden p-6 space-y-6">
              
              {/* Leaderboard Profile Card Mockup */}
              <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-2xl p-4 shadow-md space-y-3 relative overflow-hidden">
                <div className="absolute right-0 top-0 transform translate-x-4 -translate-y-4 w-28 h-28 bg-white/10 rounded-full blur-xl pointer-events-none"></div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl bg-white/20 p-1.5 rounded-lg">🏅</span>
                    <div>
                      <h4 className="text-xs font-bold text-blue-100 uppercase tracking-wider">
                        {lang === 'en' ? 'Active Champion' : 'सक्रिय चैंपियन'}
                      </h4>
                      <p className="text-sm font-extrabold truncate">
                        {userProfile ? userProfile.name : 'Aarav (Sardar Ward)'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-bold">
                      Level 3
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/15 flex justify-between items-center text-xs">
                  <div>
                    <span className="text-[9px] text-blue-100 block font-bold uppercase tracking-wide">
                      {lang === 'en' ? 'Civic Score' : 'नागरिक स्कोर'}
                    </span>
                    <strong className="text-base font-black">
                      {userProfile ? calculateCivicScore(userProfile.id, issues) : '145'} PTS
                    </strong>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] text-blue-100 block font-bold uppercase tracking-wide">
                      {lang === 'en' ? 'Ward Rank' : 'वार्ड रैंक'}
                    </span>
                    <strong className="text-base font-black">#4</strong>
                  </div>
                </div>
              </div>

              {/* Graphical representation of live municipal updates inside landing */}
              <div className="space-y-3">
                <div className="flex justify-between items-center px-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                    {lang === 'en' ? 'HYPERLOCAL DISPATCH FEED' : 'हाइपरलोकल फीड'}
                  </span>
                  <span className="text-[9px] text-[#1a56db] font-bold">Wards: Live</span>
                </div>

                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 flex items-start gap-3">
                  <span className="text-xl shrink-0">🕳️</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <h5 className="text-xs font-extrabold text-slate-800">
                        {lang === 'en' ? 'Pothole Fixed' : 'गड्ढा ठीक हुआ'}
                      </h5>
                      <span className="text-[9px] bg-green-100 text-green-800 px-1.5 py-0.5 rounded font-black uppercase shrink-0">
                        {lang === 'en' ? 'Resolved' : 'समाधान हुआ'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">MG Road crossing opposite Metro Pillar 24...</p>
                    <span className="text-[9px] text-[#1a56db] font-bold flex items-center gap-1 mt-1">
                      <CheckCircle className="w-3 h-3 text-[#16a34a]" /> +15 Civic Score Dispatched
                    </span>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 flex items-start gap-3 opacity-90">
                  <span className="text-xl shrink-0">💡</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <h5 className="text-xs font-extrabold text-slate-800">
                        {lang === 'en' ? 'Streetlight Action' : 'स्ट्रीटलाइट कार्रवाई'}
                      </h5>
                      <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-black uppercase shrink-0">
                        {lang === 'en' ? 'In Progress' : 'जारी है'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">Flickering streetlight park Sector 4 walkway...</p>
                    <span className="text-[9px] text-[#16a34a] font-bold flex items-center gap-1 mt-1">
                      <Clock className="w-3 h-3" /> Dispatched to Power Grid Authority
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-center pt-2">
                <p className="text-[10px] text-slate-400 font-medium">
                  {lang === 'en' 
                    ? '⚡ Real-time synchronization secured by municipal cloud ledger' 
                    : '⚡ नगर निगम क्लाउड लेजर द्वारा सुरक्षित रियल-टाइम सिंक्रनाइज़ेशन'}
                </p>
              </div>
            </div>
          </motion.div>

        </div>
      </section>

      {/* Redesigned Bento Grid Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-xs font-extrabold uppercase tracking-widest text-[#1a56db]">
              {lang === 'en' ? 'Modern Civic Engineering' : 'आधुनिक नागरिक इंजीनियरिंग'}
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              {lang === 'en' ? 'Engineered for Real Indian Neighborhoods' : 'वास्तविक भारतीय पड़ोस के लिए निर्मित'}
            </h2>
            <p className="text-sm text-slate-500 font-medium leading-relaxed">
              {lang === 'en' 
                ? 'Empowering communities through robust decentralized workflows, smart Gemini analysis, and instant transparency.'
                : 'मजबूत विकेन्द्रीकृत कार्यप्रवाह, स्मार्ट जेमिनी विश्लेषण और त्वरित पारदर्शिता के माध्यम से समुदायों को सशक्त बनाना।'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
            {features.map((feat, index) => (
              <div 
                key={index} 
                className="bg-slate-50 border border-slate-100 hover:border-slate-200 p-8 rounded-3xl transition-all duration-300 flex gap-5 group hover:shadow-lg hover:shadow-slate-100"
              >
                <div className={`p-4 rounded-2xl bg-gradient-to-br ${feat.color} text-3xl h-16 w-16 shrink-0 flex items-center justify-center font-sans`}>
                  {feat.emoji}
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-extrabold text-slate-800 tracking-tight group-hover:text-[#1a56db] transition-colors">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-slate-500 font-medium leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* "How It Works" Workflow Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-slate-50/40 border-b border-slate-100">
        <div className="max-w-7xl mx-auto space-y-16">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-xs font-extrabold uppercase tracking-widest text-[#1a56db]">
              {lang === 'en' ? 'Transparent Lifecycle' : 'पारदर्शी जीवनचक्र'}
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              {lang === 'en' ? 'How NagarSeva Powers Resolution' : 'नगरसेवा समाधान को कैसे गति देती है'}
            </h2>
            <p className="text-sm text-slate-500 font-medium">
              {lang === 'en' ? 'A structured and verified pipeline that ensures municipal issues actually get closed.' : 'एक व्यवस्थित और सत्यापित प्रक्रिया जो सुनिश्चित करती है कि नागरिक समस्याओं का वास्तव में समाधान हो।'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 relative">
            {steps.map((st, idx) => (
              <div key={idx} className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4 relative group hover:border-blue-100 transition-colors">
                <div className="absolute top-4 right-4 text-3xl font-black text-slate-100 tracking-wider">
                  {st.num}
                </div>
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 text-2xl flex items-center justify-center font-sans">
                  {st.icon}
                </div>
                <div className="space-y-1">
                  <h4 className="text-base font-extrabold text-slate-800 tracking-tight group-hover:text-[#1a56db] transition-colors">
                    {st.title}
                  </h4>
                  <p className="text-xs text-slate-400 font-medium leading-relaxed">
                    {st.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Banner at the bottom of the feed */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 flex-1 flex flex-col">
        <div className="mt-12 bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-3xl p-8 sm:p-12 shadow-xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="absolute right-0 bottom-0 transform translate-x-12 translate-y-12 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>
          <div className="space-y-3 relative z-10 max-w-xl text-center md:text-left">
            <h3 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
              {lang === 'en' ? 'Be the Hero Your Ward Needs' : 'अपने वार्ड के हीरो बनें'}
            </h3>
            <p className="text-blue-100 text-sm font-medium">
              {lang === 'en' 
                ? 'Join thousands of Delhi citizens reporting and solving local problems together in real-time.'
                : 'रियल-टाइम में स्थानीय समस्याओं को हल करने और रिपोर्ट करने वाले हजारों दिल्ली नागरिकों में शामिल हों।'}
            </p>
          </div>
          <button
            onClick={() => {
              if (!user || !userProfile) {
                navigateTo('#/auth');
              } else {
                navigateTo('#/report');
              }
            }}
            className="bg-white hover:bg-slate-50 text-blue-700 font-extrabold text-base px-8 py-4 rounded-xl shadow-lg hover:shadow-xl transition-all hover:-translate-y-0.5 cursor-pointer shrink-0 z-10"
          >
            {t.reportCivicIssueNow}
          </button>
        </div>
      </section>
    </div>
  );
}

// 2. REPORT ISSUE PAGE
function ReportIssuePage({
  reporterId, reporterName, navigateTo, showToast, fetchIssues, issues, lang = 'en', userLocation
}: {
  reporterId: string;
  reporterName: string;
  navigateTo: (h: string) => void;
  showToast: (m: string, t?: 'success' | 'error') => void;
  fetchIssues: () => void;
  issues: Issue[];
  lang?: 'en' | 'hi';
  userLocation?: { lat: number; lng: number } | null;
}) {
  const t = translations[lang];
  const [step, setStep] = useState<number>(1);
  const [loadingLocation, setLoadingLocation] = useState<boolean>(false);
  const [latitude, setLatitude] = useState<number | null>(userLocation ? userLocation.lat : 28.6139);
  const [longitude, setLongitude] = useState<number | null>(userLocation ? userLocation.lng : 77.2090);
  const [address, setAddress] = useState<string>('');
  const [geoDetails, setGeoDetails] = useState<{
    area?: string;
    city?: string;
    state?: string;
    pincode?: string;
    landmark?: string;
  }>({});

  useEffect(() => {
    if (userLocation && latitude === null && longitude === null) {
      setLatitude(userLocation.lat);
      setLongitude(userLocation.lng);
      reverseGeocode(userLocation.lat, userLocation.lng);
    }
  }, [userLocation]);
  
  // Find open issues within 500m of user
  const nearbyOpenIssues = useMemo(() => {
    if (!latitude || !longitude || !issues) return [];
    return issues.filter(issue => {
      if (issue.status === 'Resolved') return false; // only alert on open/in-progress issues
      const dist = calculateDistanceInMeters(latitude, longitude, issue.latitude, issue.longitude);
      return dist <= 500;
    });
  }, [latitude, longitude, issues]);

  // Issue parameters
  const [category, setCategory] = useState<string>('Pothole');
  const [description, setDescription] = useState<string>('');
  const [urgency, setUrgency] = useState<string>('Medium');
  
  // Image & Gemini state
  const [photo, setPhoto] = useState<string | null>(null);
  const [analyzingImage, setAnalyzingImage] = useState<boolean>(false);
  const [aiResult, setAiResult] = useState<{
    confirmed_category: string;
    severity: string;
    confidence: number;
    analysis: string;
  } | null>(null);

  // New Unified AI Insight Card and Duplicate state (Priority 6 & 7)
  const [analyzingIssue, setAnalyzingIssue] = useState<boolean>(false);
  const [aiInsightResult, setAiInsightResult] = useState<{
    ai_category: string;
    ai_severity: string;
    ai_priority_score: number;
    ai_confidence: number;
    ai_estimated_resolution_time: string;
    ai_reasoning: string;
    ai_suggested_department: string;
    ai_suggested_resolution: string;
    ai_duplicate_detection: {
      is_duplicate: boolean;
      confidence: number;
      duplicate_issue_id: string;
      reasoning: string;
    };
  } | null>(null);

  const runUnifiedAiAnalysis = async () => {
    if (!latitude || !longitude || !description.trim()) return;
    setAnalyzingIssue(true);
    try {
      const res = await fetch('/api/gemini/analyze-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          description,
          latitude,
          longitude,
          imageBase64: photo,
          mimeType: photo ? (photo.startsWith('data:video/') ? 'video/mp4' : 'image/jpeg') : null,
          existingIssues: issues.map(i => ({
            id: i.id,
            category: i.category,
            description: i.description,
            latitude: i.latitude,
            longitude: i.longitude,
            status: i.status
          }))
        })
      });

      if (res.ok) {
        const data = await res.json();
        setAiInsightResult(data);
      } else {
        console.error('Unified analysis endpoint failed');
      }
    } catch (err) {
      console.error('Error in runUnifiedAiAnalysis:', err);
    } finally {
      setAnalyzingIssue(false);
    }
  };

  useEffect(() => {
    if (step === 4 && !aiInsightResult && !analyzingIssue) {
      runUnifiedAiAnalysis();
    }
  }, [step]);

  // Voice recording state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const recognitionRef = useRef<any | null>(null);

  const reportMapRef = useRef<HTMLDivElement | null>(null);
  const reportMapInstance = useRef<any | null>(null);
  const reportMarkerInstance = useRef<any | null>(null);

  // Handle step switches or Leaflet map loading inside Step 1
  useEffect(() => {
    if (step !== 1 || !reportMapRef.current) return;

    const L = (window as any).L;
    if (!L) return;

    // Default to New Delhi if not set
    const initialLat = latitude || 28.6139;
    const initialLng = longitude || 77.2090;

    if (!reportMapInstance.current) {
      reportMapInstance.current = L.map(reportMapRef.current).setView([initialLat, initialLng], 14);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(reportMapInstance.current);

      reportMarkerInstance.current = L.marker([initialLat, initialLng], {
        draggable: true
      }).addTo(reportMapInstance.current);

      // Handle marker dragend
      reportMarkerInstance.current.on('dragend', async (e: any) => {
        const marker = e.target;
        const position = marker.getLatLng();
        setLatitude(position.lat);
        setLongitude(position.lng);
        await reverseGeocode(position.lat, position.lng);
      });
    } else {
      reportMapInstance.current.setView([initialLat, initialLng], 14);
      reportMarkerInstance.current.setLatLng([initialLat, initialLng]);
    }

    // Invalidate size on mount to make sure tiles load correctly
    setTimeout(() => {
      if (reportMapInstance.current) reportMapInstance.current.invalidateSize();
    }, 200);

    const resizeObserver = new ResizeObserver(() => {
      if (reportMapInstance.current) reportMapInstance.current.invalidateSize();
    });
    resizeObserver.observe(reportMapRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, [step]);

  // Reverse geocode using OpenStreetMap free Nominatim API
  const reverseGeocode = async (lat: number, lng: number) => {
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`, {
        headers: {
          'User-Agent': 'NagarSeva-Civic-Tech-Applet'
        }
      });
      if (response.ok) {
        const data = await response.json();
        setAddress(data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        if (data.address) {
          const addr = data.address;
          setGeoDetails({
            area: addr.suburb || addr.neighbourhood || addr.residential || addr.village || addr.subdistrict || '',
            city: addr.city || addr.town || addr.municipality || addr.district || '',
            state: addr.state || '',
            pincode: addr.postcode || '',
            landmark: addr.amenity || addr.landmark || addr.shop || addr.historic || addr.road || ''
          });
        }
      } else {
        setAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      }
    } catch (e) {
      setAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    }
  };

  // Get current browser location
  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      showToast(lang === 'en' ? 'Geolocation is not supported by your browser.' : 'आपके ब्राउज़र द्वारा जियोलोकेशन समर्थित नहीं है।', 'error');
      return;
    }

    setLoadingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude: lat, longitude: lng } = position.coords;
        setLatitude(lat);
        setLongitude(lng);
        await reverseGeocode(lat, lng);

        // Update map marker
        if (reportMapInstance.current && reportMarkerInstance.current) {
          const latLng = new (window as any).L.LatLng(lat, lng);
          reportMarkerInstance.current.setLatLng(latLng);
          reportMapInstance.current.setView(latLng, 16);
        }
        setLoadingLocation(false);
        showToast(lang === 'en' ? 'Successfully detected your location!' : 'सफलतापूर्वक आपके स्थान का पता लगा लिया गया है!');
      },
      (error) => {
        console.error(error);
        setLoadingLocation(false);
        showToast(lang === 'en' ? 'Could not acquire location. Please drop pin manually.' : 'स्थान प्राप्त नहीं किया जा सका। कृपया पिन को मैन्युअल रूप से छोड़ें।', 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Handle Photo/Video input / base64 extraction
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size limit (max 50MB for video to avoid browser crash on base64)
    if (file.size > 50 * 1024 * 1024) {
      showToast(lang === 'en' ? 'File too large. Max 50MB.' : 'फ़ाइल बहुत बड़ी है। अधिकतम 50MB।', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      let base64 = reader.result as string;
      if (file.type.startsWith('image/')) {
        try {
          base64 = await compressImage(base64, 1024, 1024, 0.75);
        } catch (compressErr) {
          console.error('Image compression failed:', compressErr);
        }
      }
      setPhoto(base64);
      setAiResult(null); // reset analysis

      if (file.type.startsWith('video/')) {
        showToast(lang === 'en' ? 'Video evidence loaded.' : 'वीडियो साक्ष्य लोड किया गया।');
        // AI Analysis currently skipped for video locally in this prototype
        setAiResult({
           confirmed_category: '',
           severity: 'Medium',
           confidence: 100,
           analysis: 'Video evidence attached. AI analysis for video streams is pending manual review.'
        });
      } else {
        // Trigger Gemini Image Analysis
        await runGeminiAnalysis(base64, file.type);
      }
    };
    reader.readAsDataURL(file);
  };

  // Call server-side Gemini Vision proxy to keep key fully hidden
  const runGeminiAnalysis = async (base64: string, mimeType: string) => {
    setAnalyzingImage(true);
    try {
      const res = await fetch('/api/gemini/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType })
      });

      if (res.ok) {
        const data = await res.json();
        setAiResult(data);
        // Autoselect category if suggested
        if (data.confirmed_category) {
          const matchingCategory = CATEGORIES.find(c => c.id.toLowerCase() === data.confirmed_category.toLowerCase() || c.id.replace(' ', '_').toLowerCase() === data.confirmed_category.toLowerCase());
          if (matchingCategory) {
            setCategory(matchingCategory.id);
          }
        }
        // Autoselect urgency based on visual analysis severity estimate
        if (data.severity) {
          const matchingUrgency = URGENCY_LEVELS.find(u => u.id.toLowerCase() === data.severity.toLowerCase());
          if (matchingUrgency) {
            setUrgency(matchingUrgency.id);
          }
        }
        showToast(lang === 'en' ? 'Gemini Image analysis complete!' : 'जेमिनी छवि विश्लेषण पूरा हुआ!');
      } else {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to analyze');
      }
    } catch (e: any) {
      console.error(e);
      showToast(lang === 'en' ? 'Gemini is busy, you can still submit manually.' : 'जेमिनी व्यस्त है, आप अभी भी मैन्युअल रूप से सबमिट कर सकते हैं।', 'error');
    } finally {
      setAnalyzingImage(false);
    }
  };

  // Handle Web Speech Voice Transcription
  const toggleRecording = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast('Speech recognition not supported in your browser.', 'error');
      return;
    }

    if (isRecording) {
      if (recognitionRef.current) recognitionRef.current.stop();
      setIsRecording(false);
      return;
    }

    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'; // Robust speech transcription matching toggle language
    rec.interimResults = false;

    rec.onstart = () => {
      setIsRecording(true);
      showToast(lang === 'en' ? 'Listening... Speak in Hindi or English.' : 'सुन रहा हूँ... हिंदी या अंग्रेजी में बोलें।');
    };

    rec.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setDescription((prev) => prev ? `${prev} ${transcript}` : transcript);
      showToast(lang === 'en' ? 'Voice transcription loaded successfully.' : 'आवाज प्रतिलेखन सफलतापूर्वक लोड किया गया।');
    };

    rec.onerror = (e: any) => {
      console.error(e);
      setIsRecording(false);
      showToast((lang === 'en' ? 'Speech error: ' : 'भाषण त्रुटि: ') + e.error, 'error');
    };

    rec.onend = () => {
      setIsRecording(false);
    };

    recognitionRef.current = rec;
    rec.start();
  };

  // Form submission directly to Firestore
  const [submitting, setSubmitting] = useState<boolean>(false);
  const handleSubmit = async () => {
    if (!latitude || !longitude) {
      showToast(lang === 'en' ? 'Please specify a location in Step 1 first.' : 'कृपया पहले चरण 1 में स्थान निर्दिष्ट करें।', 'error');
      return;
    }
    if (!description.trim()) {
      showToast(lang === 'en' ? 'Please provide a description in Step 2.' : 'कृपया चरण 2 में विवरण प्रदान करें।', 'error');
      return;
    }

    setSubmitting(true);
    try {
      // 1. Fetch AI Suggested municipal resolution details
      let ai_resolution_suggestion = null;
      try {
        const suggRes = await fetch('/api/gemini/suggest-resolution', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category,
            description,
            urgency,
            ai_severity: aiResult?.severity || null
          })
        });
        if (suggRes.ok) {
          const suggData = await suggRes.json();
          ai_resolution_suggestion = suggData.suggestion;
        }
      } catch (err) {
        console.error('Failed to fetch AI resolution suggestion:', err);
      }

      // 2. Build complete Firestore Issue entity
      const issueId = 'issue_' + Math.random().toString(36).substring(2, 15);
      const newIssue = {
        id: issueId,
        category,
        description,
        latitude: Number(latitude),
        longitude: Number(longitude),
        address: address || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
        urgency,
        photo_url: photo,
        ai_category: aiInsightResult?.ai_category || aiResult?.confirmed_category || category,
        ai_severity: aiInsightResult?.ai_severity || aiResult?.severity || urgency,
        ai_analysis: aiInsightResult?.ai_reasoning || aiResult?.analysis || null,
        ai_priority_score: aiInsightResult?.ai_priority_score || (urgency === 'Critical' ? 90 : urgency === 'High' ? 70 : urgency === 'Medium' ? 45 : 20),
        ai_confidence: aiInsightResult?.ai_confidence || aiResult?.confidence || 85,
        ai_estimated_resolution_time: aiInsightResult?.ai_estimated_resolution_time || '3-5 business days',
        ai_reasoning: aiInsightResult?.ai_reasoning || 'Default AI statistical analysis.',
        ai_suggested_department: aiInsightResult?.ai_suggested_department || 'Municipal Public Works',
        ai_suggested_resolution: aiInsightResult?.ai_suggested_resolution || ai_resolution_suggestion || 'Department dispatch for civic repairs.',
        status: 'Open',
        votes: 0,
        reporter_id: reporterId,
        reporter_name: reporterName,
        created_at: new Date().toISOString(),
        resolved_at: null,
        status_history: [
          { status: 'Open', timestamp: new Date().toISOString() }
        ],
        voted_users: []
      };

      // 3. Set document in Firestore
      await setDoc(doc(db, 'issues', issueId), newIssue);
      showToast(lang === 'en' ? 'Civic issue submitted successfully!' : 'नागरिक समस्या सफलतापूर्वक दर्ज की गई!');
      navigateTo(`#/issue/${issueId}`);
    } catch (e: any) {
      console.error('Firestore submission failed:', e);
      showToast(e.message || (lang === 'en' ? 'Error submitting report to Firestore' : 'फायरस्टोर में रिपोर्ट सबमिट करने में त्रुटि'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 sm:py-12 w-full flex-1 flex flex-col justify-between">
      {/* Step Header */}
      <div className="mb-8">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0f172a] text-center">
          {lang === 'en' ? 'Report a Civic Issue' : 'नागरिक समस्या की शिकायत करें'}
        </h2>
        <p className="text-sm text-slate-500 text-center mt-1">
          {lang === 'en' ? 'Provide clear hyperlocal context to let municipal officers resolve fast.' : 'त्वरित समाधान के लिए सटीक स्थानीय संदर्भ प्रदान करें।'}
        </p>
        
        {/* Step Indicator */}
        <div className="flex items-center justify-center gap-2 mt-6">
          {[1, 2, 3, 4].map((s) => (
            <React.Fragment key={s}>
              <div
                onClick={() => {
                  if (s < step) setStep(s);
                }}
                className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all cursor-pointer ${
                  s === step
                    ? 'bg-[#1a56db] text-white border-[#1a56db] scale-110 shadow-sm'
                    : s < step
                    ? 'bg-green-100 text-[#16a34a] border-green-200'
                    : 'bg-white text-slate-400 border-slate-200'
                }`}
              >
                {s < step ? <CheckSquare className="w-4 h-4" /> : s}
              </div>
              {s < 4 && <div className={`h-1 w-12 rounded ${s < step ? 'bg-green-300' : 'bg-slate-200'}`}></div>}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* STEP CONTENT CONTAINER */}
      <div className="bg-white border border-[#e2e8f0] rounded-2xl p-6 sm:p-8 shadow-sm flex-1 mb-8">
        
        {/* STEP 1: LOCATION */}
        {step === 1 && (
          <div className="space-y-5 animate-fade-in">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <MapPin className="text-[#1a56db]" />
                {lang === 'en' ? 'Step 1: Set Exact Location' : 'चरण 1: सटीक स्थान निर्धारित करें'}
              </h3>
              <button
                type="button"
                onClick={getCurrentLocation}
                disabled={loadingLocation}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-[#1a56db] rounded-xl text-xs font-bold border border-blue-200 transition-colors disabled:opacity-50"
              >
                {loadingLocation ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Layers className="w-3.5 h-3.5" />}
                {lang === 'en' ? 'Use My Location' : 'मेरे स्थान का उपयोग करें'}
              </button>
            </div>

            {nearbyOpenIssues.length > 0 && (
              <div className="bg-[#fffbeb] border border-amber-200/60 rounded-2xl p-4 flex gap-3 relative overflow-hidden animate-fade-in">
                <div className="text-xl shrink-0 select-none">⚠️</div>
                <div className="space-y-1">
                  <h4 className="text-xs font-black text-amber-900 uppercase tracking-wide">
                    {lang === 'en' ? 'Hyperlocal Civic Alert' : 'हाइपरलोकल नागरिक अलर्ट'}
                  </h4>
                  <p className="text-xs text-amber-700 leading-relaxed font-medium">
                    {lang === 'en' ? (
                      <>We detected <span className="font-extrabold text-amber-900">{nearbyOpenIssues.length} active issues</span> within 500m of this location. Please confirm if your problem is already logged below:</>
                    ) : (
                      <>हमें इस स्थान के 500 मीटर के भीतर <span className="font-extrabold text-amber-900">{nearbyOpenIssues.length} सक्रिय समस्याएं</span> मिली हैं। कृपया पुष्टि करें कि क्या आपकी समस्या पहले से नीचे दर्ज है:</>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    {nearbyOpenIssues.map(issue => (
                      <button
                        key={issue.id}
                        type="button"
                        onClick={() => navigateTo(`#/issue/${issue.id}`)}
                        className="bg-white hover:bg-amber-50 border border-amber-200/50 text-[10px] font-bold text-amber-900 px-2.5 py-1 rounded-lg transition-colors inline-flex items-center gap-1 shadow-sm cursor-pointer"
                      >
                        <span>{getCategoryEmoji(issue.category)}</span>
                        <span>{issue.category} ({Math.round(calculateDistanceInMeters(latitude!, longitude!, issue.latitude, issue.longitude))}m {lang === 'en' ? 'away' : 'दूर'})</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-xl overflow-hidden border border-slate-100 h-[280px] sm:h-[320px]">
              <div ref={reportMapRef} className="w-full h-full"></div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider">
                  {lang === 'en' ? 'Detected Landmark Address' : 'पता लगाया गया लैंडमार्क पता'}
                </span>
                <p className="text-sm text-slate-700 font-medium mt-1 leading-relaxed">
                  {address || (latitude && longitude ? `Latitude: ${latitude.toFixed(6)}, Longitude: ${longitude.toFixed(6)}` : (lang === 'en' ? 'Please drag the pin to set location.' : 'स्थान सेट करने के लिए कृपया पिन खींचें।'))}
                </p>
              </div>

              {geoDetails.city && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 bg-blue-50/40 p-3.5 rounded-xl border border-blue-100/60 animate-fade-in text-[11px] mt-2">
                  {geoDetails.area && (
                    <div>
                      <span className="font-extrabold text-[9px] uppercase text-blue-700 block tracking-wider">{lang === 'en' ? 'Area / Suburb' : 'मोहल्ला / क्षेत्र'}</span>
                      <span className="font-medium text-blue-950 block mt-0.5 truncate" title={geoDetails.area}>{geoDetails.area}</span>
                    </div>
                  )}
                  {geoDetails.city && (
                    <div>
                      <span className="font-extrabold text-[9px] uppercase text-blue-700 block tracking-wider">{lang === 'en' ? 'City / District' : 'शहर / जिला'}</span>
                      <span className="font-medium text-blue-950 block mt-0.5 truncate" title={geoDetails.city}>{geoDetails.city}</span>
                    </div>
                  )}
                  {geoDetails.state && (
                    <div>
                      <span className="font-extrabold text-[9px] uppercase text-blue-700 block tracking-wider">{lang === 'en' ? 'State' : 'राज्य'}</span>
                      <span className="font-medium text-blue-950 block mt-0.5 truncate" title={geoDetails.state}>{geoDetails.state}</span>
                    </div>
                  )}
                  {geoDetails.pincode && (
                    <div>
                      <span className="font-extrabold text-[9px] uppercase text-blue-700 block tracking-wider">{lang === 'en' ? 'Postal PIN' : 'पिन कोड'}</span>
                      <span className="font-medium text-blue-950 block mt-0.5">{geoDetails.pincode}</span>
                    </div>
                  )}
                  {geoDetails.landmark && (
                    <div className="col-span-2 sm:col-span-4 mt-1 bg-white/80 px-2.5 py-1.5 rounded-lg border border-blue-100">
                      <span className="font-extrabold text-[9px] uppercase text-slate-400 block tracking-wider">{lang === 'en' ? 'Detected Landmark / Road' : 'पता लगाया गया लैंडमार्क / सड़क'}</span>
                      <span className="font-semibold text-slate-700 block mt-0.5 truncate" title={geoDetails.landmark}>{geoDetails.landmark}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 2: DETAILS */}
        {step === 2 && (
          <div className="space-y-6">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
              <AlertTriangle className="text-amber-500" />
              {lang === 'en' ? 'Step 2: Add Issue Details' : 'चरण 2: समस्या का विवरण जोड़ें'}
            </h3>

            {/* Category selection visual grid */}
            <div>
              <label className="text-xs font-extrabold uppercase text-slate-400 tracking-wider">{t.chooseCategory}</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-2">
                {CATEGORIES.map(cat => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex items-center gap-2 p-3 rounded-xl border transition-all text-sm font-bold ${
                      category === cat.id
                        ? `${cat.color} scale-102 ring-2 ring-[#1a56db]/20`
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-xl shrink-0">{cat.icon}</span>
                    <div className="min-w-0 text-left">
                      <span className="block truncate">{lang === 'en' ? cat.label : cat.hindi}</span>
                      <span className="block text-[9px] text-slate-400 font-semibold">{lang === 'en' ? cat.hindi : cat.label}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Description Textarea with Voice Recognition */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-extrabold uppercase text-slate-400 tracking-wider">{t.provideDetails}</label>
                <button
                  type="button"
                  onClick={toggleRecording}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                    isRecording
                      ? 'bg-red-100 text-red-700 border-red-200 animate-pulse'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200'
                  }`}
                >
                  {isRecording ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#1a56db]" />}
                  {isRecording ? t.stopListening : t.speakDetails}
                </button>
              </div>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.describeIssuePlaceholder}
                className="w-full h-32 p-4 border border-slate-200 rounded-xl bg-slate-50 text-slate-800 placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#1a56db]/20 focus:bg-white focus:border-[#1a56db]"
              ></textarea>
            </div>

            {/* Urgency selection */}
            <div>
              <label className="text-xs font-extrabold uppercase text-slate-400 tracking-wider">{t.urgencyLevel}</label>
              <div className="grid grid-cols-4 gap-2 mt-2">
                {URGENCY_LEVELS.map(urg => (
                  <button
                    key={urg.id}
                    type="button"
                    onClick={() => setUrgency(urg.id)}
                    className={`p-3.5 rounded-xl text-xs font-bold text-center border transition-all ${
                      urgency === urg.id
                        ? `${urg.color} ring-2 ring-[#1a56db]/20 scale-102`
                        : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    {urg.id === 'Critical' ? t.critical : (urg.id === 'High' ? t.high : (urg.id === 'Medium' ? t.medium : t.low))}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: PHOTO/VIDEO UPLOAD */}
        {step === 3 && (
          <div className="space-y-6">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
              <ImageIcon className="text-[#1a56db]" />
              {lang === 'en' ? 'Step 3: Upload Live Evidence Media' : 'चरण 3: लाइव सबूत मीडिया अपलोड करें'}
            </h3>

            {/* Upload Area */}
            <div className="border-2 border-dashed border-slate-200 hover:border-[#1a56db]/50 rounded-2xl p-6 transition-colors bg-slate-50 flex flex-col items-center text-center cursor-pointer relative">
              <input
                type="file"
                accept="image/*, video/*"
                onChange={handlePhotoUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <div className="bg-white p-3 rounded-full border border-slate-100 shadow-sm text-slate-400 mb-3">
                <ImageIcon className="w-6 h-6 text-[#1a56db]" />
              </div>
              <h4 className="text-sm font-bold text-slate-700">
                {lang === 'en' ? 'Drag and drop media here, or browse' : 'मीडिया को यहां खींचें और छोड़ें, या ब्राउज़ करें'}
              </h4>
              <p className="text-xs text-slate-400 mt-1">
                {lang === 'en' ? 'Supports Images & Videos up to 50MB' : '50MB तक इमेज और वीडियो का समर्थन करता है'}
              </p>
            </div>

            {/* Visual Previews and Gemini Output */}
            {photo && (
              <div className="space-y-4">
                <span className="text-xs font-extrabold uppercase text-slate-400 tracking-wider">
                  {lang === 'en' ? 'Uploaded Evidence & AI Analysis' : 'अपलोड किया गया सबूत और एआई विश्लेषण'}
                </span>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  {/* Thumbnail */}
                  <div className="md:col-span-4 rounded-xl overflow-hidden border border-slate-100 max-h-[160px] flex items-center justify-center bg-black">
                    {photo.startsWith('data:video/') ? (
                      <video src={photo} controls className="w-full h-full object-cover" />
                    ) : (
                      <img src={photo} alt="Civic Evidence" className="w-full h-full object-cover" />
                    )}
                  </div>

                  {/* Gemini Analysis Output */}
                  <div className="md:col-span-8 bg-blue-50/50 border border-blue-100 rounded-xl p-4 flex flex-col justify-between">
                    {analyzingImage ? (
                      <div className="flex-1 flex flex-col items-center justify-center py-6 animate-skeleton">
                        <Loader2 className="w-6 h-6 text-[#1a56db] animate-spin mb-2" />
                        <span className="text-xs font-bold text-slate-600">{t.analyzingImage}</span>
                      </div>
                    ) : aiResult ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-blue-100 text-[#1a56db] text-[10px] font-bold rounded-full">
                            🤖 Google Gemini AI {lang === 'en' ? 'Verified' : 'सत्यापित'}
                          </span>
                          <span className="text-xs font-bold text-slate-400">{lang === 'en' ? 'Confidence' : 'विश्वास स्तर'}: {aiResult.confidence}%</span>
                        </div>
                        <div>
                          <p className="text-sm text-slate-800 font-semibold leading-snug">
                            {aiResult.analysis}
                          </p>
                          <div className="flex items-center gap-4 mt-2 border-t border-slate-200/50 pt-2 text-xs">
                            <span>{lang === 'en' ? 'Confirmed Category' : 'पुष्टीकृत श्रेणी'}: <strong className="text-blue-800">{aiResult.confirmed_category}</strong></span>
                            <span>{lang === 'en' ? 'Est. Severity' : 'अनुमानित गंभीरता'}: <strong className="text-red-700">{aiResult.severity}</strong></span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center py-6 text-slate-400 text-center">
                        <HelpCircle className="w-6 h-6 mb-2 text-slate-300" />
                        <span className="text-xs mb-3">
                          {lang === 'en' ? 'No analysis computed yet.' : 'अभी तक कोई विश्लेषण नहीं हुआ है।'}
                        </span>
                        {photo && (
                          <button
                            type="button"
                            onClick={async () => {
                              const match = photo.match(/^data:([^;]+);base64,/);
                              const mimeType = match ? match[1] : 'image/jpeg';
                              await runGeminiAnalysis(photo, mimeType);
                            }}
                            className="px-4 py-2 bg-[#1a56db] text-white text-xs font-bold rounded-xl shadow-sm hover:bg-[#1a56db]/90 active:scale-98 transition-all flex items-center gap-1.5 mx-auto"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {lang === 'en' ? 'Scan & Analyze with Gemini' : 'जेमिनी के साथ स्कैन और विश्लेषण करें'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 4: REVIEW & SUBMIT */}
        {step === 4 && (
          <div className="space-y-6">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
              <CheckSquare className="text-[#16a34a]" />
              {lang === 'en' ? 'Step 4: Final Review & Submit' : 'चरण 4: अंतिम समीक्षा और जमा करें'}
            </h3>

            {/* AI Duplicate Detection and Priority Calculations Loading State */}
            {analyzingIssue && (
              <div className="bg-blue-50/30 border border-blue-100/70 rounded-2xl p-6 flex flex-col items-center justify-center text-center space-y-3 animate-pulse">
                <Loader2 className="w-8 h-8 text-[#1a56db] animate-spin" />
                <h4 className="text-xs font-black uppercase text-blue-800 tracking-wider">
                  {lang === 'en' ? 'Running Gemini Civic Analysis & Duplication Audit...' : 'जेमिनी नागरिक विश्लेषण और डुप्लीकेशन ऑडिट चल रहा है...'}
                </h4>
                <p className="text-[11px] text-slate-400 max-w-md">
                  {lang === 'en' ? 'Comparing with nearby unresolved reports and preparing municipal routing...' : 'आस-पास की अनसुलझी रिपोर्टों की तुलना करना और नगर निगम रूटिंग की तैयारी करना...'}
                </p>
              </div>
            )}

            {/* AI Duplicate Detection Warning Banner */}
            {!analyzingIssue && aiInsightResult?.ai_duplicate_detection?.is_duplicate && (
              <div className="bg-rose-50/70 border border-rose-200/80 rounded-2xl p-5 flex gap-3.5 animate-fade-in">
                <div className="text-2xl shrink-0">⚠️</div>
                <div className="space-y-1.5 min-w-0">
                  <h4 className="text-xs font-black text-rose-900 uppercase tracking-wide">
                    {lang === 'en' ? 'Potential Duplicate Issue Detected' : 'संभावित डुप्लिकेट शिकायत का पता चला'}
                  </h4>
                  <p className="text-xs text-rose-700 leading-relaxed font-semibold">
                    {aiInsightResult.ai_duplicate_detection.reasoning}
                  </p>
                  <div className="pt-1 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => navigateTo(`#/issue/${aiInsightResult.ai_duplicate_detection.duplicate_issue_id}`)}
                      className="bg-rose-100 hover:bg-rose-200 text-rose-950 text-[10px] font-extrabold uppercase px-3.5 py-1.5 rounded-lg transition-colors border border-rose-200"
                    >
                      {lang === 'en' ? 'View Existing Issue & Upvote' : 'मौजूदा समस्या देखें और वोट दें'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Unified Review Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 leading-relaxed text-sm text-slate-700">
              <div className="space-y-4">
                <div>
                  <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">
                    {lang === 'en' ? 'Category & Urgency' : 'श्रेणी और तत्परता'}
                  </span>
                  <p className="font-bold text-slate-800 flex items-center gap-2 text-base mt-1">
                    <span>{getCategoryEmoji(category)}</span>
                    {category}
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border ${
                      urgency === 'Critical' ? 'bg-red-50 text-red-700 border-red-200' :
                      urgency === 'High' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}>
                      {urgency === 'Critical' ? t.critical : (urgency === 'High' ? t.high : (urgency === 'Medium' ? t.medium : t.low))} {lang === 'en' ? 'Urgency' : 'तत्परता'}
                    </span>
                  </p>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">
                    {lang === 'en' ? 'Report Description' : 'रिपोर्ट विवरण'}
                  </span>
                  <p className="mt-1 font-medium italic text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    "{description}"
                  </p>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">
                    {t.issueAddress}
                  </span>
                  <p className="mt-1 font-semibold text-xs flex items-start gap-1.5 text-slate-500">
                    <MapPin className="w-4 h-4 shrink-0 text-slate-400 mt-0.5" />
                    {address}
                  </p>
                </div>
              </div>

              {/* AI Predictive Insight Card and Media Preview side */}
              <div className="space-y-4">
                {/* Media Preview */}
                <div className="flex flex-col justify-center items-center p-4 bg-slate-50 border border-slate-100 rounded-2xl text-center">
                  {photo ? (
                    <div className="w-full max-h-[120px] rounded-xl overflow-hidden border border-slate-200 mb-2.5 bg-black">
                      {photo.startsWith('data:video/') ? (
                        <video src={photo} controls className="w-full h-full object-cover" />
                      ) : (
                        <img src={photo} alt="evidence" className="w-full h-full object-cover" />
                      )}
                    </div>
                  ) : (
                    <div className="p-3 bg-slate-100 text-slate-400 rounded-full mb-2 border border-slate-200/50">
                      <ImageIcon className="w-6 h-6 text-slate-300" />
                    </div>
                  )}
                  <h4 className="text-xs font-bold text-slate-700">
                    {photo ? (lang === 'en' ? 'Evidence Media Loaded' : 'सबूत मीडिया लोड की गई') : (lang === 'en' ? 'No Photo Uploaded' : 'कोई फोटो अपलोड नहीं की गई')}
                  </h4>
                </div>

                {/* Gemini Instant Route Card */}
                {!analyzingIssue && aiInsightResult && (
                  <div className="bg-[#f0f9ff] border border-sky-100 rounded-2xl p-5 space-y-3.5 animate-fade-in">
                    <div className="flex items-center justify-between border-b border-sky-200/40 pb-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase text-sky-800 tracking-wider">
                        🤖 Google Gemini AI Route Audit
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-bold text-sky-600 bg-white px-2 py-0.5 rounded-full border border-sky-100">
                          Score: {aiInsightResult.ai_priority_score}/100
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-[11px]">
                      <div>
                        <span className="text-slate-400 font-bold uppercase text-[9px] tracking-wide block">{lang === 'en' ? 'Suggested Department' : 'सुझाया गया विभाग'}</span>
                        <span className="font-extrabold text-slate-700 block mt-0.5 truncate" title={aiInsightResult.ai_suggested_department}>{aiInsightResult.ai_suggested_department}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-bold uppercase text-[9px] tracking-wide block">{lang === 'en' ? 'Est. Resolution Time' : 'अनुमानित समाधान समय'}</span>
                        <span className="font-extrabold text-slate-700 block mt-0.5" title={aiInsightResult.ai_estimated_resolution_time}>{aiInsightResult.ai_estimated_resolution_time}</span>
                      </div>
                    </div>

                    <div className="bg-white/80 p-2.5 rounded-xl border border-sky-100/50 text-xs">
                      <span className="text-sky-700 font-black uppercase text-[9px] tracking-wide block mb-1">{lang === 'en' ? 'Recommended Resolution Track' : 'अनुशंसित समाधान ट्रैक'}</span>
                      <p className="text-slate-600 font-medium leading-normal">{aiInsightResult.ai_suggested_resolution}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      </div>

      {/* FOOTER ACTIONS */}
      <div className="flex justify-between items-center bg-slate-100 p-4 rounded-2xl border border-slate-200">
        <button
          type="button"
          disabled={step === 1}
          onClick={() => setStep((prev) => prev - 1)}
          className="px-6 py-3 bg-white text-slate-600 border border-slate-300 rounded-xl text-sm font-bold shadow-sm transition-all hover:bg-slate-50 disabled:opacity-40"
        >
          {lang === 'en' ? 'Previous Step' : 'पिछला चरण'}
        </button>

        {step < 4 ? (
          <button
            type="button"
            onClick={() => {
              if (step === 1 && (!latitude || !longitude)) {
                showToast(lang === 'en' ? 'Please select a valid location marker.' : 'कृपया एक मान्य स्थान मार्कर चुनें।', 'error');
                return;
              }
              if (step === 2 && !description.trim()) {
                showToast(lang === 'en' ? 'Please type or record a description.' : 'कृपया एक विवरण टाइप या रिकॉर्ड करें।', 'error');
                return;
              }
              setStep((prev) => prev + 1);
            }}
            className="px-6 py-3 bg-[#1a56db] hover:bg-[#1140a3] text-white rounded-xl text-sm font-bold shadow-sm flex items-center gap-1.5 transition-all"
          >
            {lang === 'en' ? 'Continue' : 'जारी रखें'}
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="px-8 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-bold shadow-sm flex items-center gap-2 transition-all disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Submit Report
          </button>
        )}
      </div>
    </div>
  );
}

// 3. LIVE MAP PAGE (FULL SCREEN MAP)
function LiveMapPage({
  issues, navigateTo, fetchIssues, lang = 'en', userLocation
}: {
  issues: Issue[];
  navigateTo: (h: string) => void;
  fetchIssues: () => void;
  lang?: 'en' | 'hi';
  userLocation?: { lat: number; lng: number } | null;
}) {
  const t = translations[lang];
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [selectedUrgency, setSelectedUrgency] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [aiSearchLoading, setAiSearchLoading] = useState<boolean>(false);
  const [aiSearchResults, setAiSearchResults] = useState<string[] | null>(null);

  const handleAiSearch = async () => {
    if (!searchQuery.trim()) {
      setAiSearchResults(null);
      return;
    }
    setAiSearchLoading(true);
    try {
      const res = await fetch('/api/gemini/universal-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: searchQuery,
          issues: issues.map(i => ({
            id: i.id,
            category: i.category,
            address: i.address,
            description: i.description,
            status: i.status,
            urgency: i.urgency,
            created_at: i.created_at
          }))
        })
      });
      if (res.ok) {
        const data = await res.json();
        setAiSearchResults(data.matchedIssueIds || []);
      }
    } catch (error) {
      console.error('AI search failed:', error);
    } finally {
      setAiSearchLoading(false);
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    setAiSearchResults(null);
  };

  const fullMapRef = useRef<HTMLDivElement | null>(null);
  const fullMapInstance = useRef<any | null>(null);
  const markersRef = useRef<any[]>([]);

  // Statistics live indicators on top
  const openCount = issues.filter(i => i.status === 'Open').length;
  const progressCount = issues.filter(i => i.status === 'In Progress').length;
  const resolvedCount = issues.filter(i => i.status === 'Resolved').length;

  // Filter issues
  const filteredIssues = issues.filter(issue => {
    if (aiSearchResults !== null) {
      return aiSearchResults.includes(issue.id);
    }
    const matchesCategory = selectedCategory === 'All' || issue.category === selectedCategory;
    const matchesStatus = selectedStatus === 'All' || issue.status === selectedStatus;
    const matchesUrgency = selectedUrgency === 'All' || issue.urgency === selectedUrgency;
    const matchesSearch = searchQuery === '' || 
      issue.address.toLowerCase().includes(searchQuery.toLowerCase()) || 
      issue.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesStatus && matchesUrgency && matchesSearch;
  });

  // Load Full Screen Leaflet Map
  useEffect(() => {
    if (!fullMapRef.current) return;

    const L = (window as any).L;
    if (!L) return;

    // Center map on Delhi if no issues, or first issue
    let centerLat = 28.6139;
    let centerLng = 77.2090;

    if (issues.length > 0) {
      centerLat = issues[0].latitude;
      centerLng = issues[0].longitude;
    }

    if (!fullMapInstance.current) {
      fullMapInstance.current = L.map(fullMapRef.current, {
        zoomControl: false
      }).setView([centerLat, centerLng], 12);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(fullMapInstance.current);
      L.control.zoom({ position: 'bottomright' }).addTo(fullMapInstance.current);
    }

    // Clear previous markers
    markersRef.current.forEach(marker => {
      fullMapInstance.current.removeLayer(marker);
    });
    markersRef.current = [];

    // Place filtered issue markers
    filteredIssues.forEach(issue => {
      const color = issue.status === 'Open' ? '#dc2626' : issue.status === 'In Progress' ? '#d97706' : '#16a34a';
      const emoji = getCategoryEmoji(issue.category);
      const categoryObj = CATEGORIES.find(c => c.id === issue.category);
      const displayCategory = categoryObj ? (lang === 'en' ? categoryObj.label : categoryObj.hindi) : issue.category;

      const customIcon = L.divIcon({
        html: `
          <div class="relative flex items-center justify-center w-10 h-10">
            <div class="absolute bottom-0 w-3 h-3 bg-black opacity-30 rounded-full blur-[1px] transform scale-x-150"></div>
            <div class="absolute -top-1 flex items-center justify-center w-8 h-8 rounded-full shadow-md text-white border-2 border-white transform transition duration-300 hover:scale-110" style="background-color: ${color}">
              <span class="text-sm font-sans">${emoji}</span>
            </div>
            ${issue.status === 'Open' ? `<div class="absolute -top-1 w-8 h-8 rounded-full border-2 border-red-500 animate-ping opacity-30 pointer-events-none"></div>` : ''}
          </div>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 36],
        popupAnchor: [0, -32]
      });

      const popupHtml = `
        <div class="space-y-2 min-w-[200px]">
          <div class="flex items-center gap-1.5 border-b border-slate-100 pb-1">
            <span class="text-xl">${emoji}</span>
            <strong class="text-slate-800 text-sm">${displayCategory}</strong>
          </div>
          ${issue.photo_url ? `<div class="w-full h-24 rounded-lg overflow-hidden border border-slate-100 bg-black">${issue.photo_url.startsWith('data:video/') ? `<video src="${issue.photo_url}" class="w-full h-full object-cover" muted></video>` : `<img src="${issue.photo_url}" class="w-full h-full object-cover">`}</div>` : ''}
          <p class="text-xs text-slate-500 line-clamp-2 leading-relaxed">"${issue.description}"</p>
          <div class="flex items-center justify-between text-[10px] text-slate-400 mt-2">
            <span>${lang === 'en' ? 'Votes' : 'वोट'}: <strong>${issue.votes}</strong></span>
            <span class="font-extrabold uppercase text-[#1a56db] hover:underline cursor-pointer" onclick="window.location.hash='#/issue/${issue.id}'">${lang === 'en' ? 'View Details' : 'विवरण देखें'} →</span>
          </div>
        </div>
      `;

      const marker = L.marker([issue.latitude, issue.longitude], { icon: customIcon })
        .addTo(fullMapInstance.current)
        .bindPopup(popupHtml);

      markersRef.current.push(marker);
    });

    // Invalidate size on container layout shifts
    setTimeout(() => {
      if (fullMapInstance.current) fullMapInstance.current.invalidateSize();
    }, 200);

    const resizeObserver = new ResizeObserver(() => {
      if (fullMapInstance.current) {
        fullMapInstance.current.invalidateSize();
      }
    });
    resizeObserver.observe(fullMapRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, [filteredIssues, lang]);

  return (
    <div className="flex-1 flex flex-col md:flex-row relative overflow-hidden h-[calc(100vh-4rem)]">
      
      {/* LEFT SIDEBAR (COLLAPSIBLE FILTERS) */}
      <div className={`shrink-0 w-full md:w-[320px] bg-white border-r border-[#e2e8f0] flex flex-col justify-between absolute md:relative inset-y-0 left-0 z-30 transition-transform duration-300 md:translate-x-0 ${
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-extrabold text-[#0f172a] tracking-tight">
              {lang === 'en' ? 'Filter Live Grid' : 'लाइव ग्रिड छानें'}
            </h3>
            <button
              onClick={() => setIsSidebarOpen(false)}
              className="md:hidden text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* AI Search */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider flex items-center justify-between">
              <span>{lang === 'en' ? 'AI Smart Search' : 'एआई स्मार्ट खोज'}</span>
              <Sparkles className="w-3 h-3 text-amber-500" />
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAiSearch();
                  }
                }}
                placeholder={lang === 'en' ? 'Ask anything (e.g. potholes near hospital)' : 'कुछ भी पूछें (जैसे: अस्पताल के पास गड्ढे)'}
                className="w-full text-sm p-3 pr-10 border border-slate-200 rounded-xl bg-slate-50 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1a56db]/15 focus:bg-white focus:border-[#1a56db]"
              />
              {searchQuery && (
                <button 
                  onClick={clearSearch}
                  className="absolute right-10 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={handleAiSearch}
                disabled={aiSearchLoading || !searchQuery.trim()}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 bg-[#1a56db] text-white hover:bg-blue-700 disabled:opacity-50 disabled:bg-slate-300 rounded-lg transition-all"
              >
                {aiSearchLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
              </button>
            </div>
            {aiSearchResults !== null && (
              <div className="text-[11px] font-bold text-amber-600 bg-amber-50 p-2 rounded-lg border border-amber-100 flex items-center gap-1.5 mt-2">
                <Sparkles className="w-3 h-3" />
                {aiSearchResults.length > 0 
                  ? (lang === 'en' ? `AI found ${aiSearchResults.length} matching issues.` : `एआई ने ${aiSearchResults.length} प्रासंगिक समस्याएं पाईं।`)
                  : (lang === 'en' ? `No issues matched this search.` : `इस खोज से कोई समस्या मेल नहीं खाती।`)}
              </div>
            )}
          </div>

          {/* Category Filter */}
          <div className="space-y-2">
            <label className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">
              {lang === 'en' ? 'Category' : 'श्रेणी'}
            </label>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                className={`w-full text-left text-xs font-bold px-3 py-2 rounded-lg border transition-all ${
                  selectedCategory === 'All' ? 'bg-blue-50 border-blue-200 text-[#1a56db]' : 'bg-white border-slate-100 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {lang === 'en' ? 'All Categories' : 'सभी श्रेणियां'}
              </button>
              {CATEGORIES.map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`w-full text-left text-xs font-bold px-3 py-2 rounded-lg border transition-all flex items-center justify-between ${
                    selectedCategory === cat.id ? 'bg-blue-50 border-blue-200 text-[#1a56db]' : 'bg-white border-slate-100 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span>{cat.icon}</span> {lang === 'en' ? cat.label : cat.hindi}
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold">{lang === 'en' ? cat.hindi : cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Status Filter */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">
              {lang === 'en' ? 'Status' : 'स्थिति'}
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {['All', 'Open', 'In Progress', 'Resolved'].map(st => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSelectedStatus(st)}
                  className={`p-2 rounded-lg border text-xs font-bold text-center transition-all ${
                    selectedStatus === st ? 'bg-[#1a56db] border-[#1a56db] text-white' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {st === 'All' ? (lang === 'en' ? 'All' : 'सभी') : (st === 'Open' ? t.open : (st === 'In Progress' ? t.inProgress : t.resolved))}
                </button>
              ))}
            </div>
          </div>

          {/* Urgency Filter */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">
              {lang === 'en' ? 'Urgency' : 'तत्परता'}
            </label>
            <select
              value={selectedUrgency}
              onChange={(e) => setSelectedUrgency(e.target.value)}
              className="w-full text-xs p-3 border border-slate-200 rounded-xl bg-slate-50 font-bold text-slate-700"
            >
              <option value="All">{lang === 'en' ? 'All Urgencies' : 'सभी तत्परताएं'}</option>
              {URGENCY_LEVELS.map(urg => (
                <option key={urg.id} value={urg.id}>
                  {urg.id === 'Critical' ? t.critical : (urg.id === 'High' ? t.high : (urg.id === 'Medium' ? t.medium : t.low))}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-semibold">
          <span>{lang === 'en' ? 'Pins Loaded' : 'लोड किए गए पिन'}: {filteredIssues.length}</span>
          <button
            onClick={() => {
              setSelectedCategory('All');
              setSelectedStatus('All');
              setSelectedUrgency('All');
              setSearchQuery('');
              fetchIssues();
            }}
            className="text-[#1a56db] hover:underline flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {lang === 'en' ? 'Reset Filters' : 'फ़िल्टर साफ़ करें'}
          </button>
        </div>
      </div>

      {/* FULL SCREEN MAP WORKSPACE */}
      <div className="flex-1 relative flex flex-col">
        {/* TOP LIVE STRIP OVERLAY */}
        <div className="absolute top-4 left-4 right-4 z-20 pointer-events-none flex flex-wrap gap-2 justify-between items-center">
          
          {/* Collapse toggle / Expand button */}
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="pointer-events-auto bg-white border border-[#e2e8f0] hover:bg-slate-50 p-2.5 rounded-xl shadow-md text-slate-700 flex items-center gap-2 font-bold text-xs"
          >
            <ListFilter className="w-4.5 h-4.5 text-[#1a56db]" />
            {isSidebarOpen ? (lang === 'en' ? 'Hide Filters' : 'फ़िल्टर छिपाएं') : (lang === 'en' ? 'Show Filters' : 'फ़िल्टर दिखाएं')}
          </button>

          {/* Stat Counters Overlay */}
          <div className="flex items-center gap-1.5 bg-white border border-[#e2e8f0] px-3.5 py-1.5 rounded-xl shadow-md pointer-events-auto text-xs font-bold text-slate-700">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600"></span>
              {t.open}: {openCount}
            </span>
            <span className="text-slate-300 mx-1">|</span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
              {t.inProgress}: {progressCount}
            </span>
            <span className="text-slate-300 mx-1">|</span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-green-600"></span>
              {t.resolved}: {resolvedCount}
            </span>
          </div>

        </div>

        {/* MAP CONTAINER */}
        <div ref={fullMapRef} className="flex-1 w-full h-full min-h-[400px]"></div>
      </div>
    </div>
  );
}

// 4. ISSUE DETAIL PAGE
function IssueDetailPage(props: {
  issueId: string;
  reporterId: string;
  navigateTo: (h: string) => void;
  showToast: (m: string, t?: 'success' | 'error') => void;
  fetchIssues: () => void;
  lang?: 'en' | 'hi';
}) {
  return <PremiumIssueDetailPage {...props} />;
}

function LegacyIssueDetailPage({
  issueId, reporterId, navigateTo, showToast, fetchIssues, lang = 'en'
}: {
  issueId: string;
  reporterId: string;
  navigateTo: (h: string) => void;
  showToast: (m: string, t?: 'success' | 'error') => void;
  fetchIssues: () => void;
  lang?: 'en' | 'hi';
}) {
  const t = translations[lang];
  const [issue, setIssue] = useState<Issue | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [voted, setVoted] = useState<boolean>(false);
  const [updatingStatus, setUpdatingStatus] = useState<boolean>(false);

  // New states for Priority 8 & 10 (Comments, Additional Angles, Before/After AI audits)
  const [commentText, setCommentText] = useState<string>('');
  const [postingComment, setPostingComment] = useState<boolean>(false);
  
  const [uploadingAngle, setUploadingAngle] = useState<boolean>(false);

  const [afterPhoto, setAfterPhoto] = useState<string | null>(null);
  const [verifyingResolution, setVerifyingResolution] = useState<boolean>(false);

  const handlePostComment = async () => {
    if (!commentText.trim() || !issue) return;
    setPostingComment(true);
    try {
      const docRef = doc(db, 'issues', issueId);
      const newComment = {
        id: 'comment_' + Math.random().toString(36).substring(2, 11),
        user_id: reporterId,
        user_name: localStorage.getItem('nagar_seva_reporter_name') || 'Citizen Validator',
        text: commentText.trim(),
        created_at: new Date().toISOString()
      };
      const updatedComments = [...(issue.comments || []), newComment];
      await updateDoc(docRef, { comments: updatedComments });
      setCommentText('');
      showToast(lang === 'en' ? 'Comment posted successfully!' : 'टिप्पणी सफलतापूर्वक पोस्ट की गई!');
    } catch (err) {
      console.error(err);
      showToast(lang === 'en' ? 'Failed to post comment.' : 'टिप्पणी पोस्ट करने में असमर्थ।', 'error');
    } finally {
      setPostingComment(false);
    }
  };

  const handleReportFalse = async () => {
    if (!issue) return;
    try {
      const docRef = doc(db, 'issues', issueId);
      const falseVotes = (issue.false_votes || 0) + 1;
      const updatedFalseUsers = [...(issue.false_users || []), reporterId];
      await updateDoc(docRef, {
        false_votes: falseVotes,
        false_users: updatedFalseUsers
      });
      showToast(lang === 'en' ? 'Reported as false. Municipal auditors notified.' : 'शिकायत को गलत के रूप में चिह्नित किया गया। नगर निगम लेखा परीक्षकों को सूचित किया गया।');
    } catch (err) {
      console.error(err);
      showToast(lang === 'en' ? 'Failed to report as false.' : 'गलत चिह्नित करने में असमर्थ।', 'error');
    }
  };

  const handleUploadAngle = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !issue) return;
    setUploadingAngle(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      let base64 = reader.result as string;
      if (file.type.startsWith('image/')) {
        try {
          base64 = await compressImage(base64, 1024, 1024, 0.75);
        } catch (compressErr) {
          console.error('Image compression failed:', compressErr);
        }
      }
      try {
        const docRef = doc(db, 'issues', issueId);
        const newAngle = {
          id: 'angle_' + Math.random().toString(36).substring(2, 11),
          user_id: reporterId,
          user_name: localStorage.getItem('nagar_seva_reporter_name') || 'Citizen Validator',
          photo_url: base64,
          created_at: new Date().toISOString()
        };
        const updatedAngles = [...(issue.supporting_angles || []), newAngle];
        await updateDoc(docRef, { supporting_angles: updatedAngles });
        showToast(lang === 'en' ? 'Supporting angle uploaded successfully!' : 'अतिरिक्त कोण की फोटो सफलतापूर्वक अपलोड की गई!');
      } catch (err) {
        console.error(err);
        showToast('Failed to save photo.', 'error');
      } finally {
        setUploadingAngle(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVerifyResolution = async () => {
    if (!afterPhoto || !issue) return;
    setVerifyingResolution(true);
    try {
      const res = await fetch('/api/gemini/verify-resolution', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          beforeImageBase64: issue.photo_url,
          afterImageBase64: afterPhoto
        })
      });

      if (res.ok) {
        const data = await res.json();
        const docRef = doc(db, 'issues', issueId);
        
        await updateDoc(docRef, {
          status: data.is_resolved ? 'Resolved' : issue.status,
          resolved_at: data.is_resolved ? new Date().toISOString() : issue.resolved_at,
          citizen_verified: data.is_resolved,
          resolved_audit_confidence: data.confidence,
          resolved_audit_reasoning: data.reasoning,
          status_history: data.is_resolved ? [
            ...(issue.status_history || []),
            { status: 'Resolved', timestamp: new Date().toISOString() }
          ] : (issue.status_history || [])
        });

        if (data.is_resolved) {
          showToast(lang === 'en' ? `Gemini Verified Resolution! Confidence: ${data.confidence}%` : `जेमिनी ने समाधान सत्यापित किया! विश्वास स्तर: ${data.confidence}%`);
        } else {
          showToast(lang === 'en' ? `Gemini Audit Rejected: ${data.reasoning}` : `जेमिनी ऑडिट अस्वीकृत: ${data.reasoning}`, 'error');
        }
      } else {
        showToast(lang === 'en' ? 'AI Audit failed, using manual verification.' : 'एआई ऑडिट विफल, मैन्युअल सत्यापन का उपयोग कर रहे हैं।', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error during AI verification.', 'error');
    } finally {
      setVerifyingResolution(false);
    }
  };

  const detailMapRef = useRef<HTMLDivElement | null>(null);
  const detailMapInstance = useRef<any | null>(null);

  useEffect(() => {
    setLoading(true);
    const docRef = doc(db, 'issues', issueId);
    const unsubscribeDoc = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        setIssue(docSnap.data() as Issue);
      } else {
        showToast(lang === 'en' ? 'Civic issue details not found.' : 'नागरिक शिकायत विवरण नहीं मिला।', 'error');
        navigateTo('#/');
      }
      setLoading(false);
    }, (error) => {
      console.error('Error listening to issue document:', error);
      setLoading(false);
    });

    const votedIssues = JSON.parse(localStorage.getItem('nagar_seva_voted_issues') || '[]');
    if (votedIssues.includes(issueId)) {
      setVoted(true);
    }

    return () => {
      unsubscribeDoc();
    };
  }, [issueId]);

  // Setup Leaflet mini detail map
  useEffect(() => {
    if (loading || !issue || !detailMapRef.current) return;

    const L = (window as any).L;
    if (!L) return;

    if (!detailMapInstance.current) {
      detailMapInstance.current = L.map(detailMapRef.current, {
        zoomControl: false,
        attributionControl: false
      }).setView([issue.latitude, issue.longitude], 15);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(detailMapInstance.current);
    } else {
      detailMapInstance.current.setView([issue.latitude, issue.longitude], 15);
    }

    // Set Pin Marker
    const color = issue.status === 'Open' ? '#dc2626' : issue.status === 'In Progress' ? '#d97706' : '#16a34a';
    const emoji = getCategoryEmoji(issue.category);

    const customIcon = L.divIcon({
      html: `
        <div class="relative flex items-center justify-center w-10 h-10">
          <div class="absolute bottom-0 w-3 h-3 bg-black opacity-30 rounded-full blur-[1px] transform scale-x-150"></div>
          <div class="absolute -top-1 flex items-center justify-center w-8 h-8 rounded-full shadow-md text-white border-2 border-white" style="background-color: ${color}">
            <span class="text-sm font-sans">${emoji}</span>
          </div>
        </div>
      `,
      iconSize: [40, 40],
      iconAnchor: [20, 36]
    });

    // Clear old marker layer
    detailMapInstance.current.eachLayer((layer: any) => {
      if (layer instanceof L.Marker) {
        detailMapInstance.current.removeLayer(layer);
      }
    });

    L.marker([issue.latitude, issue.longitude], { icon: customIcon }).addTo(detailMapInstance.current);

    setTimeout(() => {
      if (detailMapInstance.current) detailMapInstance.current.invalidateSize();
    }, 200);

    const resizeObserver = new ResizeObserver(() => {
      if (detailMapInstance.current) detailMapInstance.current.invalidateSize();
    });
    resizeObserver.observe(detailMapRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, [loading, issue]);

  // Vote upvote handling directly in Firestore
  const handleVote = async () => {
    if (voted || !issue) return;

    try {
      const docRef = doc(db, 'issues', issueId);
      const newVotes = (issue.votes || 0) + 1;
      const updatedVotedUsers = [...(issue.voted_users || []), reporterId];

      await updateDoc(docRef, {
        votes: newVotes,
        voted_users: updatedVotedUsers
      });

      setVoted(true);
      const votedIssues = JSON.parse(localStorage.getItem('nagar_seva_voted_issues') || '[]');
      votedIssues.push(issueId);
      localStorage.setItem('nagar_seva_voted_issues', JSON.stringify(votedIssues));

      showToast(lang === 'en' ? 'Upvote recorded! Thank you for verifying.' : 'वोट दर्ज किया गया! पुष्टि करने के लिए धन्यवाद।');
    } catch (e) {
      console.error('Firestore upvote failed:', e);
      showToast(lang === 'en' ? 'Upvote failed, try again.' : 'वोट करने में असमर्थ, पुनः प्रयास करें।', 'error');
    }
  };

  // Reporter or Admin status update support
  const handleStatusUpdate = async (newStatus: string) => {
    if (!issue) return;
    setUpdatingStatus(true);
    try {
      const docRef = doc(db, 'issues', issueId);
      const status_history = [
        ...(issue.status_history || []),
        { status: newStatus, timestamp: new Date().toISOString() }
      ];

      const updateData: any = {
        status: newStatus,
        status_history
      };

      if (newStatus === 'Resolved') {
        updateData.resolved_at = new Date().toISOString();
      } else {
        updateData.resolved_at = null;
      }

      await updateDoc(docRef, updateData);
      const statusLabel = newStatus === 'Open' ? t.open : (newStatus === 'In Progress' ? t.inProgress : t.resolved);
      showToast(lang === 'en' ? `Issue status changed to ${newStatus}!` : `शिकायत की स्थिति बदलकर ${statusLabel} कर दी गई है!`);
    } catch (e) {
      console.error('Firestore status update failed:', e);
      showToast(lang === 'en' ? 'Failed to change status.' : 'स्थिति बदलने में असमर्थ।', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Share direct hashlink copy support
  const handleShare = () => {
    const url = `${window.location.origin}${window.location.pathname}#/issue/${issueId}`;
    navigator.clipboard.writeText(url);
    showToast(lang === 'en' ? 'Direct URL copied to clipboard!' : 'डायरेक्ट यूआरएल क्लिपबोर्ड पर कॉपी किया गया!');
  };

  if (loading || !issue) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="w-10 h-10 text-[#1a56db] animate-spin mb-3" />
        <span className="text-sm font-bold text-slate-700">
          {lang === 'en' ? 'Loading issue details...' : 'शिकायत विवरण लोड हो रहा है...'}
        </span>
      </div>
    );
  }

  const timeStr = new Date(issue.created_at).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  const statusConfig = STATUS_COLORS[issue.status] || STATUS_COLORS.Open;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12 w-full space-y-8 flex-1">
      {/* Detail Header Info */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-3xl">{getCategoryEmoji(issue.category)}</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0f172a] tracking-tight">
              {(() => {
                const catObj = CATEGORIES.find(c => c.id === issue.category);
                const dispCat = catObj ? (lang === 'en' ? catObj.label : catObj.hindi) : issue.category;
                return `${dispCat} ${lang === 'en' ? 'Report' : 'रिपोर्ट'}`;
              })()}
            </h2>
            <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold uppercase ${statusConfig.badge}`}>
              {issue.status === 'Open' ? t.open : (issue.status === 'In Progress' ? t.inProgress : t.resolved)}
            </span>
          </div>
          <p className="text-xs text-slate-400 font-semibold flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" /> {lang === 'en' ? 'Filed on' : 'दर्ज किया गया'} {timeStr}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleShare}
            className="bg-white hover:bg-slate-50 text-slate-600 border border-slate-300 px-4 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-all flex items-center gap-1.5"
          >
            <Share2 className="w-4 h-4 text-slate-400" /> {lang === 'en' ? 'Share Report' : 'रिपोर्ट साझा करें'}
          </button>
          
          {/* Verification Voting CTA */}
          <button
            onClick={handleVote}
            disabled={voted}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-all flex items-center gap-2 ${
              voted
                ? 'bg-green-50 border border-green-200 text-green-700 cursor-not-allowed'
                : 'bg-[#1a56db] hover:bg-[#1140a3] text-white'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            {voted ? (lang === 'en' ? 'Upvoted & Verified!' : 'वोट और सत्यापित!') : (lang === 'en' ? `Confirm Exists (${issue.votes})` : `पुष्टि करें समस्या है (${issue.votes})`)}
          </button>
        </div>
      </div>

      {/* Main Column Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Details & Evidence */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Description Card */}
          <div className="bg-white border border-[#e2e8f0] rounded-2xl p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold uppercase text-slate-400 tracking-wider">
              {lang === 'en' ? 'Citizen Description' : 'नागरिक विवरण'}
            </h3>
            <p className="text-base text-slate-700 leading-relaxed font-medium">
              "{issue.description}"
            </p>
            <div className="flex items-start gap-1.5 text-xs text-slate-500 font-semibold bg-slate-50 p-3 rounded-xl border border-slate-100">
              <MapPin className="w-4.5 h-4.5 shrink-0 text-slate-400 mt-0.5" />
              <span>{issue.address}</span>
            </div>
          </div>

          {/* Photo/Video Evidence visual */}
          {issue.photo_url && (
            <div className="bg-white border border-[#e2e8f0] rounded-2xl p-4 shadow-sm">
              <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider block mb-3">
                {lang === 'en' ? 'Submitted Visual Evidence' : 'प्रस्तुत दृश्य प्रमाण'}
              </span>
              <div className="rounded-xl overflow-hidden border border-slate-100 bg-black max-h-[350px] flex justify-center">
                {issue.photo_url.startsWith('data:video/') ? (
                  <video src={issue.photo_url} controls className="w-full h-full object-contain" />
                ) : (
                  <img src={issue.photo_url} alt="Civic Evidence" className="w-full h-full object-contain" />
                )}
              </div>
            </div>
          )}

          {/* Status Timeline */}
          <div className="bg-white border border-[#e2e8f0] rounded-2xl p-6 shadow-sm space-y-5">
            <h3 className="text-sm font-extrabold uppercase text-slate-400 tracking-wider">
              {lang === 'en' ? 'Resolution Status Timeline' : 'समाधान स्थिति समयरेखा'}
            </h3>
            
            <div className="space-y-4">
              {['Open', 'In Progress', 'Resolved'].map((step, idx) => {
                const historyItem = issue.status_history?.find(h => h.status === step);
                const isActive = issue.status === step;
                const isCompleted = issue.status_history?.some(h => h.status === step);

                return (
                  <div key={step} className="flex items-start gap-4">
                    {/* Visual Line connector */}
                    <div className="flex flex-col items-center shrink-0">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center border-2 text-xs font-bold ${
                        isActive
                          ? 'bg-[#1a56db] text-white border-[#1a56db] ring-4 ring-blue-50'
                          : isCompleted
                          ? 'bg-green-100 text-[#16a34a] border-green-200'
                          : 'bg-white text-slate-300 border-slate-200'
                      }`}>
                        {idx + 1}
                      </div>
                      {idx < 2 && (
                        <div className={`w-0.5 h-10 ${
                          isCompleted && issue.status_history?.some(h => h.status === ['Open', 'In Progress', 'Resolved'][idx+1])
                            ? 'bg-green-300'
                            : 'bg-slate-200'
                        }`}></div>
                      )}
                    </div>

                    <div className="pt-0.5 min-w-0">
                      <h4 className={`text-sm font-extrabold ${isActive ? 'text-[#0f172a]' : 'text-slate-500'}`}>
                        {step === 'Open' 
                          ? (lang === 'en' ? 'Report Logged' : 'शिकायत दर्ज की गई') 
                          : step === 'In Progress' 
                          ? (lang === 'en' ? 'Assigned and Dispatched' : 'कार्य सौंपा और भेजा गया') 
                          : (lang === 'en' ? 'Issue Resolved' : 'समस्या हल की गई')}
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {historyItem 
                          ? `${lang === 'en' ? 'Updated on' : 'अपडेट किया गया'} ${new Date(historyItem.timestamp).toLocaleDateString('en-IN', {
                              day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                            })}`
                          : (lang === 'en' ? 'Awaiting scheduled progress dispatch...' : 'निर्धारित प्रगति प्रेषण की प्रतीक्षा की जा रही है...')}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Community Verification & Interaction Hub (Priority 8 & 10) */}
          <div className="bg-white border border-[#e2e8f0] rounded-2xl p-6 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <h3 className="text-sm font-black uppercase text-slate-800 tracking-wider">
                {lang === 'en' ? 'Community Verification Hub' : 'सामुदायिक सत्यापन केंद्र'}
              </h3>
              <span className="text-[10px] font-extrabold uppercase bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full border border-indigo-100">
                {lang === 'en' ? 'Citizen Led' : 'नागरिक नेतृत्व'}
              </span>
            </div>

            {/* Interactive Verification Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleVote}
                disabled={voted}
                className={`w-full p-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border transition-all ${
                  voted
                    ? 'bg-emerald-50 border-emerald-100 text-emerald-700 cursor-not-allowed'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>👍</span>
                {voted ? (lang === 'en' ? 'Confirmed Exists' : 'अस्तित्व की पुष्टि की') : (lang === 'en' ? `Confirm Issue (${issue.votes || 0})` : `शिकायत की पुष्टि करें (${issue.votes || 0})`)}
              </button>

              <button
                type="button"
                onClick={handleReportFalse}
                disabled={issue.false_users?.includes(reporterId)}
                className={`w-full p-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border transition-all ${
                  issue.false_users?.includes(reporterId)
                    ? 'bg-rose-50 border-rose-100 text-rose-700 cursor-not-allowed'
                    : 'bg-slate-50 border-slate-200 text-rose-600 hover:bg-rose-100/50'
                }`}
              >
                <span>⚠️</span>
                {issue.false_users?.includes(reporterId) ? (lang === 'en' ? 'Reported False' : 'गलत रिपोर्ट की गई') : (lang === 'en' ? `Flag as False / Spam (${issue.false_votes || 0})` : `गलत / स्पैम चिह्नित करें (${issue.false_votes || 0})`)}
              </button>
            </div>

            {/* Before / After AI Verification (Priority 10) */}
            {issue.status === 'Resolved' && !issue.citizen_verified && (
              <div className="bg-emerald-50/40 border border-emerald-100 rounded-2xl p-5 space-y-4 animate-fade-in">
                <div className="flex items-center gap-1.5 text-emerald-800">
                  <span className="text-lg">🛠️</span>
                  <h4 className="text-xs font-black uppercase tracking-wider">
                    {lang === 'en' ? 'Before & After AI Resolution Audit' : 'समाधान पूर्व और पश्चात एआई ऑडिट'}
                  </h4>
                </div>
                <p className="text-[11px] text-emerald-800 font-semibold leading-normal">
                  {lang === 'en' 
                    ? 'Upload an "After Repair" photo to submit this issue for a comparative Gemini visual audit and secure official verification.'
                    : 'तुलनात्मक जेमिनी विजुअल ऑडिट और आधिकारिक सत्यापन के लिए एक "मरम्मत के बाद" की फोटो अपलोड करें।'}
                </p>

                {/* Drag / Upload input */}
                <div className="border-2 border-dashed border-emerald-200 hover:border-emerald-400 rounded-xl p-4 bg-white/70 flex flex-col items-center justify-center text-center cursor-pointer relative">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onloadend = async () => {
                          let base64 = reader.result as string;
                          if (file.type.startsWith('image/')) {
                            try {
                              base64 = await compressImage(base64, 1024, 1024, 0.75);
                            } catch (compressErr) {
                              console.error('Image compression failed:', compressErr);
                            }
                          }
                          setAfterPhoto(base64);
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <span className="text-2xl mb-1">📸</span>
                  <span className="text-[10px] font-bold text-emerald-900 uppercase">
                    {afterPhoto ? (lang === 'en' ? 'After Photo Loaded' : 'बाद की फोटो लोड की गई') : (lang === 'en' ? 'Select After Image' : 'मरम्मत के बाद की फोटो चुनें')}
                  </span>
                </div>

                {afterPhoto && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <span className="text-[9px] font-bold uppercase text-slate-400 block mb-1">{lang === 'en' ? 'Before Image' : 'पहले की फोटो'}</span>
                        <div className="rounded-lg overflow-hidden h-[90px] border border-slate-200 bg-black">
                          <img src={issue.photo_url || undefined} alt="Before" className="w-full h-full object-cover" />
                        </div>
                      </div>
                      <div>
                        <span className="text-[9px] font-bold uppercase text-emerald-600 block mb-1">{lang === 'en' ? 'After Image' : 'बाद की फोटो'}</span>
                        <div className="rounded-lg overflow-hidden h-[90px] border border-emerald-200 bg-black">
                          <img src={afterPhoto} alt="After" className="w-full h-full object-cover" />
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={verifyingResolution}
                      onClick={handleVerifyResolution}
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wide rounded-xl shadow transition-all flex items-center justify-center gap-2"
                    >
                      {verifyingResolution ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          {lang === 'en' ? 'Gemini Auditing Fix...' : 'जेमिनी समाधान का ऑडिट कर रहा है...'}
                        </>
                      ) : (
                        <>
                          <span>🤖</span>
                          {lang === 'en' ? 'Run Gemini AI Verification' : 'जेमिनी एआई सत्यापन चलाएं'}
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Supporting Angle Upload (First-hand Crowd Verification) */}
            <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">
                  {lang === 'en' ? 'Submit Another Angle / Evidence' : 'अतिरिक्त कोण / सबूत जमा करें'}
                </span>
                {uploadingAngle && <Loader2 className="w-3 h-3 text-[#1a56db] animate-spin" />}
              </div>
              <div className="relative border border-dashed border-slate-200 hover:border-indigo-400 rounded-lg py-2.5 px-3 bg-white text-center cursor-pointer flex items-center justify-center gap-2 transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadAngle}
                  disabled={uploadingAngle}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <span className="text-xs text-indigo-600 font-extrabold">📸 {lang === 'en' ? 'Upload Visual Update Angle' : 'अतिरिक्त सबूत फोटो जोड़ें'}</span>
              </div>
            </div>

            {/* Comment Form */}
            <div className="space-y-3">
              <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider block">
                {lang === 'en' ? 'Citizen Validation Feed' : 'नागरिक सत्यापन फीड'}
              </span>
              <div className="flex gap-2">
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={lang === 'en' ? 'Add validation notes or status updates...' : 'सत्यापन नोट या स्थिति अपडेट जोड़ें...'}
                  rows={2}
                  className="flex-1 p-3 text-xs bg-slate-50 hover:bg-slate-100/50 focus:bg-white border border-slate-200 focus:border-indigo-400 rounded-xl focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={handlePostComment}
                  disabled={postingComment || !commentText.trim()}
                  className="px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white disabled:text-slate-400 rounded-xl text-xs font-bold transition-colors shrink-0"
                >
                  {postingComment ? <Loader2 className="w-4 h-4 animate-spin" /> : (lang === 'en' ? 'Post' : 'भेजें')}
                </button>
              </div>
            </div>

            {/* Verification Feed (Combined Comments & Angles) */}
            <div className="space-y-3.5 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {(!issue.comments?.length && !issue.supporting_angles?.length) ? (
                <div className="text-center py-6 text-slate-400 text-xs italic">
                  {lang === 'en' ? 'No validation updates yet. Be the first to confirm.' : 'अभी तक कोई सत्यापन अपडेट नहीं है। पुष्टि करने वाले पहले व्यक्ति बनें।'}
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Render supporting angles first */}
                  {issue.supporting_angles?.map((ang: any) => (
                    <div key={ang.id} className="bg-slate-50 border border-slate-100 p-3 rounded-xl space-y-2 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-extrabold text-slate-700">📸 {ang.user_name}</span>
                        <span className="text-[9px] text-slate-400 font-medium">
                          {new Date(ang.created_at).toLocaleDateString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-[10px] text-indigo-700 font-extrabold uppercase tracking-wide">
                        {lang === 'en' ? 'Alternative Angle Evidence Uploaded' : 'अतिरिक्त कोण प्रमाण अपलोड किया गया'}
                      </p>
                      <div className="rounded-lg overflow-hidden border border-slate-150 max-h-[140px] bg-black">
                        <img src={ang.photo_url} alt="Additional angle" className="w-full h-full object-cover" />
                      </div>
                    </div>
                  ))}

                  {/* Render comments */}
                  {issue.comments?.map((com: any) => (
                    <div key={com.id} className="bg-slate-50 border border-slate-100 p-3 rounded-xl space-y-1 text-xs">
                      <div className="flex justify-between items-center border-b border-slate-100/50 pb-1">
                        <span className="font-extrabold text-slate-700">💬 {com.user_name}</span>
                        <span className="text-[9px] text-slate-400 font-medium">
                          {new Date(com.created_at).toLocaleDateString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-slate-600 font-medium leading-relaxed">{com.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Right Column: AI Analysis & Location Map */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Gemini AI Assessment Core Insight Card (Priority 6) */}
          <div className="bg-[#f0f9ff] border border-blue-100 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-blue-200/40 pb-3">
              <div className="flex items-center gap-1.5">
                <span className="text-lg">🤖</span>
                <h3 className="text-sm font-black uppercase text-blue-900 tracking-wider">
                  {lang === 'en' ? 'Gemini Civic Intelligence' : 'जेमिनी नागरिक खुफिया'}
                </h3>
              </div>
              <span className="text-[10px] font-extrabold uppercase bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full border border-blue-200">
                {lang === 'en' ? 'Live Audit' : 'लाइव ऑडिट'}
              </span>
            </div>

            {/* Before/After Resolution Verification Badge (Priority 10) */}
            {issue.citizen_verified && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2 animate-fade-in">
                <div className="flex items-center gap-1.5 text-emerald-800">
                  <span className="text-base">🏆</span>
                  <span className="font-black text-xs uppercase tracking-wider">{lang === 'en' ? 'Gemini Certified Fix' : 'जेमिनी प्रमाणित समाधान'}</span>
                  <span className="ml-auto text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                    {issue.resolved_audit_confidence}% {lang === 'en' ? 'Match' : 'मिलान'}
                  </span>
                </div>
                <p className="text-[11px] text-emerald-700 leading-relaxed font-semibold">
                  {issue.resolved_audit_reasoning || (lang === 'en' ? 'Before & After visual analysis confirms the civic repair has been completed successfully.' : 'सटीक दृश्य विश्लेषण पुष्टि करता है कि मरम्मत सफलतापूर्वक पूरी हो गई है।')}
                </p>
              </div>
            )}

            <div className="space-y-4 text-xs text-slate-700">
              {/* Priority Scoring Dial / Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                  <span>{lang === 'en' ? 'AI Priority Score' : 'एआई प्राथमिकता स्कोर'}</span>
                  <span className="font-extrabold text-blue-800">{issue.ai_priority_score || (issue.urgency === 'Critical' ? 92 : issue.urgency === 'High' ? 74 : issue.urgency === 'Medium' ? 48 : 25)}/100</span>
                </div>
                <div className="w-full bg-slate-200/70 h-2.5 rounded-full overflow-hidden border border-slate-100 flex shadow-inner">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${
                      (issue.ai_priority_score || (issue.urgency === 'Critical' ? 92 : issue.urgency === 'High' ? 74 : issue.urgency === 'Medium' ? 48 : 25)) > 75 ? 'bg-rose-500' : 
                      (issue.ai_priority_score || (issue.urgency === 'Critical' ? 92 : issue.urgency === 'High' ? 74 : issue.urgency === 'Medium' ? 48 : 25)) > 45 ? 'bg-amber-500' : 'bg-green-500'
                    }`} 
                    style={{ width: `${issue.ai_priority_score || (issue.urgency === 'Critical' ? 92 : issue.urgency === 'High' ? 74 : issue.urgency === 'Medium' ? 48 : 25)}%` }}
                  />
                </div>
              </div>

              {/* Param Grid */}
              <div className="grid grid-cols-2 gap-3.5 bg-white/70 p-3.5 rounded-xl border border-blue-50/80 text-[11px]">
                <div>
                  <span className="text-slate-400 font-bold block uppercase text-[9px] tracking-wide">
                    {lang === 'en' ? 'Assigned Dept' : 'नियुक्त विभाग'}
                  </span>
                  <strong className="text-slate-800 font-extrabold block mt-0.5 truncate" title={issue.ai_suggested_department || 'Municipal Public Works'}>
                    🏢 {issue.ai_suggested_department || 'Municipal Public Works'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block uppercase text-[9px] tracking-wide">
                    {lang === 'en' ? 'Est. Fix Time' : 'अनुमानित समय'}
                  </span>
                  <strong className="text-slate-800 font-extrabold block mt-0.5">
                    ⏱️ {issue.ai_estimated_resolution_time || '3-5 business days'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block uppercase text-[9px] tracking-wide">
                    {lang === 'en' ? 'AI Confidence' : 'एआई विश्वास स्तर'}
                  </span>
                  <strong className="text-slate-800 font-extrabold block mt-0.5">
                    🎯 {issue.ai_confidence || 85}%
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block uppercase text-[9px] tracking-wide">
                    {lang === 'en' ? 'Urgency Audit' : 'गंभीरता ऑडिट'}
                  </span>
                  <strong className={`font-extrabold block mt-0.5 ${issue.urgency === 'Critical' ? 'text-rose-600' : issue.urgency === 'High' ? 'text-amber-600' : 'text-slate-600'}`}>
                    ⚠️ {issue.urgency === 'Critical' ? t.critical : (issue.urgency === 'High' ? t.high : (issue.urgency === 'Medium' ? t.medium : t.low))}
                  </strong>
                </div>
              </div>

              {/* Assessment text */}
              <div className="space-y-1">
                <span className="text-slate-400 font-bold uppercase text-[9px] tracking-wide block">
                  {lang === 'en' ? 'Gemini Visual reasoning' : 'जेमिनी विजुअल रीजनिंग'}
                </span>
                <p className="text-slate-700 font-medium leading-relaxed bg-white/55 p-3 rounded-xl border border-blue-50 text-[11px] italic">
                  "{issue.ai_analysis || issue.ai_reasoning || (lang === 'en' ? 'Manual report logged. Telemetry metrics verified via crowd confirmation.' : 'मैनुअल रिपोर्ट दर्ज की गई। भीड़ की पुष्टि के माध्यम से सत्यापित टेलीमेट्री मेट्रिक्स।')}"
                </p>
              </div>

              {/* Recommended Action Track */}
              <div className="space-y-1 pt-1">
                <span className="text-blue-800 font-black uppercase text-[9px] tracking-wide block">
                  {lang === 'en' ? 'Recommended Resolution Track' : 'अनुशंसित समाधान ट्रैक'}
                </span>
                <p className="text-slate-600 font-medium leading-relaxed bg-blue-100/40 p-3 rounded-xl border border-blue-200/30 text-[11px]">
                  {issue.ai_suggested_resolution || issue.ai_resolution_suggestion || 'Department dispatch for civic repairs.'}
                </p>
              </div>
            </div>
          </div>

          {/* Live Mini Location Map */}
          <div className="bg-white border border-[#e2e8f0] rounded-2xl p-4 shadow-sm flex flex-col space-y-3">
            <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">
              {lang === 'en' ? 'Geographic Mapping' : 'भौगोलिक मानचित्रण'}
            </span>
            <div className="rounded-xl overflow-hidden border border-slate-100 h-[200px]">
              <div ref={detailMapRef} className="w-full h-full"></div>
            </div>
            <div className="flex justify-between items-center text-[10px] text-slate-400 font-semibold px-1">
              <span>LAT: {issue.latitude.toFixed(5)}</span>
              <span>LNG: {issue.longitude.toFixed(5)}</span>
            </div>
          </div>

          {/* Interactive Reporter Resolution Panel */}
          {issue.reporter_id === reporterId && (
            <div className="bg-[#f0fdf4] border border-green-200 rounded-2xl p-6 shadow-sm space-y-3.5 relative overflow-hidden animate-fade-in">
              <div className="absolute top-0 right-0 w-24 h-24 bg-green-100/40 rounded-full -mr-8 -mt-8 flex items-center justify-center pointer-events-none">
                <span className="text-3xl text-green-500/50">📢</span>
              </div>
              <div className="flex items-center gap-1.5 text-green-800">
                <CheckCircle className="w-5 h-5 text-green-600 shrink-0" />
                <h3 className="text-sm font-extrabold uppercase tracking-wider">
                  {lang === 'en' ? 'Your Reporter Control Center' : 'आपका रिपोर्टर नियंत्रण केंद्र'}
                </h3>
              </div>
              <p className="text-xs text-green-700 leading-relaxed font-semibold pr-12">
                {lang === 'en' 
                  ? 'You logged this report! If the issue has been resolved, you can close the loop yourself to claim your **+5 Civic Score points** and update the city-wide telemetry.'
                  : 'आपने यह शिकायत दर्ज की है! यदि समस्या का समाधान हो गया है, तो आप अपने **+5 नागरिक स्कोर** का दावा करने और शहर-व्यापी टेलीमेट्री अपडेट करने के लिए स्वयं समाधान की पुष्टि कर सकते हैं।'}
              </p>
              
              {issue.status === 'Resolved' ? (
                <div className="p-3 bg-green-100/50 rounded-xl text-xs text-green-800 font-bold flex items-center gap-1.5 animate-pulse">
                  <span>🎉</span> {lang === 'en' ? 'You successfully marked this issue as Resolved! Keep up the amazing work!' : 'आपने इस समस्या को सफलतापूर्वक हल के रूप में चिह्नित किया! अद्भुत काम जारी रखें!'}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => handleStatusUpdate('Resolved')}
                  className="w-full bg-green-600 hover:bg-green-700 text-white font-bold text-xs px-5 py-3 rounded-xl shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {updatingStatus ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : (lang === 'en' ? 'Confirm Resolved! ✅' : 'समाधान की पुष्टि करें! ✅')}
                </button>
              )}
            </div>
          )}

          {/* Interactive Officer/Admin Control Panel */}
          <div className="bg-slate-50 border border-[#e2e8f0] rounded-2xl p-6 shadow-sm space-y-3">
            <div className="flex items-center gap-1.5 text-slate-700">
              <Shield className="w-4.5 h-4.5 text-[#1a56db]" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider">
                {lang === 'en' ? 'Officer Portal (Mock Override)' : 'अधिकारी पोर्टल (मॉक ओवरराइड)'}
              </h3>
            </div>
            <p className="text-[11px] text-slate-400 leading-normal">
              {lang === 'en'
                ? 'Simulate the municipal resolution process by toggling the status below. Updates all analytics in real-time.'
                : 'नीचे दी गई स्थिति को टॉगल करके नगर निगम समाधान प्रक्रिया का अनुकरण करें। वास्तविक समय में सभी विश्लेषणों को अपडेट करता है।'}
            </p>
            <div className="grid grid-cols-3 gap-2 pt-1">
              {['Open', 'In Progress', 'Resolved'].map((st) => {
                const label = st === 'Open' ? t.open : (st === 'In Progress' ? t.inProgress : t.resolved);
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={updatingStatus || issue.status === st}
                    onClick={() => handleStatusUpdate(st)}
                    className={`p-2.5 rounded-xl text-xs font-bold text-center border transition-all ${
                      issue.status === st
                        ? 'bg-[#1a56db] text-white border-[#1a56db] shadow-sm'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}

// 5. DASHBOARD PAGE
function DashboardPage({ issues, navigateTo, reporterId, reporterName, lang = 'en' }: { issues: Issue[]; navigateTo: (h: string) => void; reporterId: string; reporterName: string; lang?: 'en' | 'hi' }) {
  const t = translations[lang];
  const [municipalityMode, setMunicipalityMode] = useState<boolean>(false);
  const [generatingSummary, setGeneratingSummary] = useState<boolean>(false);
  const [dailySummary, setDailySummary] = useState<string | null>(null);

  const handleGenerateDailySummary = async () => {
    setGeneratingSummary(true);
    try {
      const res = await fetch('/api/gemini/daily-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          issues: issues.map(i => ({
            category: i.category,
            urgency: i.urgency,
            address: i.address,
            status: i.status,
            created_at: i.created_at
          }))
        })
      });
      if (res.ok) {
        const data = await res.json();
        setDailySummary(data.summary);
      } else {
        console.error('Failed to generate summary');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setGeneratingSummary(false);
    }
  };

  // Dynamic Gamification Leaderboard
  const leaderboard = useMemo(() => {
    // Group all issues by unique reporter ID
    const reportersMap: { [key: string]: { id: string; name: string; reports: number; votes: number; resolved: number; score: number } } = {};
    
    // Always pre-populate the current user so they see themselves in the game!
    const savedName = reporterName || localStorage.getItem('nagar_seva_reporter_name') || getDeterministicName(reporterId);
    reportersMap[reporterId] = {
      id: reporterId,
      name: `${savedName} ${lang === 'en' ? '(You)' : '(आप)'}`,
      reports: 0,
      votes: 0,
      resolved: 0,
      score: 0
    };

    issues.forEach(issue => {
      const repId = issue.reporter_id || 'anonymous';
      if (repId === 'anonymous') return;

      if (!reportersMap[repId]) {
        reportersMap[repId] = {
          id: repId,
          name: getDeterministicName(repId),
          reports: 0,
          votes: 0,
          resolved: 0,
          score: 0
        };
      }

      const rep = reportersMap[repId];
      rep.reports += 1;
      rep.votes += (issue.votes || 0);
      if (issue.status === 'Resolved') {
        rep.resolved += 1;
      }
    });

    // Recompute total scores
    return Object.values(reportersMap).map(rep => {
      rep.score = (rep.reports * 10) + (rep.votes * 2) + (rep.resolved * 5);
      return rep;
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5); // top 5 leaders
  }, [issues, reporterId]);

  // Live real metrics calculation
  const totalReported = issues.length;
  const resolvedCount = issues.filter(i => i.status === 'Resolved').length;
  const resolutionRate = totalReported > 0 ? Math.round((resolvedCount / totalReported) * 100) : 0;

  // Average resolution time computation (for resolved issues with valid timestamps)
  const resolvedIssuesWithTimes = issues.filter(i => i.status === 'Resolved' && i.resolved_at);
  let avgResolutionTimeStr = 'N/A';
  if (resolvedIssuesWithTimes.length > 0) {
    const totalDiffMs = resolvedIssuesWithTimes.reduce((acc, curr) => {
      const created = new Date(curr.created_at).getTime();
      const resolved = new Date(curr.resolved_at!).getTime();
      return acc + (resolved - created);
    }, 0);
    const avgHrs = Math.max(0.5, Math.round(totalDiffMs / (1000 * 60 * 60))); // average in hours
    avgResolutionTimeStr = avgHrs > 24 
      ? `${Math.round(avgHrs / 24)} ${lang === 'en' ? 'days' : 'दिन'}` 
      : `${avgHrs} ${lang === 'en' ? 'hours' : 'घंटे'}`;
  }

  // Chart Data 1: Issues by Category (showing all categories so the structure is visible)
  const categoryChartData = CATEGORIES.map(cat => {
    const count = issues.filter(i => i.category === cat.id).length;
    return {
      name: lang === 'en' ? cat.label : cat.hindi,
      Count: count
    };
  });

  // Chart Data 2: Status Breakdown
  const allStatuses = [
    { name: 'Open', value: issues.filter(i => i.status === 'Open').length, color: '#dc2626' },
    { name: 'In Progress', value: issues.filter(i => i.status === 'In Progress').length, color: '#d97706' },
    { name: 'Resolved', value: issues.filter(i => i.status === 'Resolved').length, color: '#16a34a' }
  ];

  const statusChartData = allStatuses.filter(data => data.value > 0);
  const displayStatusChartData = statusChartData.length > 0
    ? statusChartData
    : [{ name: 'No Issues Logged', value: 1, color: '#f1f5f9' }];

  // Chart Data 3: Daily trend over last 7 days
  const dailyChartData = Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - idx);
    const dateKey = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    const count = issues.filter(i => {
      const issueDate = new Date(i.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      return issueDate === dateKey;
    }).length;
    return {
      date: dateKey,
      Reports: count
    };
  }).reverse();

  // Animation variants for smooth entrance
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08
      }
    }
  };

  const itemVariants: any = {
    hidden: { opacity: 0, y: 15 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        type: 'spring',
        stiffness: 100,
        damping: 15
      }
    }
  };

  return (
    <motion.div 
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10 flex-1"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      
      {/* Header Info */}
      <motion.div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-6" variants={itemVariants}>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
              {lang === 'en' ? 'Live Community Stream' : 'लाइव सामुदायिक स्ट्रीम'}
            </span>
          </div>
          <h2 className="text-3xl font-extrabold text-[#0f172a] tracking-tight">
            {lang === 'en' ? 'Local Civic Intelligence Grid' : 'स्थानीय नागरिक इंटेलिजेंस ग्रिड'}
          </h2>
          <p className="text-slate-500 text-sm">
            {lang === 'en' ? 'Real-time analytical telemetry computed directly from active session reports.' : 'सक्रिय सत्र रिपोर्टों से सीधे गणना की गई वास्तविक समय विश्लेषणात्मक टेलीमेट्री।'}
          </p>
        </div>
        <div>
          <button
            onClick={() => navigateTo('#/report')}
            className="w-full sm:w-auto bg-[#1a56db] hover:bg-[#1140a3] text-white font-bold text-sm px-5 py-3 rounded-xl shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center justify-center gap-2"
          >
            {t.reportIssue}
          </button>
        </div>
      </motion.div>

      {/* Municipal Operations Toggle Switch Panel (Priority 12) */}
      <motion.div className="bg-slate-900 border border-slate-800 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl animate-fade-in" variants={itemVariants}>
        <div className="flex items-center gap-3">
          <span className="text-2xl">🏢</span>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-black uppercase tracking-widest text-amber-400">
                {lang === 'en' ? 'Municipal Operations Interface' : 'नगर निगम परिचालन इंटरफेस'}
              </h4>
              <span className="text-[8px] font-black uppercase bg-amber-400/10 text-amber-400 border border-amber-400/20 px-1.5 py-0.5 rounded">
                v1.2 STAFF
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              {lang === 'en' 
                ? 'Authorized access to official dispatch, AI Summarization, and Ward performance indexes.' 
                : 'आधिकारिक प्रेषण, एआई सारांश, और वार्ड प्रदर्शन सूचकांक तक अधिकृत पहुंच।'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMunicipalityMode(!municipalityMode)}
          className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-md ${
            municipalityMode 
              ? 'bg-amber-400 hover:bg-amber-500 text-slate-950 font-black' 
              : 'bg-white/10 hover:bg-white/25 text-white'
          }`}
        >
          {municipalityMode ? (lang === 'en' ? '↩️ Return to Citizen view' : '↩️ नागरिक दृश्य पर लौटें') : (lang === 'en' ? '🏢 Switch to Municipality Mode' : '🏢 नगर निगम मोड पर स्विच करें')}
        </button>
      </motion.div>

      {municipalityMode ? (
        <div className="space-y-8 animate-fade-in">
          {/* Municipal Stats Header */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm">
              <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider block">Awaiting Dispatch</span>
              <h3 className="text-3xl font-black text-slate-850 mt-1">{issues.filter(i => i.status === 'Open').length}</h3>
              <p className="text-[10px] text-slate-400 font-semibold mt-1">unassigned citizen logs</p>
            </div>
            <div className="bg-amber-55/40 border border-amber-100 p-6 rounded-2xl shadow-sm">
              <span className="text-[10px] font-extrabold uppercase text-amber-700 tracking-wider block">Active Repairs</span>
              <h3 className="text-3xl font-black text-amber-600 mt-1">{issues.filter(i => i.status === 'In Progress').length}</h3>
              <p className="text-[10px] text-slate-400 font-semibold mt-1">dispatch crews in field</p>
            </div>
            <div className="bg-emerald-55/40 border border-emerald-100 p-6 rounded-2xl shadow-sm">
              <span className="text-[10px] font-extrabold uppercase text-emerald-700 tracking-wider block">Resolved & Closed</span>
              <h3 className="text-3xl font-black text-emerald-650 mt-1">{issues.filter(i => i.status === 'Resolved').length}</h3>
              <p className="text-[10px] text-slate-400 font-semibold mt-1">citizen verified fixes</p>
            </div>
            <div className="bg-rose-55/40 border border-rose-100 p-6 rounded-2xl shadow-sm">
              <span className="text-[10px] font-extrabold uppercase text-rose-700 tracking-wider block">Critical Urgency</span>
              <h3 className="text-3xl font-black text-rose-600 mt-1">{issues.filter(i => i.urgency === 'Critical').length}</h3>
              <p className="text-[10px] text-slate-400 font-semibold mt-1">immediate hazard attention</p>
            </div>
          </div>

          {/* AI Daily Summary Briefing Section (Priority 13) */}
          <div className="bg-[#fef3c7]/20 border border-[#f59e0b]/30 rounded-3xl p-6 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200/40 pb-4">
              <div className="flex items-center gap-2">
                <span className="text-2xl">✨</span>
                <div>
                  <h3 className="text-sm font-black text-amber-950 uppercase tracking-wider">{lang === 'en' ? 'Google Gemini AI Daily Intelligence briefing' : 'गूगल जेमिनी दैनिक इंटेलिजेंस ब्रीफिंग'}</h3>
                  <p className="text-xs text-slate-500">{lang === 'en' ? 'Generate high-fidelity municipal summaries of today\'s activities.' : 'आज की गतिविधियों का उच्च गुणवत्ता वाला नगर निगम सारांश उत्पन्न करें।'}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={generatingSummary}
                onClick={handleGenerateDailySummary}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 text-amber-400 disabled:text-slate-400 font-bold text-xs uppercase tracking-wider rounded-xl shadow transition-all flex items-center justify-center gap-2"
              >
                {generatingSummary ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {lang === 'en' ? 'Analyzing Activity...' : 'गतिविधि का विश्लेषण...'}
                  </>
                ) : (
                  <>
                    <span>📊</span>
                    {lang === 'en' ? 'Compile Briefing' : 'ब्रीफिंग संकलित करें'}
                  </>
                )}
              </button>
            </div>

            {dailySummary ? (
              <div className="bg-white border border-amber-200/50 p-6 rounded-2xl shadow-inner max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                <div className="text-slate-750 leading-relaxed text-xs space-y-3.5 whitespace-pre-line font-semibold">
                  {dailySummary}
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-slate-400 text-xs italic bg-white/50 border border-slate-100 rounded-2xl">
                {lang === 'en' ? 'Click "Compile Briefing" to run Gemini visual & textual aggregation models across current active reports.' : 'वर्तमान सक्रिय रिपोर्टों पर जेमिनी विजुअल और टेक्स्टुअल एग्रीगेशन मॉडल चलाने के लिए "ब्रीफिंग संकलित करें" पर क्लिक करें।'}
              </div>
            )}
          </div>

          {/* Department Loads and Wards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Department Active Workloads */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">Department Workloads</h4>
              <div className="space-y-4">
                {["Municipal Public Works", "Sanitation & Waste Management", "Water & Sewage Board", "Electrical & Grid Ops", "Health & Safety Division"].map(dept => {
                  const activeIssues = issues.filter(i => (i.ai_suggested_department === dept || (!i.ai_suggested_department && dept === "Municipal Public Works")) && i.status !== 'Resolved');
                  const solvedCount = issues.filter(i => (i.ai_suggested_department === dept || (!i.ai_suggested_department && dept === "Municipal Public Works")) && i.status === 'Resolved').length;
                  const totalDept = activeIssues.length + solvedCount;
                  const pct = totalDept > 0 ? Math.round((solvedCount / totalDept) * 100) : 100;

                  return (
                    <div key={dept} className="space-y-1.5">
                      <div className="flex justify-between items-center text-xs font-semibold">
                        <span className="text-slate-700">{dept}</span>
                        <span className="text-[10px] text-slate-400">{activeIssues.length} active · {pct}% solved</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct}%` }}></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Ward Performance Matrix */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">Ward Performance Matrix</h4>
              <div className="space-y-3 max-h-[280px] overflow-y-auto pr-2 custom-scrollbar">
                {["Sardar Ward", "Shivaji Ward", "Indira Ward", "Nehru Ward", "Tagore Ward", "Gandhi Ward", "Subhash Ward", "Patel Ward", "Tilak Ward", "Ashoka Ward"].map(ward => {
                  const wardIssues = issues.filter(i => getIssueWard(i.reporter_id) === ward);
                  const openWard = wardIssues.filter(i => i.status === 'Open').length;
                  const solvedWard = wardIssues.filter(i => i.status === 'Resolved').length;
                  const totalWard = wardIssues.length;
                  const rate = totalWard > 0 ? Math.round((solvedWard / totalWard) * 100) : 100;

                  return (
                    <div key={ward} className="flex items-center justify-between text-xs bg-slate-50 border border-slate-100 p-2.5 rounded-xl">
                      <div>
                        <p className="font-extrabold text-slate-700">{ward}</p>
                        <p className="text-[9px] text-slate-400 font-bold uppercase mt-0.5">{totalWard} reports filed</p>
                      </div>
                      <div className="text-right">
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${rate > 70 ? 'bg-green-150 text-green-800' : 'bg-rose-150 text-rose-850'}`}>
                          {rate}% Resolved
                        </span>
                        <p className="text-[9px] text-slate-400 mt-0.5">{openWard} active issues</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Pending Dispatch override table */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">Administrative Dispatch Override Center</h4>
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 font-extrabold uppercase">
                    <th className="p-3">Category</th>
                    <th className="p-3">Detected Address</th>
                    <th className="p-3">Ward</th>
                    <th className="p-3">AI Urgency</th>
                    <th className="p-3">Assigned Department</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {issues.filter(i => i.status !== 'Resolved').length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400 italic">No active pending issues to dispatch. Great work!</td>
                    </tr>
                  ) : (
                    issues.filter(i => i.status !== 'Resolved')
                      .sort((a, b) => b.votes - a.votes)
                      .slice(0, 8)
                      .map(issue => {
                        return (
                          <tr key={issue.id} className="hover:bg-slate-50/50 cursor-pointer" onClick={() => navigateTo(`#/issue/${issue.id}`)}>
                            <td className="p-3 font-extrabold text-slate-800 flex items-center gap-1.5">
                              <span>{getCategoryEmoji(issue.category)}</span>
                              {issue.category}
                            </td>
                            <td className="p-3 text-slate-500 max-w-[180px] truncate">{issue.address}</td>
                            <td className="p-3 text-slate-600 font-bold">{getIssueWard(issue.reporter_id)}</td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${issue.urgency === 'Critical' ? 'bg-rose-100 text-rose-750' : 'bg-amber-155 text-amber-850'}`}>
                                {issue.urgency}
                              </span>
                            </td>
                            <td className="p-3 text-slate-500 font-bold">{issue.ai_suggested_department || 'Municipal Public Works'}</td>
                            <td className="p-3 text-right">
                              <span className="text-[#1a56db] hover:underline text-xs font-extrabold">Dispatch Control →</span>
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* KPI Cards Grid */}
          <motion.div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6" variants={itemVariants}>
            {/* Metric 1 */}
            <div className="bg-white border border-[#e2e8f0] p-6 rounded-2xl shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute top-0 left-0 w-1.5 h-full bg-slate-400"></div>
              <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider block">
                {lang === 'en' ? 'Total Logged' : 'कुल दर्ज'}
              </span>
              <h3 className="text-3xl font-extrabold text-[#0f172a] mt-2 group-hover:scale-105 origin-left transition-transform">{totalReported}</h3>
              <p className="text-[10px] text-slate-400 font-semibold mt-1">
                {lang === 'en' ? 'hyperlocal citizen reports' : 'हाइपरलोकल नागरिक रिपोर्टें'}
              </p>
            </div>
            {/* Metric 2 */}
            <div className="bg-white border border-[#e2e8f0] p-6 rounded-2xl shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute top-0 left-0 w-1.5 h-full bg-green-500"></div>
              <span className="text-[10px] font-extrabold uppercase text-green-700 tracking-wider block">
                {lang === 'en' ? 'Fully Resolved' : 'पूर्ण रूप से हल'}
              </span>
              <h3 className="text-3xl font-extrabold text-green-600 mt-2 group-hover:scale-105 origin-left transition-transform">{resolvedCount}</h3>
              <p className="text-[10px] text-slate-400 font-semibold mt-1">
                {lang === 'en' ? 'confirmed municipal fixes' : 'पुष्टीकृत नगर निगम समाधान'}
              </p>
            </div>
            {/* Metric 3 */}
            <div className="bg-white border border-[#e2e8f0] p-6 rounded-2xl shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-600"></div>
              <span className="text-[10px] font-extrabold uppercase text-blue-700 tracking-wider block">
                {lang === 'en' ? 'Resolution Rate' : 'समाधान दर'}
              </span>
              <h3 className="text-3xl font-extrabold text-[#1a56db] mt-2 group-hover:scale-105 origin-left transition-transform">{resolutionRate}%</h3>
              <p className="text-[10px] text-slate-400 font-semibold mt-1">
                {lang === 'en' ? 'efficiency index' : 'दक्षता सूचकांक'}
              </p>
            </div>
            {/* Metric 4 */}
            <div className="bg-white border border-[#e2e8f0] p-6 rounded-2xl shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute top-0 left-0 w-1.5 h-full bg-purple-600"></div>
              <span className="text-[10px] font-extrabold uppercase text-purple-700 tracking-wider block">
                {lang === 'en' ? 'Avg Resolution Time' : 'औसत समाधान समय'}
              </span>
              <h3 className="text-3xl font-extrabold text-purple-700 mt-2 group-hover:scale-105 origin-left transition-transform">{avgResolutionTimeStr}</h3>
              <p className="text-[10px] text-slate-400 font-semibold mt-1">
                {lang === 'en' ? 'from submission to fix' : 'प्रस्तुति से समाधान तक'}
              </p>
            </div>
          </motion.div>

          {/* Recharts Analytics Displays */}
          <motion.div className="grid grid-cols-1 lg:grid-cols-12 gap-8" variants={itemVariants}>
            
            {/* Category Breakdown Bar Chart */}
            <div className="lg:col-span-8 bg-white border border-[#e2e8f0] rounded-2xl p-6 shadow-sm flex flex-col justify-between min-h-[350px] relative overflow-hidden">
              <h4 className="text-sm font-extrabold uppercase text-slate-400 tracking-wider mb-6">
                {lang === 'en' ? 'Issues distributed by category' : 'श्रेणी के अनुसार वितरित समस्याएं'}
              </h4>
              <div className="flex-1 min-h-[240px] relative">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={categoryChartData}>
                    <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} />
                    <YAxis allowDecimals={false} stroke="#64748b" fontSize={11} tickLine={false} />
                    <Tooltip cursor={{ fill: '#f8fafc' }} />
                    <Bar dataKey="Count" fill="#1a56db" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
                
                {totalReported === 0 && (
                  <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] flex flex-col items-center justify-center text-center pointer-events-none">
                    <span className="px-4 py-2 bg-slate-50 border border-slate-200/60 rounded-full text-xs text-slate-500 font-bold shadow-sm">
                      {lang === 'en' ? 'Waiting for community reports...' : 'सामुदायिक रिपोर्ट की प्रतीक्षा की जा रही है...'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Status Donut Pie Chart */}
            <div className="lg:col-span-4 bg-white border border-[#e2e8f0] rounded-2xl p-6 shadow-sm flex flex-col justify-between min-h-[350px]">
              <h4 className="text-sm font-extrabold uppercase text-slate-400 tracking-wider mb-4">
                {lang === 'en' ? 'Grid Status Breakdown' : 'ग्रिड स्थिति विश्लेषण'}
              </h4>
              <div className="flex-1 flex flex-col items-center justify-center">
                
                {/* Embedded Center Total Value Donut */}
                <div className="relative w-full h-[180px] flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={displayStatusChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={75}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {displayStatusChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value, name) => [name === 'No Issues Logged' ? 0 : value, name]} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-3xl font-black text-slate-800 leading-none">{totalReported}</span>
                    <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest mt-1">
                      {lang === 'en' ? 'Total' : 'कुल'}
                    </span>
                  </div>
                </div>

                {/* Custom high-fidelity Status Grid Legending */}
                <div className="grid grid-cols-3 gap-1.5 w-full text-center mt-4">
                  {allStatuses.map(st => (
                    <div key={st.name} className="bg-slate-50 border border-slate-100 rounded-xl p-2 flex flex-col items-center justify-center">
                      <div className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: st.color }}></span>
                        <span className="text-[9px] font-bold text-slate-400 uppercase">
                          {st.name === 'Open' ? t.open : (st.name === 'In Progress' ? t.inProgress : t.resolved)}
                        </span>
                      </div>
                      <span className="text-sm font-extrabold text-slate-800 mt-0.5">{st.value}</span>
                    </div>
                  ))}
                </div>

              </div>
            </div>

            {/* Daily Reports Trend Line Chart */}
            <div className="lg:col-span-8 bg-white border border-[#e2e8f0] rounded-2xl p-6 shadow-sm flex flex-col justify-between min-h-[320px] relative overflow-hidden">
              <h4 className="text-sm font-extrabold uppercase text-slate-400 tracking-wider mb-6">
                {lang === 'en' ? 'Daily Submissions Over Last 7 Days' : 'पिछले 7 दिनों में दैनिक प्रस्तुतियाँ'}
              </h4>
              <div className="flex-1 min-h-[220px] relative">
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={dailyChartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="date" stroke="#64748b" fontSize={11} tickLine={false} />
                    <YAxis allowDecimals={false} stroke="#64748b" fontSize={11} tickLine={false} />
                    <Tooltip />
                    <Line type="monotone" dataKey="Reports" stroke="#1a56db" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} />
                  </LineChart>
                </ResponsiveContainer>

                {totalReported === 0 && (
                  <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] flex flex-col items-center justify-center text-center pointer-events-none">
                    <span className="px-4 py-2 bg-slate-50 border border-slate-200/60 rounded-full text-xs text-slate-500 font-bold shadow-sm">
                      {lang === 'en' ? 'Waiting for community reports...' : 'सामुदायिक रिपोर्ट की प्रतीक्षा की जा रही है...'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Civic Score Leaderboard */}
            <div className="lg:col-span-4 bg-white border border-[#e2e8f0] rounded-2xl p-6 shadow-sm flex flex-col justify-between min-h-[320px] relative overflow-hidden">
              <div>
                <h4 className="text-sm font-extrabold uppercase text-[#0f172a] tracking-wider mb-1 flex items-center gap-1.5">
                  <span>🏆</span> {lang === 'en' ? 'Top Reporters This Week' : 'इस सप्ताह के शीर्ष रिपोर्टर'}
                </h4>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-4">
                  {lang === 'en' ? 'Gamification & Community Impact' : 'गेमीफिकेशन और सामुदायिक प्रभाव'}
                </p>
              </div>

              <div className="flex-1 space-y-2 flex flex-col justify-start">
                {leaderboard.length === 0 ? (
                  <div className="text-center py-6 text-slate-400 my-auto">
                    <span className="text-2xl block mb-2">🎯</span>
                    <p className="text-xs font-bold">{lang === 'en' ? 'No active leaders yet.' : 'अभी कोई सक्रिय लीडर नहीं हैं।'}</p>
                    <p className="text-[10px] mt-0.5">
                      {lang === 'en' ? 'Submit a civic report to rank #1 instantly!' : 'रैंक #1 तुरंत प्राप्त करने के लिए शिकायत दर्ज करें!'}
                    </p>
                  </div>
                ) : (
                  leaderboard.map((item, index) => {
                    const badge = getLevelBadge(item.score);
                    const isCurrentUser = item.id === reporterId;
                    const localizedBadgeName = lang === 'hi' 
                      ? (badge.name === 'Vigilant Citizen' ? 'सतर्क नागरिक' : (badge.name === 'Community Sentinel' ? 'सामुदायिक प्रहरी' : (badge.name === 'Ward Hero' ? 'वार्ड हीरो' : 'नगर रक्षक'))) 
                      : badge.name;

                    return (
                      <div 
                        key={item.id} 
                        className={`flex items-center justify-between p-2 rounded-xl border transition-all ${
                          isCurrentUser 
                            ? 'bg-amber-50/50 border-amber-200/50 shadow-xs ring-1 ring-amber-300/20' 
                            : 'bg-slate-50/60 border-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {/* Rank Indicator */}
                          <span className="w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-xs font-black">
                            {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`}
                          </span>
                          
                          {/* Username and Details */}
                          <div className="min-w-0">
                            <p className={`text-xs font-extrabold truncate ${isCurrentUser ? 'text-amber-900' : 'text-slate-800'}`}>
                              {item.name}
                            </p>
                            <span className="text-[9px] text-slate-400 font-bold flex items-center gap-1">
                              <span>{badge.icon}</span>
                              <span className="truncate max-w-[65px]">{localizedBadgeName}</span>
                              <span>·</span>
                              <span className="text-[8px] font-medium lowercase shrink-0">
                                {item.reports} {lang === 'en' ? 'rep' : 'शिकायतें'} / {item.votes} {lang === 'en' ? 'votes' : 'वोट'}
                              </span>
                            </span>
                          </div>
                        </div>

                        {/* Total Score Tag */}
                        <div className="text-right shrink-0">
                          <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md ${isCurrentUser ? 'bg-amber-100 text-amber-900' : 'bg-white border border-slate-200 text-slate-700'}`}>
                            {item.score} {lang === 'en' ? 'pts' : 'अंक'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

          </motion.div>

          {/* Recent Issues Table Grid */}
          <motion.div className="bg-white border border-[#e2e8f0] rounded-2xl p-6 shadow-sm overflow-hidden" variants={itemVariants}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <h4 className="text-sm font-extrabold uppercase text-slate-400 tracking-wider">
                {lang === 'en' ? 'Complete Submissions Log (Latest 10)' : 'पूर्ण प्रस्तुतियाँ लॉग (नवीनतम 10)'}
              </h4>
              <span className="text-[10px] font-bold text-slate-400 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1">
                {lang === 'en' 
                  ? `Showing ${Math.min(10, totalReported)} of ${totalReported} total entries` 
                  : `कुल ${totalReported} में से ${Math.min(10, totalReported)} प्रविष्टियाँ दिखाई जा रही हैं`}
              </span>
            </div>
            
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-500 font-extrabold uppercase tracking-wider">
                    <th className="p-3.5">{lang === 'en' ? 'Category' : 'श्रेणी'}</th>
                    <th className="p-3.5">{lang === 'en' ? 'Hyperlocal Landmark Address' : 'हाइपरलोकल लैंडमार्क पता'}</th>
                    <th className="p-3.5 text-center">{t.urgency}</th>
                    <th className="p-3.5 text-center">{t.votes}</th>
                    <th className="p-3.5 text-center">{t.status}</th>
                    <th className="p-3.5 text-right">{lang === 'en' ? 'Time Logged' : 'लॉग इन समय'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {issues.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-12 text-center text-slate-400 text-sm font-medium">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <span className="text-3xl animate-pulse">📋</span>
                          <p className="font-semibold text-slate-600">
                            {lang === 'en' ? 'No civic issues reported yet.' : 'अभी तक कोई नागरिक समस्या रिपोर्ट नहीं की गई है।'}
                          </p>
                          <p className="text-xs text-slate-400 max-w-sm">
                            {lang === 'en' 
                              ? 'Be the absolute first to register a civic issue and see it sync live instantly on this dashboard.' 
                              : 'नागरिक समस्या दर्ज करने वाले बिल्कुल पहले बनें और इसे इस डैशबोर्ड पर तुरंत लाइव सिंक होते देखें।'}
                          </p>
                          <button
                            onClick={() => navigateTo('#/report')}
                            className="mt-3 bg-blue-50 hover:bg-blue-100 text-[#1a56db] font-bold text-xs px-4 py-2 rounded-lg border border-blue-100/60 transition-all shadow-sm"
                          >
                            {lang === 'en' ? 'Submit First Report' : 'पहली रिपोर्ट जमा करें'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    [...issues]
                      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                      .slice(0, 10)
                      .map(issue => {
                        const statusConfig = STATUS_COLORS[issue.status] || STATUS_COLORS.Open;
                        const timeLabel = new Date(issue.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                        });

                        const catObj = CATEGORIES.find(c => c.id === issue.category);
                        const dispCat = catObj ? (lang === 'en' ? catObj.label : catObj.hindi) : issue.category;
                        const dispUrgency = issue.urgency === 'Critical' ? t.critical : (issue.urgency === 'High' ? t.high : (issue.urgency === 'Medium' ? t.medium : t.low));
                        const dispStatus = issue.status === 'Open' ? t.open : (issue.status === 'In Progress' ? t.inProgress : t.resolved);

                        return (
                          <tr
                            key={issue.id}
                            onClick={() => navigateTo(`#/issue/${issue.id}`)}
                            className="hover:bg-slate-50/50 cursor-pointer transition-colors font-medium text-slate-700"
                          >
                            <td className="p-3.5 flex items-center gap-2 text-slate-800 font-bold">
                              <span>{getCategoryEmoji(issue.category)}</span>
                              {dispCat}
                            </td>
                            <td className="p-3.5 max-w-[220px] truncate text-slate-500">{issue.address}</td>
                            <td className="p-3.5 text-center">
                              <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[9px] ${
                                issue.urgency === 'Critical' ? 'bg-red-50 text-red-700 border border-red-100' :
                                issue.urgency === 'High' ? 'bg-amber-50 text-amber-700 border border-amber-100' : 'bg-slate-50 text-slate-600'
                              }`}>
                                {dispUrgency}
                              </span>
                            </td>
                            <td className="p-3.5 text-center font-bold text-slate-800">{issue.votes}</td>
                            <td className="p-3.5 text-center">
                              <span className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[9px] ${statusConfig.badge}`}>
                                {dispStatus}
                              </span>
                            </td>
                            <td className="p-3.5 text-right text-slate-400">{timeLabel}</td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        </>
      )}

    </motion.div>
  );
}
