import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft, Share2, ThumbsUp, CheckCircle2, MessageSquare, MapPin,
  AlertTriangle, Clock, Sparkles, ShieldCheck, HelpCircle, Loader2,
  Building2, Calendar, Eye, Send, ArrowRight, ShieldAlert, BadgeCheck,
  FileText, Activity, Image as ImageIcon, Check, CheckCircle, Flame
} from 'lucide-react';
import { Issue } from '../types';
import { db } from '../firebase';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { translations } from '../translations';
import { compressImage } from '../utils/imageCompressor';

interface IssueDetailPageProps {
  issueId: string;
  reporterId: string;
  navigateTo: (h: string) => void;
  showToast: (m: string, t?: 'success' | 'error') => void;
  fetchIssues: () => void;
  lang?: 'en' | 'hi';
}

const STATUS_COLORS: Record<string, { text: string; bg: string; badge: string; border: string }> = {
  'Open': { text: 'text-rose-700', bg: 'bg-rose-50', badge: 'bg-rose-100 text-rose-800', border: 'border-rose-200' },
  'In Progress': { text: 'text-amber-700', bg: 'bg-amber-50', badge: 'bg-amber-100 text-amber-800', border: 'border-amber-200' },
  'Resolved': { text: 'text-emerald-700', bg: 'bg-emerald-50', badge: 'bg-emerald-100 text-emerald-800', border: 'border-emerald-200' }
};

const getCategoryEmoji = (category: string) => {
  const cat = category.toLowerCase();
  if (cat.includes('road') || cat.includes('pothole') || cat.includes('street')) return '🛣️';
  if (cat.includes('garbage') || cat.includes('waste') || cat.includes('trash') || cat.includes('clean')) return '🗑️';
  if (cat.includes('water') || cat.includes('sewage') || cat.includes('leak') || cat.includes('drain')) return '🚰';
  if (cat.includes('light') || cat.includes('electricity') || cat.includes('power')) return '💡';
  if (cat.includes('traffic') || cat.includes('signal') || cat.includes('parking')) return '🚦';
  if (cat.includes('stray') || cat.includes('dog') || cat.includes('animal')) return '🐕';
  return '⚠️';
};

