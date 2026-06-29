import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  MessageSquare, ThumbsUp, Share2, Send, Clock, Sparkles, Building2,
  CheckCircle2, User, AlertTriangle, Image as ImageIcon, Flame, TrendingUp,
  MapPin, PlusCircle, Award, Volume2, HelpCircle, UserCheck, ShieldCheck, Eye, RefreshCw
} from 'lucide-react';
import { Issue } from '../types';
import { db } from '../firebase';
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { translations } from '../translations';

interface CommunityFeedPageProps {
  issues: Issue[];
  reporterId: string;
  reporterName: string;
  lang: 'en' | 'hi';
  navigateTo: (h: string) => void;
  showToast: (m: string, t?: 'success' | 'error') => void;
}

interface FeedItem {
  id: string;
  issueId: string;
  type: 'new_report' | 'verification' | 'comment' | 'image_upload' | 'municipality_action' | 'ai_update' | 'repair' | 'resolution';
  timestamp: string;
  user: {
    name: string;
    avatarLetter: string;
    roleBadge: string;
    isAI?: boolean;
    isOfficial?: boolean;
  };
  title: string;
  content: string;
  badgeColor: string;
  emoji: string;
  mediaUrl?: string | null;
  likesCount: number;
  likedBy: string[];
  commentsCount: number;
  commentsList: { user_name: string; text: string; timestamp: string }[];
  originalIssue: Issue;
}

const SHIELDS = ['🛡️ Sector Supervisor', '🚧 PWD Inspector', '💡 MCD Electrical Wing', '🗑️ Waste Management Lead', '🐕 Vet Inspector'];

export function CommunityFeedPage({
  issues,
  reporterId,
  reporterName,
  lang,
  navigateTo,
  showToast
}: CommunityFeedPageProps) {
  const [filterType, setFilterType] = useState<string>('all');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [feedLikes, setFeedLikes] = useState<Record<string, { count: number; liked: boolean }>>({});
  
  // Local state for dynamic live simulation updates
  const [simulatedActivities, setSimulatedActivities] = useState<FeedItem[]>([]);

  // Compile real events from Firebase Firestore Issues
  const compiledEvents = useMemo(() => {
    const events: FeedItem[] = [];

    issues.forEach((issue) => {
      const categoryEmoji = (() => {
        const cat = issue.category.toLowerCase();
        if (cat.includes('road') || cat.includes('pothole')) return '🛣️';
        if (cat.includes('garbage') || cat.includes('waste') || cat.includes('clean')) return '🗑️';
        if (cat.includes('water') || cat.includes('sewage') || cat.includes('leak')) return '🚰';
        if (cat.includes('light') || cat.includes('electric') || cat.includes('power')) return '💡';
        if (cat.includes('traffic') || cat.includes('signal')) return '🚦';
        if (cat.includes('stray') || cat.includes('dog')) return '🐕';
        return '⚠️';
      })();

      // 1. New Report Activity
      events.push({
        id: `report_${issue.id}`,
        issueId: issue.id,
        type: 'new_report',
        timestamp: issue.created_at,
        user: {
          name: issue.reporter_name || 'Citizen Advocate',
          avatarLetter: (issue.reporter_name || 'C').charAt(0).toUpperCase(),
          roleBadge: '📢 Reporter'
        },
        title: lang === 'en' ? 'New Civic Grievance Logged' : 'नई नागरिक शिकायत दर्ज',
        content: lang === 'en' 
          ? `Filed a report for "${issue.description}" located at ${issue.address}.`
          : `स्थान ${issue.address} पर "${issue.description}" के लिए शिकायत दर्ज की गई।`,
        badgeColor: 'bg-rose-50 border-rose-200 text-rose-700',
        emoji: '🚨',
        mediaUrl: issue.photo_url,
        likesCount: issue.votes || 0,
        likedBy: issue.voted_users || [],
        commentsCount: (issue.comments || []).length,
        commentsList: issue.comments || [],
        originalIssue: issue
      });

      // 2. AI Analysis Update Activity
      if (issue.ai_priority_score || issue.ai_severity) {
        events.push({
          id: `ai_${issue.id}`,
          issueId: issue.id,
          type: 'ai_update',
          timestamp: new Date(new Date(issue.created_at).getTime() + 15000).toISOString(), // 15s later
          user: {
            name: 'NagarSeva Spatial AI',
            avatarLetter: '🤖',
            roleBadge: '🤖 Auto-Assessor',
            isAI: true
          },
          title: lang === 'en' ? 'Autonomous Spatial Audit Computed' : 'स्वायत्त स्थानिक ऑडिट की गणना',
          content: lang === 'en'
            ? `Analyzed photo metadata. Computed severity level: "${issue.ai_severity || 'Moderate'}". Safety priority rating: ${issue.ai_priority_score || 7.5}/10. SOP assigned to "${issue.ai_suggested_department || 'General Public Works'}".`
            : `फोटो मेटाडेटा का विश्लेषण किया गया। गंभीरता स्तर: "${issue.ai_severity || 'मध्यम'}"। सुरक्षा प्राथमिकता रेटिंग: ${issue.ai_priority_score || 7.5}/10। मानक संचालन प्रक्रिया "${issue.ai_suggested_department || 'सामान्य लोक निर्माण विभाग'}" को आवंटित।`,
          badgeColor: 'bg-indigo-50 border-indigo-200 text-indigo-700',
          emoji: '✨',
          mediaUrl: null,
          likesCount: Math.floor((issue.votes || 0) / 2) + 1,
          likedBy: [],
          commentsCount: 0,
          commentsList: [],
          originalIssue: issue
        });
      }

      // 3. Municipality Action Activity (In Progress)
      if (issue.status === 'In Progress' || (issue.status_history || []).some(h => h.status === 'In Progress')) {
        const actionItem = (issue.status_history || []).find(h => h.status === 'In Progress');
        const actionTime = actionItem ? actionItem.timestamp : new Date(new Date(issue.created_at).getTime() + 600000).toISOString();
        
        events.push({
          id: `progress_${issue.id}`,
          issueId: issue.id,
          type: 'municipality_action',
          timestamp: actionTime,
          user: {
            name: issue.ai_suggested_department || 'Department of Public Works',
            avatarLetter: '🏛️',
            roleBadge: '🚧 Ward Supervisor',
            isOfficial: true
          },
          title: lang === 'en' ? 'Work Order Dispatched' : 'कार्य आदेश प्रेषित',
          content: lang === 'en'
            ? `Municipal engineers initiated field inspection & placed barricades for safety containment. Active troubleshooting started on site.`
            : `नगर निगम इंजीनियरों ने क्षेत्र का निरीक्षण किया और सुरक्षा के लिए बैरिकेड्स लगाए। स्थल पर सक्रिय समस्या निवारण शुरू हुआ।`,
          badgeColor: 'bg-amber-50 border-amber-200 text-amber-700',
          emoji: '🚧',
          mediaUrl: null,
          likesCount: Math.floor((issue.votes || 0) * 0.8) + 2,
          likedBy: [],
          commentsCount: 0,
          commentsList: [],
          originalIssue: issue
        });
      }

      // 4. Comments Activity (LinkedIn posts for individual comments)
      if (issue.comments && issue.comments.length > 0) {
        issue.comments.forEach((cmt) => {
          events.push({
            id: `cmt_${cmt.id}`,
            issueId: issue.id,
            type: 'comment',
            timestamp: cmt.timestamp,
            user: {
              name: cmt.user_name || 'Citizen Validator',
              avatarLetter: (cmt.user_name || 'C').charAt(0).toUpperCase(),
              roleBadge: '💬 Commenter'
            },
            title: lang === 'en' ? 'New Community Validation Note' : 'नया सामुदायिक सत्यापन नोट',
            content: lang === 'en'
              ? `Added a live update/comment regarding "${issue.description}": "${cmt.text}"`
              : `"${issue.description}" के संबंध में एक लाइव अपडेट/टिप्पणी जोड़ी: "${cmt.text}"`,
            badgeColor: 'bg-blue-50 border-blue-200 text-blue-700',
            emoji: '💬',
            mediaUrl: null,
            likesCount: 2,
            likedBy: [],
            commentsCount: 0,
            commentsList: [],
            originalIssue: issue
          });
        });
      }

      // 5. Community Verification (Citizen Audited)
      if (issue.citizen_verified) {
        events.push({
          id: `verified_${issue.id}`,
          issueId: issue.id,
          type: 'verification',
          timestamp: issue.resolved_at || issue.created_at,
          user: {
            name: 'MCD Public Audit Cell',
            avatarLetter: '✅',
            roleBadge: '🗳️ Consensus Auditor',
            isOfficial: true
          },
          title: lang === 'en' ? 'Community Verification Approved' : 'सामुदायिक सत्यापन स्वीकृत',
          content: lang === 'en'
            ? `Joint citizen-AI audit completed with ${issue.resolved_audit_confidence || 98}% consensus. Reasoning: ${issue.resolved_audit_reasoning || 'Repair verified cleanly against structural constraints.'}`
            : `नागरिक-एआई संयुक्त ऑडिट ${issue.resolved_audit_confidence || 98}% आम सहमति के साथ पूरा हुआ। कारण: ${issue.resolved_audit_reasoning || 'संरचनात्मक बाधाओं के खिलाफ मरम्मत का सफलतापूर्वक सत्यापन किया गया।'}`,
          badgeColor: 'bg-emerald-50 border-emerald-200 text-emerald-700',
          emoji: '🎖️',
          mediaUrl: null,
          likesCount: (issue.votes || 0) + 5,
          likedBy: [],
          commentsCount: 0,
          commentsList: [],
          originalIssue: issue
        });
      }

      // 6. Image Upload Activity (Supporting Angles)
      if (issue.supporting_angles && issue.supporting_angles.length > 0) {
        issue.supporting_angles.forEach((ang, idx) => {
          events.push({
            id: `angle_${issue.id}_${idx}`,
            issueId: issue.id,
            type: 'image_upload',
            timestamp: new Date(new Date(issue.created_at).getTime() + (idx + 1) * 300000).toISOString(),
            user: {
              name: 'Citizen Co-Validator',
              avatarLetter: '📸',
              roleBadge: '📸 Field Witness'
            },
            title: lang === 'en' ? 'Supplemental Field Photo Uploaded' : 'अतिरिक्त सबूत फोटो अपलोड की गई',
            content: lang === 'en'
              ? `Uploaded a new visual perspective angle for verification of safety compliance.`
              : `सुरक्षा अनुपालन के सत्यापन के लिए एक नया विजुअल दृष्टिकोण कोण अपलोड किया।`,
            badgeColor: 'bg-purple-50 border-purple-200 text-purple-700',
            emoji: '📸',
            mediaUrl: ang,
            likesCount: 3,
            likedBy: [],
            commentsCount: 0,
            commentsList: [],
            originalIssue: issue
          });
        });
      }

      // 7. Repairs & Resolutions Activity
      if (issue.status === 'Resolved') {
        events.push({
          id: `resolved_${issue.id}`,
          issueId: issue.id,
          type: 'resolution',
          timestamp: issue.resolved_at || issue.created_at,
          user: {
            name: 'Municipal Engineering Board',
            avatarLetter: '🏗️',
            roleBadge: '🏢 City Architect',
            isOfficial: true
          },
          title: lang === 'en' ? 'Case Officially Resolved & Archived' : 'शिकायत का आधिकारिक समाधान किया गया',
          content: lang === 'en'
            ? `Asset successfully repaired. Standard operation review confirmed. The hazard is cleared and safe for public traffic. +15 Civic points dispatched to advocate ${issue.reporter_name || 'Reporter'}.`
            : `संपत्ति का सफलतापूर्वक सुधार किया गया। मानक संचालन समीक्षा पूरी हुई। खतरा हटा लिया गया है और सार्वजनिक आवागमन के लिए सुरक्षित है। अधिवक्ता ${issue.reporter_name || 'रिपोर्टर'} को +15 नागरिक अंक प्रेषित।`,
          badgeColor: 'bg-green-50 border-green-200 text-green-700',
          emoji: '🎉',
          mediaUrl: issue.photo_url,
          likesCount: (issue.votes || 0) + 12,
          likedBy: [],
          commentsCount: (issue.comments || []).length,
          commentsList: issue.comments || [],
          originalIssue: issue
        });
      }
    });

    return events;
  }, [issues, lang]);

  // Combine real and simulated events and sort chronologically
  const sortedFeed = useMemo(() => {
    const combined = [...compiledEvents, ...simulatedActivities];
    // Deduplicate by ID
    const unique = combined.filter((v, i, a) => a.findIndex(t => t.id === v.id) === i);
    // Sort descending
    return unique.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [compiledEvents, simulatedActivities]);

  // Filtered Feed items
  const filteredFeed = useMemo(() => {
    if (filterType === 'all') return sortedFeed;
    return sortedFeed.filter(item => item.type === filterType);
  }, [sortedFeed, filterType]);

  // Simulated live event updater
  const triggerSimulationEvent = () => {
    const mockEvents = [
      {
        title: lang === 'en' ? 'Emergency Pothole Containment' : 'आपातकालीन गड्ढा रोकथाम कार्य',
        content: lang === 'en' 
          ? 'MCD Emergency response unit dispatched quick-dry asphalt mixers to Sector 4 Ring Road crossing.' 
          : 'एमसीडी आपातकालीन प्रतिक्रिया दल ने सेक्टर 4 रिंग रोड क्रॉसिंग पर त्वरित-सूखने वाले डामर मिक्सर भेजे।',
        type: 'municipality_action',
        emoji: '🚧',
        badgeColor: 'bg-amber-50 border-amber-200 text-amber-700',
        user: { name: 'MCD Rapid Response', avatarLetter: '🏢', roleBadge: '🚧 Sector Engineer', isOfficial: true }
      },
      {
        title: lang === 'en' ? 'AI Waste Level Alarm' : 'एआई कचरा स्तर अलार्म',
        content: lang === 'en'
          ? 'Ward-6 Waste bin fill rate crossed 92% based on public camera spatial monitoring. Immediate dispatch recommended.'
          : 'सार्वजनिक कैमरा स्थानिक निगरानी के आधार पर वार्ड -6 कचरा पात्र का स्तर 92% से अधिक हो गया है। तत्काल समाधान की सिफारिश।',
        type: 'ai_update',
        emoji: '🤖',
        badgeColor: 'bg-indigo-50 border-indigo-200 text-indigo-700',
        user: { name: 'AI Sensor System', avatarLetter: '🤖', roleBadge: '🤖 Ward Automator', isAI: true }
      },
      {
        title: lang === 'en' ? 'Streetlight Audit Completed' : 'स्ट्रीटलाइट ऑडिट पूरा हुआ',
        content: lang === 'en'
          ? 'Electrical team replaced 14 damaged sodium lamps with modern low-energy smart LEDs along Janpath Road.'
          : 'बिजली विभाग की टीम ने जनपथ रोड पर 14 खराब सोडियम लैंपों को आधुनिक ऊर्जा-बचत वाले स्मार्ट एलईडी से बदला।',
        type: 'repair',
        emoji: '💡',
        badgeColor: 'bg-purple-50 border-purple-200 text-purple-700',
        user: { name: 'PWD Light Desk', avatarLetter: '⚡', roleBadge: '⚡ Grid Inspector', isOfficial: true }
      },
      {
        title: lang === 'en' ? 'Citizen Validation Verified' : 'नागरिक सत्यापन पूरा हुआ',
        content: lang === 'en'
          ? 'Advocate Divya Sen verified repair safety compliance. Added clear photos confirming pothole level align.'
          : 'अधिवक्ता दिव्या सेन ने मरम्मत सुरक्षा अनुपालन का सत्यापन किया। गड्ढे के स्तर संरेखण की पुष्टि करते हुए स्पष्ट फोटो जोड़े।',
        type: 'verification',
        emoji: '✅',
        badgeColor: 'bg-emerald-50 border-emerald-200 text-emerald-700',
        user: { name: 'Divya Sen', avatarLetter: 'D', roleBadge: '🗳️ Local Auditor' }
      }
    ];

    const randomMock = mockEvents[Math.floor(Math.random() * mockEvents.length)];
    const randomIssue = issues[Math.floor(Math.random() * issues.length)];

    if (!randomIssue) {
      showToast(lang === 'en' ? 'No active issues to mock against.' : 'सत्यापन के लिए कोई सक्रिय शिकायत नहीं है।', 'error');
      return;
    }

    const newFeedItem: FeedItem = {
      id: `sim_${Date.now()}`,
      issueId: randomIssue.id,
      type: randomMock.type as any,
      timestamp: new Date().toISOString(),
      user: randomMock.user,
      title: randomMock.title,
      content: `${randomMock.content} (Ref: ${randomIssue.category} at ${randomIssue.address})`,
      badgeColor: randomMock.badgeColor,
      emoji: randomMock.emoji,
      mediaUrl: randomMock.type === 'repair' ? randomIssue.photo_url : null,
      likesCount: Math.floor(Math.random() * 8) + 1,
      likedBy: [],
      commentsCount: 0,
      commentsList: [],
      originalIssue: randomIssue
    };

    setSimulatedActivities(prev => [newFeedItem, ...prev]);
    showToast(lang === 'en' ? '⚡ Animated Live Update Streamed!' : '⚡ लाइव अपडेट फीड में जोड़ा गया!');
  };

  // Upvote/Like an activity
  const handleLikeActivity = async (item: FeedItem) => {
    const currentStatus = feedLikes[item.id] || { count: item.likesCount, liked: item.likedBy.includes(reporterId) };
    
    if (currentStatus.liked) {
      // Dislike/Unlike
      setFeedLikes(prev => ({
        ...prev,
        [item.id]: { count: currentStatus.count - 1, liked: false }
      }));
    } else {
      // Like
      setFeedLikes(prev => ({
        ...prev,
        [item.id]: { count: currentStatus.count + 1, liked: true }
      }));

      // If it's a real report, trigger upvote in Firestore
      if (item.type === 'new_report') {
        try {
          const docRef = doc(db, 'issues', item.issueId);
          await updateDoc(docRef, {
            votes: (item.originalIssue.votes || 0) + 1,
            voted_users: arrayUnion(reporterId)
          });
        } catch (err) {
          console.error('Error upvoting issue from feed:', err);
        }
      }
      showToast(lang === 'en' ? 'Support recorded! Thank you.' : 'समर्थन दर्ज किया गया! धन्यवाद।');
    }
  };

  // Submit dynamic comment to activity inside feed
  const handlePostFeedComment = async (item: FeedItem) => {
    const text = commentInputs[item.id]?.trim();
    if (!text) return;

    try {
      // Update local simulation list or Firestore issue
      const newComment = {
        id: `comment_${Math.random().toString(36).substring(2, 9)}`,
        user_id: reporterId,
        user_name: reporterName,
        text,
        timestamp: new Date().toISOString()
      };

      // If real item, write to Firestore
      const docRef = doc(db, 'issues', item.issueId);
      await updateDoc(docRef, {
        comments: arrayUnion(newComment)
      });

      // Update local comment input state
      setCommentInputs(prev => ({ ...prev, [item.id]: '' }));

      // Append to local simulated states to display immediately
      setSimulatedActivities(prev => prev.map(simItem => {
        if (simItem.id === item.id) {
          return {
            ...simItem,
            commentsCount: simItem.commentsCount + 1,
            commentsList: [...simItem.commentsList, newComment]
          };
        }
        return simItem;
      }));

      showToast(lang === 'en' ? 'Comment shared live on dispatch stream!' : 'टिप्पणी लाइव डिस्पैच स्ट्रीम पर साझा की गई!');
    } catch (err) {
      console.error('Feed comment error:', err);
      showToast('Could not save comment.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8" id="community-feed-root">
      
      {/* Header Banner with Simulated Update Trigger */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 bg-gradient-to-r from-blue-700 to-indigo-900 rounded-3xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl transform translate-x-1/3 -translate-y-1/3 pointer-events-none" />
        <div className="space-y-2 relative z-10">
          <div className="flex items-center gap-2">
            <span className="bg-emerald-500 w-2.5 h-2.5 rounded-full animate-ping shrink-0" />
            <span className="text-xs font-black text-emerald-400 uppercase tracking-widest">
              {lang === 'en' ? 'HYPERLOCAL DISPATCH CORE' : 'हाइपरलोकल डिस्पैच कोर'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-none">
            {lang === 'en' ? 'NagarSeva Live Stream' : 'नगरसेवा लाइव स्ट्रीम'}
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 font-semibold max-w-2xl">
            {lang === 'en' 
              ? 'Real-time social dispatch feed tracking municipal worker updates, artificial intelligence safety audits, citizen audits, and local discussion threads.' 
              : 'नगर निगम कर्मियों के अपडेट, कृत्रिम बुद्धिमत्ता सुरक्षा ऑडिट, नागरिक सत्यापन और स्थानीय चर्चाओं को ट्रैक करने वाला रीयल-टाइम सामाजिक फीड।'}
          </p>
        </div>

        <button
          onClick={triggerSimulationEvent}
          className="flex items-center gap-2 bg-white/10 hover:bg-white/20 active:bg-white/30 text-white backdrop-blur-md rounded-2xl px-5 py-3.5 text-xs font-black transition-all border border-white/15 cursor-pointer shadow-md self-start md:self-auto shrink-0 uppercase tracking-wider"
        >
          <RefreshCw className="w-4 h-4 animate-spin-slow" />
          <span>{lang === 'en' ? 'Simulate Live Event' : 'लाइव अपडेट सिमुलेट करें'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Side: Profile Widget (3 Columns) */}
        <div className="lg:col-span-3 space-y-6">
          
          <div className="bg-white border border-slate-200/80 rounded-3xl overflow-hidden shadow-xs">
            {/* Header backdrop */}
            <div className="h-20 bg-gradient-to-r from-blue-500 to-indigo-600" />
            
            {/* User details */}
            <div className="p-6 relative text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-900 border-4 border-white text-white font-black text-xl flex items-center justify-center mx-auto -mt-14 shadow-md">
                {reporterName.charAt(0).toUpperCase()}
              </div>

              <h3 className="text-base font-black text-slate-800 mt-3 truncate">{reporterName}</h3>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                {lang === 'en' ? 'Citizen Advocate' : 'नागरिक अधिवक्ता'}
              </p>

              <div className="border-t border-slate-100 my-4 pt-4 space-y-3.5 text-left text-xs font-semibold text-slate-500">
                <div className="flex justify-between">
                  <span>{lang === 'en' ? 'Civic Activity Score' : 'गतिविधि स्कोर'}</span>
                  <strong className="text-[#1a56db] font-black">
                    {issues.filter(i => i.reporter_id === reporterId).length * 15 + Object.values(feedLikes).length * 2 + 85} PTS
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>{lang === 'en' ? 'Reported Grievances' : 'दर्ज शिकायतें'}</span>
                  <strong className="text-slate-800 font-black">
                    {issues.filter(i => i.reporter_id === reporterId).length}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>{lang === 'en' ? 'Validation Badges' : 'सत्यापन बैज'}</span>
                  <strong className="text-emerald-600 font-black flex items-center gap-1">
                    <Award className="w-3.5 h-3.5" />
                    <span>Lvl 3</span>
                  </strong>
                </div>
              </div>

              <button
                onClick={() => navigateTo('#/report')}
                className="w-full bg-[#1a56db] hover:bg-blue-700 text-white font-black text-xs py-3 rounded-xl shadow-2xs transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{lang === 'en' ? 'Post New Grievance' : 'नई शिकायत पोस्ट करें'}</span>
              </button>
            </div>
          </div>

          {/* Quick Stats Box */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs">
            <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-4 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#1a56db]" />
              <span>{lang === 'en' ? 'WARD DIAGNOSTICS' : 'वार्ड डायग्नोस्टिक्स'}</span>
            </h4>
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-100 p-3 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">ACTIVE AUDITS</span>
                  <strong className="text-sm font-black text-slate-800">
                    {issues.filter(i => i.status === 'In Progress').length}
                  </strong>
                </div>
                <span className="text-xs font-black bg-amber-100 text-amber-800 px-2 py-1 rounded-lg">🚧 Running</span>
              </div>

              <div className="bg-slate-50 border border-slate-100 p-3 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">RESOLVED RATE</span>
                  <strong className="text-sm font-black text-slate-800">
                    {issues.length > 0 ? Math.round((issues.filter(i => i.status === 'Resolved').length / issues.length) * 100) : 100}%
                  </strong>
                </div>
                <span className="text-xs font-black bg-emerald-100 text-emerald-800 px-2 py-1 rounded-lg">✅ Healthy</span>
              </div>
            </div>
          </div>

        </div>

        {/* Center Side: Feed List (6 Columns) */}
        <div className="lg:col-span-6 space-y-6">
          
          {/* LinkedIn-style Share Box */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-5 shadow-xs">
            <div className="flex gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-900 text-white font-black text-sm flex items-center justify-center shrink-0">
                {reporterName.charAt(0).toUpperCase()}
              </div>
              <button
                onClick={() => navigateTo('#/report')}
                className="flex-1 bg-slate-50 hover:bg-slate-100 text-slate-400 font-semibold text-xs rounded-2xl px-4 text-left border border-slate-100 transition-colors cursor-pointer"
              >
                {lang === 'en' ? 'Share a municipal issue or alert ward workers...' : 'नगर निगम की समस्या साझा करें या वार्ड कर्मचारियों को सचेत करें...'}
              </button>
            </div>
            
            <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100 text-xs font-black text-slate-500">
              <button onClick={() => navigateTo('#/report')} className="flex items-center gap-1.5 hover:text-[#1a56db] transition-colors cursor-pointer">
                <ImageIcon className="w-4 h-4 text-emerald-500" />
                <span>{lang === 'en' ? 'Photo' : 'फोटो'}</span>
              </button>
              <button onClick={() => navigateTo('#/map')} className="flex items-center gap-1.5 hover:text-[#1a56db] transition-colors cursor-pointer">
                <MapPin className="w-4 h-4 text-rose-500" />
                <span>{lang === 'en' ? 'Geo-tag' : 'स्थान टैग'}</span>
              </button>
              <button onClick={triggerSimulationEvent} className="flex items-center gap-1.5 hover:text-[#1a56db] transition-colors cursor-pointer">
                <Sparkles className="w-4 h-4 text-indigo-500 animate-pulse" />
                <span>{lang === 'en' ? 'Live Stream' : 'लाइव स्ट्रीम'}</span>
              </button>
            </div>
          </div>

          {/* Activity Category Filters */}
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-slate-100">
            {[
              { id: 'all', label: lang === 'en' ? 'All Updates' : 'सभी अपडेट', icon: Volume2 },
              { id: 'new_report', label: lang === 'en' ? 'New Reports' : 'नयी रिपोर्ट', icon: AlertTriangle },
              { id: 'municipality_action', label: lang === 'en' ? 'MCD Actions' : 'MCD कार्रवाई', icon: Building2 },
              { id: 'ai_update', label: lang === 'en' ? 'AI Audits' : 'एआई विश्लेषण', icon: Sparkles },
              { id: 'verification', label: lang === 'en' ? 'Verifications' : 'सत्यापन', icon: UserCheck },
              { id: 'resolution', label: lang === 'en' ? 'Resolutions' : 'समाधान', icon: CheckCircle2 }
            ].map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.id}
                  onClick={() => setFilterType(btn.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
                    filterType === btn.id
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-white border border-slate-200/60 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>

          {/* Main Chronological Stream */}
          <div className="space-y-6">
            <AnimatePresence initial={false}>
              {filteredFeed.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white border border-slate-200/80 rounded-3xl p-8 text-center text-slate-400 text-xs italic"
                >
                  {lang === 'en' ? 'No recent activities found for this filter.' : 'इस फ़िल्टर के लिए कोई हालिया गतिविधि नहीं मिली।'}
                </motion.div>
              ) : (
                filteredFeed.map((item) => {
                  const likedStatus = feedLikes[item.id] || { count: item.likesCount, liked: item.likedBy.includes(reporterId) };
                  const timeDiff = (() => {
                    const diffMs = Date.now() - new Date(item.timestamp).getTime();
                    const diffSec = Math.floor(diffMs / 1000);
                    const diffMin = Math.floor(diffSec / 60);
                    const diffHr = Math.floor(diffMin / 60);
                    const diffDay = Math.floor(diffHr / 24);

                    if (diffSec < 60) return lang === 'en' ? 'Just now' : 'अभी-अभी';
                    if (diffMin < 60) return `${diffMin}m ${lang === 'en' ? 'ago' : 'पहले'}`;
                    if (diffHr < 24) return `${diffHr}h ${lang === 'en' ? 'ago' : 'पहले'}`;
                    return `${diffDay}d ${lang === 'en' ? 'ago' : 'पहले'}`;
                  })();

                  return (
                    <motion.div
                      key={item.id}
                      layoutId={item.id}
                      initial={{ opacity: 0, y: 30, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                      className="bg-white border border-slate-200/80 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4 hover:border-slate-300 transition-colors"
                    >
                      {/* Top Activity Badge */}
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs px-2.5 py-1 rounded-lg font-black border ${item.badgeColor} flex items-center gap-1`}>
                            <span>{item.emoji}</span>
                            <span className="uppercase tracking-wider text-[9px]">{item.type.replace('_', ' ')}</span>
                          </span>
                        </div>

                        <span className="text-[10px] text-slate-400 font-bold flex items-center gap-1 font-mono">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{timeDiff}</span>
                        </span>
                      </div>

                      {/* User Header */}
                      <div className="flex gap-3">
                        <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-black text-base shadow-2xs ${
                          item.user.isAI ? 'bg-gradient-to-tr from-indigo-600 to-indigo-800 text-white' : 'bg-slate-900 text-white'
                        }`}>
                          {item.user.avatarLetter}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-sm font-extrabold text-slate-800 truncate leading-tight">
                              {item.user.name}
                            </h4>
                            {item.user.isOfficial && (
                              <span className="bg-blue-100 text-blue-800 text-[8px] font-black uppercase px-1.5 py-0.5 rounded-sm flex items-center gap-0.5">
                                <ShieldCheck className="w-2.5 h-2.5" />
                                MCD Official
                              </span>
                            )}
                          </div>
                          
                          <p className="text-[10px] text-slate-400 font-extrabold tracking-wider mt-0.5 flex items-center gap-1">
                            <span>{item.user.roleBadge}</span>
                            <span className="text-slate-300">•</span>
                            <span className="text-[#1a56db] truncate font-mono">Ward-{(Math.abs(Math.floor(item.originalIssue.latitude * 100)) % 15) + 1}</span>
                          </p>
                        </div>
                      </div>

                      {/* Main Message Content */}
                      <div className="space-y-2">
                        <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider block">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-500 font-bold leading-relaxed">
                          {item.content}
                        </p>
                      </div>

                      {/* Embedded Photo Attachment if present */}
                      {item.mediaUrl && (
                        <div className="aspect-video w-full rounded-2xl overflow-hidden border border-slate-100 bg-slate-50 relative">
                          <img
                            src={item.mediaUrl}
                            alt="Attached Field Proof"
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      )}

                      {/* Action Indicators: Likes / Comments Counts */}
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold px-1 py-1.5 border-y border-slate-100">
                        <span className="flex items-center gap-1">
                          <ThumbsUp className="w-3.5 h-3.5 text-blue-500" />
                          <span>{likedStatus.count} support validations</span>
                        </span>

                        <span className="hover:underline cursor-pointer">
                          {item.commentsList.length} comments & field notes
                        </span>
                      </div>

                      {/* Interactive Buttons (Like/ThumbsUp, Comment, View Detail) */}
                      <div className="grid grid-cols-3 gap-2 text-xs font-black text-slate-500">
                        <button
                          onClick={() => handleLikeActivity(item)}
                          className={`py-2 px-1 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            likedStatus.liked ? 'bg-blue-50 text-blue-600' : 'hover:bg-slate-50'
                          }`}
                        >
                          <ThumbsUp className="w-4 h-4" />
                          <span>{likedStatus.liked ? (lang === 'en' ? 'Supported' : 'समर्थित') : (lang === 'en' ? 'Support' : 'समर्थन')}</span>
                        </button>

                        <button
                          onClick={() => {
                            setExpandedComments(prev => ({
                              ...prev,
                              [item.id]: !prev[item.id]
                            }));
                          }}
                          className="py-2 px-1 rounded-xl flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4" />
                          <span>{lang === 'en' ? 'Comment' : 'टिप्पणी'}</span>
                        </button>

                        <button
                          onClick={() => navigateTo(`#/issue/${item.issueId}`)}
                          className="py-2 px-1 rounded-xl flex items-center justify-center gap-1.5 hover:bg-slate-50 text-[#1a56db] transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                          <span>{lang === 'en' ? 'View Case' : 'केस देखें'}</span>
                        </button>
                      </div>

                      {/* Dynamic Inline Comment Thread Drawer */}
                      {expandedComments[item.id] && (
                        <div className="pt-3 border-t border-slate-100 space-y-4">
                          
                          {/* Write Comment Box */}
                          <div className="flex gap-2.5">
                            <input
                              type="text"
                              value={commentInputs[item.id] || ''}
                              onChange={(e) => setCommentInputs(prev => ({ ...prev, [item.id]: e.target.value }))}
                              placeholder={lang === 'en' ? 'Write a validation update...' : 'सत्यापन अपडेट लिखें...'}
                              className="flex-1 px-3.5 py-2.5 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-[#1a56db] rounded-xl focus:outline-none transition-all font-bold"
                            />
                            <button
                              onClick={() => handlePostFeedComment(item)}
                              className="px-4 py-2.5 bg-[#1a56db] hover:bg-blue-700 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Render Comments Thread */}
                          {item.commentsList.length > 0 && (
                            <div className="space-y-3 pt-1 max-h-48 overflow-y-auto pr-1">
                              {item.commentsList.map((cmt, cIdx) => (
                                <div key={cIdx} className="bg-slate-50 border border-slate-100 p-3 rounded-2xl flex gap-2">
                                  <div className="w-7 h-7 rounded-lg bg-slate-900 text-white font-black text-xs flex items-center justify-center shrink-0">
                                    {(cmt.user_name || 'C').charAt(0).toUpperCase()}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-black text-slate-700 truncate">{cmt.user_name}</span>
                                      <span className="text-[9px] text-slate-400 font-mono font-bold">
                                        {new Date(cmt.timestamp).toLocaleDateString()}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 font-semibold mt-1">
                                      {cmt.text}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                        </div>
                      )}

                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>

        </div>

        {/* Right Side Sidebar: Active Citizens & News Panel (3 Columns) */}
        <div className="lg:col-span-3 space-y-6">
          
          {/* Active Leaders Leaderboard */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs">
            <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-4 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-500" />
              <span>{lang === 'en' ? 'WARD TOP LEADERS' : 'वार्ड के शीर्ष नेता'}</span>
            </h4>

            <div className="space-y-3.5">
              {[
                { name: 'Karan Mehra', points: 410, rank: 1, color: 'bg-amber-100 text-amber-800 border-amber-200' },
                { name: 'Arjun Singhal', points: 345, rank: 2, color: 'bg-slate-100 text-slate-800 border-slate-200' },
                { name: 'Suhana Malhotra', points: 280, rank: 3, color: 'bg-amber-50 text-amber-700 border-amber-100' },
                { name: reporterName, points: issues.filter(i => i.reporter_id === reporterId).length * 15 + 85, rank: 4, color: 'bg-blue-50 text-blue-700 border-blue-200' }
              ].map((leader, index) => (
                <div key={index} className="flex items-center justify-between p-2 rounded-xl bg-slate-50/50 border border-slate-100/50">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center border shrink-0 ${leader.color}`}>
                      #{leader.rank}
                    </span>
                    <span className="text-xs font-black text-slate-700 truncate">{leader.name}</span>
                  </div>
                  <span className="text-[10px] font-mono font-black text-[#1a56db] shrink-0">
                    {leader.points} PTS
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* NagarSeva News Feed */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs">
            <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-4 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-orange-500" />
              <span>{lang === 'en' ? 'WARD NEWS & INSIGHTS' : 'वार्ड समाचार और अंतर्दृष्टि'}</span>
            </h4>

            <div className="space-y-4 text-xs">
              <div className="space-y-1">
                <a href="#/feed" className="font-extrabold text-slate-800 hover:text-[#1a56db] transition-colors leading-snug block">
                  {lang === 'en' ? 'MCD deploys automated garbage bin alarms in Dwarka Sector 12.' : 'Dwarka सेक्टर 12 में MCD ने ऑटोमैटिक कूड़ेदान अलार्म लगाए।'}
                </a>
                <span className="text-[9px] text-slate-400 font-bold block uppercase font-mono">12 hours ago • 45 readers</span>
              </div>

              <div className="space-y-1">
                <a href="#/feed" className="font-extrabold text-slate-800 hover:text-[#1a56db] transition-colors leading-snug block">
                  {lang === 'en' ? 'Citizen audits increase potholes repair rate by 42% in June.' : 'नागरिक ऑडिट ने जून में गड्ढों की मरम्मत दर में 42% की वृद्धि की।'}
                </a>
                <span className="text-[9px] text-slate-400 font-bold block uppercase font-mono">1 day ago • 120 readers</span>
              </div>

              <div className="space-y-1">
                <a href="#/feed" className="font-extrabold text-slate-800 hover:text-[#1a56db] transition-colors leading-snug block">
                  {lang === 'en' ? 'Upcoming smart-grid streetlight audit starting Tuesday.' : 'मंगलवार से शुरू होने वाला आगामी स्मार्ट-ग्रिड स्ट्रीटलाइट ऑडिट।'}
                </a>
                <span className="text-[9px] text-slate-400 font-bold block uppercase font-mono">2 days ago • 84 readers</span>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