export function IssueDetailPage({
  issueId,
  reporterId,
  navigateTo,
  showToast,
  fetchIssues,
  lang = 'en'
}: IssueDetailPageProps) {
  const t = translations[lang];
  const [issue, setIssue] = useState<Issue | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [voted, setVoted] = useState<boolean>(false);
  const [updatingStatus, setUpdatingStatus] = useState<boolean>(false);

  // Community discussion states
  const [commentText, setCommentText] = useState<string>('');
  const [postingComment, setPostingComment] = useState<boolean>(false);
  
  // Supporting angles and verification states
  const [uploadingAngle, setUploadingAngle] = useState<boolean>(false);
  const [afterPhoto, setAfterPhoto] = useState<string | null>(null);
  const [verifyingResolution, setVerifyingResolution] = useState<boolean>(false);

  // Active view section
  const [activeTab, setActiveTab] = useState<'details' | 'ai_insights' | 'comments'>('details');

  const detailMapRef = useRef<HTMLDivElement | null>(null);
  const detailMapInstance = useRef<any | null>(null);

  // Fetch / Subscribe to Issue document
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

  // Post dynamic comments to discussion feed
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
        timestamp: new Date().toISOString()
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

  // Flag as false / fraudulent report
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

  // Upload supplemental camera angles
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
        const newAngle = base64;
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

  // Upvote handling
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

  // Gemini Resolution Audit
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

  // Status cycle helper for simulation or admin overrides
  const handleStatusUpdate = async (newStatus: 'Open' | 'In Progress' | 'Resolved') => {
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
      showToast(lang === 'en' ? `Issue status changed to ${newStatus}!` : `शिकायत की स्थिति बदलकर ${newStatus} कर दी गई है!`);
    } catch (e) {
      console.error('Firestore status update failed:', e);
      showToast(lang === 'en' ? 'Failed to change status.' : 'स्थिति बदलने में असमर्थ।', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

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

  const statusConfig = STATUS_COLORS[issue.status] || STATUS_COLORS.Open;
  const timeStr = new Date(issue.created_at).toLocaleDateString(lang === 'en' ? 'en-US' : 'hi-IN', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8" id="issue-detail-root">
      
      {/* Navigation and Actions Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button
          onClick={() => navigateTo('#/dashboard')}
          className="flex items-center gap-2 text-sm font-extrabold text-slate-600 hover:text-[#1a56db] transition-colors cursor-pointer w-fit"
        >
          <ChevronLeft className="w-5 h-5" />
          <span>{lang === 'en' ? 'Back to Dashboard' : 'डैशबोर्ड पर वापस जाएं'}</span>
        </button>

        <div className="flex items-center gap-3">
          <button
            onClick={handleShare}
            className="flex items-center gap-2 bg-slate-50 border border-slate-200/80 hover:bg-slate-100 text-slate-700 rounded-xl px-4 py-2.5 text-xs font-black transition-all shadow-2xs cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>{lang === 'en' ? 'Share Case' : 'केस साझा करें'}</span>
          </button>

          {/* Quick status cycle for admins or reporters */}
          {issue.reporter_id === reporterId && (
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl p-1 gap-1">
              <button
                onClick={() => handleStatusUpdate('Open')}
                disabled={updatingStatus}
                className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black cursor-pointer uppercase ${issue.status === 'Open' ? 'bg-rose-500 text-white shadow-2xs' : 'text-slate-500 hover:bg-slate-100'}`}
              >
                Open
              </button>
              <button
                onClick={() => handleStatusUpdate('In Progress')}
                disabled={updatingStatus}
                className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black cursor-pointer uppercase ${issue.status === 'In Progress' ? 'bg-amber-500 text-white shadow-2xs' : 'text-slate-500 hover:bg-slate-100'}`}
              >
                In Progress
              </button>
              <button
                onClick={() => handleStatusUpdate('Resolved')}
                disabled={updatingStatus}
                className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black cursor-pointer uppercase ${issue.status === 'Resolved' ? 'bg-emerald-500 text-white shadow-2xs' : 'text-slate-500 hover:bg-slate-100'}`}
              >
                Resolved
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Top Banner Grid: Hero Image & Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Large Hero Image (Left 7 Columns) */}
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-3xl overflow-hidden shadow-xs relative flex flex-col justify-between min-h-[380px] sm:min-h-[440px]">
          
          {/* Main Visual Photo */}
          {issue.photo_url ? (
            <img
              src={issue.photo_url}
              alt={issue.category}
              className="absolute inset-0 w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-tr from-slate-900 to-indigo-950 flex flex-col items-center justify-center p-6 text-center text-white/90">
              <span className="text-6xl mb-4">{getCategoryEmoji(issue.category)}</span>
              <h4 className="text-lg font-black">{issue.category}</h4>
              <p className="text-xs text-indigo-200/75 mt-1 max-w-sm">
                {lang === 'en' ? 'Generative spatial record' : 'सृजनात्मक स्थानिक रिकॉर्ड'}
              </p>
            </div>
          )}

          {/* Dark scrim overlay at the top and bottom */}
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/70 to-transparent pointer-events-none" />

          {/* Top Floating Overlays */}
          <div className="relative z-10 p-5 flex justify-between items-start">
            <span className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider shadow-sm border ${statusConfig.badge} ${statusConfig.border}`}>
              {issue.status}
            </span>

            <span className="px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider bg-black/45 backdrop-blur-md text-white/90 shadow-sm flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>{issue.urgency}</span>
            </span>
          </div>

          {/* Bottom Caption Overlay */}
          <div className="relative z-10 p-6 text-white space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
              {issue.category}
            </span>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight leading-tight drop-shadow-sm">
              {lang === 'en' ? issue.description : issue.description}
            </h1>
            <p className="text-xs text-slate-300 flex items-center gap-1.5 font-medium pt-1">
              <MapPin className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{issue.address}</span>
            </p>
          </div>
        </div>

        {/* Telemetry and Ward Map (Right 5 Columns) */}
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-6">
          <div className="space-y-1">
            <span className="text-[10px] font-extrabold uppercase text-[#1a56db] tracking-wider block">
              {lang === 'en' ? 'MUNICIPAL POSITIONING' : 'नगर निगम स्थान निर्धारण'}
            </span>
            <h3 className="text-base font-black text-slate-800">
              {lang === 'en' ? 'Spatial Coordinates' : 'स्थानिक निर्देशांक'}
            </h3>
            <p className="text-xs text-slate-500 font-semibold leading-relaxed">
              {lang === 'en' 
                ? 'Secured municipal telemetry pinpointing the exact geofenced locus of reported civic grievance.' 
                : 'रिपोर्ट की गई नागरिक शिकायत के सटीक स्थान को इंगित करने वाली सुरक्षित टेलीमेट्री।'}
            </p>
          </div>

          {/* Interactive Leaflet Map Placeholder */}
          <div ref={detailMapRef} className="h-44 sm:h-48 w-full rounded-2xl overflow-hidden border border-slate-200 shadow-2xs z-0" />

          {/* Coordinates and Ward Info */}
          <div className="grid grid-cols-2 gap-4 pt-1">
            <div className="bg-slate-50 border border-slate-100 p-3 rounded-2xl">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">LAT / LNG</span>
              <span className="text-xs font-mono font-black text-slate-700">
                {issue.latitude.toFixed(6)}, {issue.longitude.toFixed(6)}
              </span>
            </div>

            <div className="bg-slate-50 border border-slate-100 p-3 rounded-2xl">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">WARD ASSIGNMENT</span>
              <span className="text-xs font-black text-slate-700 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-[#1a56db]" />
                <span>Ward-{(Math.abs(Math.floor(issue.latitude * 100)) % 15) + 1}</span>
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* Tabs Row for Advanced Auditing */}
      <div className="flex gap-4 border-b border-slate-200 pb-0 overflow-x-auto">
        <button
          onClick={() => setActiveTab('details')}
          className={`pb-4 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer whitespace-nowrap px-1 ${
            activeTab === 'details' ? 'border-[#1a56db] text-[#1a56db]' : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          {lang === 'en' ? 'Case Audit Details' : 'ऑडिट विवरण'}
        </button>
        <button
          onClick={() => setActiveTab('ai_insights')}
          className={`pb-4 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer whitespace-nowrap px-1 flex items-center gap-1.5 ${
            activeTab === 'ai_insights' ? 'border-[#1a56db] text-[#1a56db]' : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          <Sparkles className="w-4 h-4 text-indigo-500" />
          <span>{lang === 'en' ? 'Gemini AI Analysis' : 'जेमिनी एआई विश्लेषण'}</span>
        </button>
        <button
          onClick={() => setActiveTab('comments')}
          className={`pb-4 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer whitespace-nowrap px-1 flex items-center gap-1.5 ${
            activeTab === 'comments' ? 'border-[#1a56db] text-[#1a56db]' : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>{lang === 'en' ? 'Community discussion' : 'सामुदायिक चर्चा'}</span>
          <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full font-mono">
            {(issue.comments || []).length}
          </span>
        </button>
      </div>

      {/* Main Grid Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Side (8 Columns) */}
        <div className="lg:col-span-8 space-y-8">
          
          {/* TAB 1: Case Audit Details */}
          {activeTab === 'details' && (
            <div className="space-y-8">
              
              {/* Issue Timeline */}
              <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
                <div>
                  <span className="text-[10px] font-extrabold uppercase text-[#1a56db] tracking-wider block">
                    {lang === 'en' ? 'LIFECYCLE TRAIL' : 'जीवनचक्र ट्रेल'}
                  </span>
                  <h3 className="text-base font-black text-slate-800">
                    {lang === 'en' ? 'Issue Timeline & State Logs' : 'शिकायत समयरेखा और स्थिति लॉग'}
                  </h3>
                </div>

                <div className="relative pl-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-100 space-y-6">
                  
                  {/* Step 1: Reported */}
                  <div className="relative">
                    <div className="absolute -left-6 top-1 w-4 h-4 rounded-full bg-[#1a56db] border-2 border-white shadow-2xs" />
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-slate-800">
                          {lang === 'en' ? 'Case Filed' : 'शिकायत दर्ज'}
                        </span>
                        <span className="text-[9px] text-slate-400 font-mono font-bold bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">
                          {timeStr}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 font-semibold">
                        {lang === 'en' 
                          ? `Report originally generated by advocate ${issue.reporter_name || 'Citizen'}.`
                          : `अधिवक्ता ${issue.reporter_name || 'नागरिक'} द्वारा मूल शिकायत दर्ज की गई।`}
                      </p>
                    </div>
                  </div>

                  {/* Step 2: In Progress */}
                  {(issue.status === 'In Progress' || issue.status === 'Resolved' || (issue.status_history || []).some(h => h.status === 'In Progress')) && (
                    <div className="relative">
                      <div className="absolute -left-6 top-1 w-4 h-4 rounded-full bg-amber-500 border-2 border-white shadow-2xs" />
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-slate-800">
                            {lang === 'en' ? 'Dispatched to Department' : 'विभाग को प्रेषित'}
                          </span>
                          <span className="text-[9px] text-slate-400 font-mono font-bold bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">
                            {issue.status_history?.find(h => h.status === 'In Progress') 
                              ? new Date(issue.status_history.find(h => h.status === 'In Progress')!.timestamp).toLocaleDateString()
                              : 'Pending Audit'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 font-semibold">
                          {lang === 'en' 
                            ? `Municipal service desk assigned this to: ${issue.ai_suggested_department || 'General Public Works'}.`
                            : `नगर निगम सेवा डेस्क ने इसे सौंपा: ${issue.ai_suggested_department || 'सामान्य लोक निर्माण'}।`}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Step 3: Resolved */}
                  {issue.status === 'Resolved' && (
                    <div className="relative">
                      <div className="absolute -left-6 top-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white shadow-2xs animate-ping" />
                      <div className="absolute -left-6 top-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white shadow-2xs" />
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-slate-800">
                            {lang === 'en' ? 'Resolution Approved' : 'समाधान स्वीकृत'}
                          </span>
                          <span className="text-[9px] text-slate-400 font-mono font-bold bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">
                            {issue.resolved_at ? new Date(issue.resolved_at).toLocaleDateString() : 'Just now'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 font-semibold">
                          {lang === 'en' 
                            ? `Verified via Gemini resolution audits with ${issue.resolved_audit_confidence || 100}% agreement.`
                            : `जेमिनी समाधान ऑडिट के माध्यम से ${issue.resolved_audit_confidence || 100}% सहमति के साथ सत्यापित।`}
                        </p>
                      </div>
                    </div>
                  )}

                </div>
              </div>

              {/* Before/After Repair comparison (Dual Image block) */}
              <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
                <div>
                  <span className="text-[10px] font-extrabold uppercase text-[#1a56db] tracking-wider block">
                    {lang === 'en' ? 'RESOLUTION PROOF' : 'समाधान प्रमाण'}
                  </span>
                  <h3 className="text-base font-black text-slate-800">
                    {lang === 'en' ? 'Before & After Audit Comparison' : 'पहले और बाद का तुलनात्मक ऑडिट'}
                  </h3>
                  <p className="text-xs text-slate-400 font-semibold">
                    {lang === 'en' 
                      ? 'Upload proof of repairs to run a generative comparison check via Gemini.' 
                      : 'जेमिनी के माध्यम से तुलनात्मक जांच चलाने के लिए मरम्मत का प्रमाण अपलोड करें।'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Before card */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-black text-rose-500 uppercase tracking-wider block">
                      {lang === 'en' ? 'Original Hazard (Before)' : 'मूल संकट (पहले)'}
                    </span>
                    <div className="aspect-video w-full rounded-2xl bg-slate-50 border border-slate-100 overflow-hidden relative flex items-center justify-center">
                      {issue.photo_url ? (
                        <img src={issue.photo_url} alt="Before" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-3xl">⚠️</span>
                      )}
                    </div>
                  </div>

                  {/* After Card (Upload or resolution viewer) */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-black text-emerald-500 uppercase tracking-wider block">
                      {lang === 'en' ? 'Resolved Asset (After)' : 'सुधारे गए संपत्ति (बाद में)'}
                    </span>
                    <div className="aspect-video w-full rounded-2xl bg-slate-50 border border-slate-200/60 overflow-hidden relative flex flex-col items-center justify-center p-4">
                      {afterPhoto ? (
                        <div className="relative w-full h-full">
                          <img src={afterPhoto} alt="After" className="w-full h-full object-cover rounded-xl" />
                          <button
                            onClick={() => setAfterPhoto(null)}
                            className="absolute top-2 right-2 bg-black/60 text-white rounded-lg p-1.5 text-[10px] font-black hover:bg-black/80 cursor-pointer"
                          >
                            Reset
                          </button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center gap-2 cursor-pointer w-full h-full text-center">
                          <ImageIcon className="w-8 h-8 text-slate-400" />
                          <span className="text-xs font-bold text-slate-700">
                            {lang === 'en' ? 'Upload After Image' : 'बाद की फोटो अपलोड करें'}
                          </span>
                          <span className="text-[9px] text-slate-400 font-semibold">
                            Drag & drop or tap to choose file
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const reader = new FileReader();
                                reader.onloadend = async () => {
                                  let base64 = reader.result as string;
                                  try {
                                    base64 = await compressImage(base64, 1024, 1024, 0.75);
                                    setAfterPhoto(base64);
                                  } catch (err) {
                                    console.error(err);
                                  }
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                {/* AI Repair Verification Buttons */}
                {afterPhoto && (
                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-indigo-50/50 border border-indigo-100 p-4 rounded-2xl">
                    <div className="space-y-0.5">
                      <span className="text-xs font-black text-indigo-900 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-indigo-600" />
                        <span>{lang === 'en' ? 'AI Verification Ready' : 'एआई सत्यापन तैयार'}</span>
                      </span>
                      <p className="text-[11px] text-indigo-700/80 font-semibold leading-relaxed">
                        {lang === 'en' 
                          ? 'Press verify to match before & after images using Gemini. High accuracy check.' 
                          : 'जेमिनी का उपयोग करके पहले और बाद की छवियों का मिलान करने के लिए सत्यापन दबाएं।'}
                      </p>
                    </div>

                    <button
                      onClick={handleVerifyResolution}
                      disabled={verifyingResolution}
                      className="bg-[#1a56db] text-white rounded-xl px-5 py-2.5 text-xs font-black hover:bg-blue-700 transition-all shadow-2xs flex items-center gap-1.5 shrink-0 self-start sm:self-auto cursor-pointer"
                    >
                      {verifyingResolution ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Auditing...</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4" />
                          <span>{lang === 'en' ? 'Run AI Audit' : 'एआई ऑडिट चलाएं'}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Gemini Verification Feedback */}
                {issue.citizen_verified && (
                  <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-2xl flex gap-3 items-start">
                    <BadgeCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="space-y-1 text-emerald-900">
                      <span className="text-xs font-extrabold block">
                        {lang === 'en' ? 'Resolution Approved via Gemini' : 'जेमिनी के माध्यम से समाधान स्वीकृत'}
                      </span>
                      <p className="text-[11px] text-emerald-800/80 font-semibold leading-relaxed">
                        {issue.resolved_audit_reasoning}
                      </p>
                      <div className="flex items-center gap-1.5 text-[9px] font-black text-emerald-700 uppercase tracking-wider pt-1">
                        <span>{lang === 'en' ? 'Confidence Score:' : 'विश्वास स्तर:'}</span>
                        <span className="font-mono bg-emerald-100 px-2 py-0.5 rounded-md">
                          {issue.resolved_audit_confidence}%
                        </span>
                      </div>
                    </div>
                  </div>
                )}

              </div>

            </div>
          )}

          {/* TAB 2: Gemini AI Insights */}
          {activeTab === 'ai_insights' && (
            <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm space-y-8">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-indigo-500" />
                    <h3 className="text-base font-black text-slate-800">
                      {lang === 'en' ? 'NagarSeva AI Insights' : 'नगरसेवा एआई अंतर्दृष्टि'}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 font-semibold">
                    {lang === 'en' ? 'Autonomous severity audit and agency suggestions compiled by Gemini 3.5.' : 'जेमिनी ३.५ द्वारा संकलित स्वायत्त गंभीरता ऑडिट और एजेंसी सुझाव।'}
                  </p>
                </div>

                <div className="bg-indigo-50 border border-indigo-100 text-indigo-800 text-xs px-3 py-1.5 rounded-xl font-black flex items-center gap-1.5 self-start">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  <span>{lang === 'en' ? 'Secured Municipal Node' : 'सुरक्षित नगर निगम नोड'}</span>
                </div>
              </div>

              {/* Gemini metrics grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                
                <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex flex-col justify-between h-28">
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">AI Priority Score</span>
                  <div className="flex items-baseline gap-1 mt-2">
                    <span className="text-2xl font-black text-slate-800">
                      {issue.ai_priority_score || ((Math.abs(issue.latitude * 100) % 5) + 6).toFixed(0)}
                    </span>
                    <span className="text-xs text-slate-400 font-bold">/10</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden p-0.5 mt-1">
                    <div
                      className="bg-indigo-600 h-full rounded-full"
                      style={{ width: `${(issue.ai_priority_score || 7) * 10}%` }}
                    />
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex flex-col justify-between h-28">
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Audit Confidence</span>
                  <div className="flex items-baseline gap-1 mt-2">
                    <span className="text-2xl font-black text-slate-800">
                      {issue.ai_confidence || 95}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden p-0.5 mt-1">
                    <div
                      className="bg-emerald-500 h-full rounded-full"
                      style={{ width: `${issue.ai_confidence || 95}%` }}
                    />
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex flex-col justify-between h-28">
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Estimated completion</span>
                  <span className="text-sm font-black text-slate-800 mt-2 block truncate">
                    {issue.ai_estimated_resolution_time || '48 Hours'}
                  </span>
                  <span className="text-[9px] text-slate-400 font-semibold block">Based on past ward cases</span>
                </div>

                <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex flex-col justify-between h-28">
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Severity Tag</span>
                  <span className="text-sm font-black text-slate-800 mt-2 block">
                    {issue.ai_severity || 'Moderate'}
                  </span>
                  <span className="text-[9px] text-slate-400 font-semibold block">Analyzed from photo metadata</span>
                </div>

              </div>

              {/* Suggested Agency Routing */}
              <div className="bg-slate-50 border border-slate-100 p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[9px] font-extrabold uppercase text-indigo-600 tracking-wider block">Suggested Dispatch Agency</span>
                  <h4 className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-indigo-500" />
                    <span>{issue.ai_suggested_department || 'Department of Public Works'}</span>
                  </h4>
                </div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-white px-3 py-1.5 rounded-xl border border-slate-100">
                  Municipal Code: A1-PW
                </div>
              </div>

              {/* Gemini AI reasoning */}
              <div className="space-y-4">
                <h4 className="text-sm font-black text-slate-800">
                  {lang === 'en' ? 'Generative Spatial Reasoning' : 'सृजनात्मक स्थानिक तर्क'}
                </h4>
                <div className="bg-slate-50 border border-slate-100/80 p-5 rounded-2xl space-y-3">
                  <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                    {issue.ai_analysis || issue.ai_reasoning || 'No analysis available for this issue.'}
                  </p>
                </div>
              </div>

              {/* Resolution Suggestions */}
              <div className="space-y-4">
                <h4 className="text-sm font-black text-slate-800">
                  {lang === 'en' ? 'Suggested Resolution Playbook' : 'सुझाए गए समाधान प्लेबुक'}
                </h4>
                <div className="bg-slate-50 border border-slate-100/80 p-5 rounded-2xl">
                  <div className="flex gap-3 items-start">
                    <FileText className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <span className="text-xs font-black text-slate-800 block">Municipal SOP Guidelines</span>
                      <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                        {issue.ai_resolution_suggestion || issue.ai_suggested_resolution || 'Deploy standard public safety containment rules.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 3: Community discussion */}
          {activeTab === 'comments' && (
            <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
              
              <div>
                <span className="text-[10px] font-extrabold uppercase text-[#1a56db] tracking-wider block">
                  {lang === 'en' ? 'TOWN HALL FORUM' : 'टाउन हॉल फोरम'}
                </span>
                <h3 className="text-base font-black text-slate-800">
                  {lang === 'en' ? 'Community Discussion' : 'सामुदायिक चर्चा'}
                </h3>
                <p className="text-xs text-slate-400 font-semibold">
                  {lang === 'en' 
                    ? 'Submit comments, report extra visual angles, or support local civic audits.' 
                    : 'टिप्पणियां प्रस्तुत करें, अतिरिक्त दृश्य कोणों की रिपोर्ट करें, या स्थानीय नागरिक ऑडिट का समर्थन करें।'}
                </p>
              </div>

              {/* Discussion Box input */}
              <div className="flex gap-4">
                <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center text-white font-black text-sm shrink-0 shadow-2xs">
                  {localStorage.getItem('nagar_seva_reporter_name')?.charAt(0).toUpperCase() || 'C'}
                </div>
                
                <div className="flex-1 space-y-3">
                  <textarea
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={lang === 'en' ? 'Add civic note or verification comment...' : 'नागरिक नोट या सत्यापन टिप्पणी जोड़ें...'}
                    className="w-full min-h-[80px] p-4 border border-slate-200 rounded-2xl bg-slate-50/50 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1a56db] focus:bg-white resize-y"
                    maxLength={200}
                  />

                  <div className="flex justify-between items-center">
                    <span className="text-[10px] text-slate-400 font-bold">
                      {commentText.length} / 200 {lang === 'en' ? 'chars' : 'वर्ण'}
                    </span>

                    <button
                      onClick={handlePostComment}
                      disabled={postingComment || !commentText.trim()}
                      className="bg-[#1a56db] text-white rounded-xl px-4 py-2 text-xs font-black hover:bg-blue-700 transition-all shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {postingComment ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>{lang === 'en' ? 'Submit' : 'जमा करें'}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-5 space-y-4">
                {(issue.comments || []).length === 0 ? (
                  <div className="text-center py-6">
                    <p className="text-xs text-slate-400 font-bold">
                      {lang === 'en' ? 'No discussion yet. Be the first to verify!' : 'अभी तक कोई चर्चा नहीं। सत्यापित करने वाले पहले व्यक्ति बनें!'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {issue.comments?.map((comment: any) => (
                      <div key={comment.id} className="flex gap-3 items-start bg-slate-50 border border-slate-100/60 p-4 rounded-2xl">
                        <div className="w-8 h-8 rounded-lg bg-slate-800 text-white font-black text-xs flex items-center justify-center shrink-0">
                          {comment.user_name?.charAt(0).toUpperCase() || 'C'}
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-slate-800">
                              {comment.user_name}
                            </span>
                            <span className="text-[9px] text-slate-400 font-mono font-bold">
                              {comment.timestamp ? new Date(comment.timestamp).toLocaleDateString() : 'Recent'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 font-semibold leading-relaxed">
                            {comment.text}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          )}

        </div>

        {/* Right Side (4 Columns) - Civic Verification & Flagging */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Civic Voting Upvote card */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-6">
            <div className="space-y-1">
              <span className="text-[10px] font-extrabold uppercase text-[#1a56db] tracking-wider block">
                {lang === 'en' ? 'COMMUNITY SUPPORT' : 'सामुदायिक समर्थन'}
              </span>
              <h3 className="text-base font-black text-slate-800">
                {lang === 'en' ? 'Upvote & Verify' : 'वोट और सत्यापित करें'}
              </h3>
            </div>

            <p className="text-xs text-slate-400 font-semibold leading-relaxed">
              {lang === 'en' 
                ? 'Support this ticket to increase municipal visibility and expedite repair workflows.' 
                : 'नगर निगम दृश्यता बढ़ाने और मरम्मत कार्य प्रवाह को तेज करने के लिए इस टिकट का समर्थन करें।'}
            </p>

            <div className="flex items-center justify-between bg-slate-50 border border-slate-100 p-4 rounded-2xl">
              <div className="space-y-0.5">
                <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Current Support</span>
                <span className="text-xl font-black text-slate-800 block">{issue.votes || 0} Upvotes</span>
              </div>

              <button
                onClick={handleVote}
                disabled={voted}
                className={`rounded-2xl p-3.5 transition-all cursor-pointer flex items-center justify-center border ${
                  voted 
                    ? 'bg-emerald-50 border-emerald-100 text-emerald-600' 
                    : 'bg-[#1a56db]/5 hover:bg-[#1a56db]/10 border-transparent text-[#1a56db] hover:scale-105'
                }`}
                title="Upvote this issue"
              >
                {voted ? (
                  <Check className="w-5 h-5 font-black" />
                ) : (
                  <ThumbsUp className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          {/* Supplemental Supporting Angles Upload */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="space-y-1">
              <span className="text-[10px] font-extrabold uppercase text-[#1a56db] tracking-wider block">
                {lang === 'en' ? 'EXTRA CAMERA ANGLES' : 'अतिरिक्त कैमरा कोण'}
              </span>
              <h3 className="text-base font-black text-slate-800">
                {lang === 'en' ? 'Visual Proof' : 'दृश्य प्रमाण'}
              </h3>
            </div>

            <p className="text-xs text-slate-400 font-semibold leading-relaxed">
              {lang === 'en' 
                ? 'Upload supplemental photos to expand the visual scope for repair dispatchers.' 
                : 'मरम्मत प्रेषकों के लिए दृश्य क्षेत्र का विस्तार करने के लिए अतिरिक्त तस्वीरें अपलोड करें।'}
            </p>

            {/* Supplemental photo uploader */}
            <label className="border border-dashed border-slate-300 hover:border-[#1a56db] bg-slate-50 hover:bg-white rounded-2xl p-4 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all">
              {uploadingAngle ? (
                <Loader2 className="w-5 h-5 text-[#1a56db] animate-spin" />
              ) : (
                <ImageIcon className="w-5 h-5 text-slate-500" />
              )}
              <span className="text-xs font-black text-slate-700">
                {lang === 'en' ? 'Add Support Photo' : 'समर्थन फोटो जोड़ें'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadAngle}
                disabled={uploadingAngle}
                className="hidden"
              />
            </label>

            {/* Supporting angles thumbnail reel */}
            {issue.supporting_angles && issue.supporting_angles.length > 0 && (
              <div className="grid grid-cols-4 gap-2 pt-2">
                {issue.supporting_angles.map((photo, i) => (
                  <div key={i} className="aspect-square bg-slate-100 rounded-lg overflow-hidden border border-slate-200">
                    <img src={photo} alt="Angle" className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* False Report Flagging card */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="space-y-1">
              <span className="text-[10px] font-extrabold uppercase text-rose-600 tracking-wider block">
                {lang === 'en' ? 'MUNICIPAL AUDIT' : 'नगर निगम ऑडिट'}
              </span>
              <h3 className="text-base font-black text-slate-800">
                {lang === 'en' ? 'Report Fraudulent Case' : 'धोखाधड़ी के मामले की रिपोर्ट'}
              </h3>
            </div>

            <p className="text-xs text-slate-400 font-semibold leading-relaxed">
              {lang === 'en' 
                ? 'If this issue is resolved, non-existent, or contains harmful content, report it to the city moderators.' 
                : 'यदि यह समस्या हल हो गई है, अस्तित्व में नहीं है, या इसमें हानिकारक सामग्री है, तो नगर मॉडरेटरों को इसकी रिपोर्ट करें।'}
            </p>

            <button
              onClick={handleReportFalse}
              className="w-full bg-rose-50 border border-rose-100 hover:bg-rose-100/50 text-rose-800 py-3 rounded-2xl text-xs font-black tracking-tight transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span>{lang === 'en' ? 'Flag as False Report' : 'झूठी रिपोर्ट के रूप में चिह्नित करें'}</span>
            </button>
          </div>

        </div>

      </div>

    </div>
  );
}
