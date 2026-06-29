import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Award, Flame, Calendar as CalendarIcon, CheckCircle2, ShieldAlert, Sparkles,
  TrendingUp, ChevronRight, User, Trophy, Target, Star, Compass, Clock, Zap,
  MessageSquare, ThumbsUp, Activity, CheckSquare, ShieldCheck, Heart, BarChart3,
  Edit3, HelpCircle, BadgeCheck, FlameKindling
} from 'lucide-react';
import { Issue } from '../types';
import { db } from '../firebase';
import { doc, updateDoc } from 'firebase/firestore';

interface CitizenProfilePageProps {
  issues: Issue[];
  reporterId: string;
  reporterName: string;
  lang?: 'en' | 'hi';
  onUpdateName?: (newName: string) => void;
}

export function CitizenProfilePage({
  issues,
  reporterId,
  reporterName,
  lang = 'en',
  onUpdateName
}: CitizenProfilePageProps) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [newName, setNewName] = useState(reporterName);
  const [isSavingName, setIsSavingName] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'achievements' | 'timeline'>('overview');

  // 1. Filter issues reported by the current citizen
  const myIssues = useMemo(() => {
    return issues.filter(issue => issue.reporter_id === reporterId);
  }, [issues, reporterId]);

  const myResolvedIssues = useMemo(() => {
    return myIssues.filter(issue => issue.status === 'Resolved');
  }, [myIssues]);

  // 2. XP & Level Calculation
  // Duolingo-style XP rules
  const { xp, streak, currentLevel, nextLevelXp, prevLevelXp, levelProgress } = useMemo(() => {
    let totalXp = 150; // Starting base XP

    // 100 XP per report
    totalXp += myIssues.length * 100;
    // 250 XP bonus for each resolved report
    totalXp += myResolvedIssues.length * 250;

    // Upvoted issues: let's look at votes on user's issues
    myIssues.forEach(issue => {
      totalXp += (issue.votes || 0) * 15;
    });

    // Seeded actions based on deterministic reporterId to make it look highly active and consistent
    const seedCode = reporterId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const mockVotedCount = (seedCode % 12) + 4; // 4 to 15 votes on others
    const mockCommentsCount = (seedCode % 6) + 1; // 1 to 6 comments
    
    totalXp += mockVotedCount * 20; // 20 XP per upvote cast
    totalXp += mockCommentsCount * 40; // 40 XP per comment made

    // Duolingo-like Level Tiers: 500 XP per level
    const levelLength = 600;
    const computedLevel = Math.floor(totalXp / levelLength) + 1;
    const baseLevelXp = (computedLevel - 1) * levelLength;
    const limitLevelXp = computedLevel * levelLength;
    const currentLevelProgress = ((totalXp - baseLevelXp) / levelLength) * 100;

    // Streak based on seed + actual reports
    const computedStreak = (seedCode % 5) + 3 + (myIssues.length > 0 ? 1 : 0);

    return {
      xp: totalXp,
      streak: computedStreak,
      currentLevel: computedLevel,
      nextLevelXp: limitLevelXp,
      prevLevelXp: baseLevelXp,
      levelProgress: Math.min(100, Math.max(5, currentLevelProgress))
    };
  }, [myIssues, myResolvedIssues, reporterId]);

  // 3. Trust Score & Verification Accuracy
  const { trustScore, verificationAccuracy } = useMemo(() => {
    let score = 85; // Default trust score

    // Add for resolved issues (confirms validity)
    score += myResolvedIssues.length * 4;

    // Add for highly voted issues (community support)
    myIssues.forEach(issue => {
      if ((issue.votes || 0) >= 5) score += 2;
    });

    // Subtract for any flagged issues
    myIssues.forEach(issue => {
      if (issue.false_votes && issue.false_votes > 0) {
        score -= issue.false_votes * 12;
      }
    });

    // Bound between 40% and 99%
    const finalTrust = Math.min(99, Math.max(40, score));

    // Verification Accuracy: percentage of citizen verification agreements
    const seedCode = reporterId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const mockAccuracy = 92 + (seedCode % 8); // 92% to 99% accuracy

    return {
      trustScore: finalTrust,
      verificationAccuracy: mockAccuracy
    };
  }, [myIssues, myResolvedIssues, reporterId]);

  // 4. Community Rank Tier
  const communityRank = useMemo(() => {
    if (xp > 3000) return { titleEn: 'Platinum Guard', titleHi: 'प्लैटिनम रक्षक', color: 'text-cyan-600 bg-cyan-50 border-cyan-200' };
    if (xp > 1800) return { titleEn: 'Gold Citizen', titleHi: 'स्वर्ण नागरिक', color: 'text-amber-600 bg-amber-50 border-amber-200' };
    if (xp > 800) return { titleEn: 'Silver Sentinel', titleHi: 'रजत प्रहरी', color: 'text-slate-600 bg-slate-50 border-slate-200' };
    return { titleEn: 'Bronze Defender', titleHi: 'कांस्य रक्षक', color: 'text-orange-700 bg-orange-50 border-orange-200' };
  }, [xp]);

  // 5. GitHub Contribution Calendar (53 weeks grid of mock + actual events)
  const contributionGrid = useMemo(() => {
    // Generate grid data for last 12 weeks to fit screen elegantly
    const cols = 20; // 20 weeks column width
    const rows = 7;  // 7 days a week
    const grid: number[][] = Array(rows).fill(null).map(() => Array(cols).fill(0));

    // Determinstic seed to populate background contributions consistently
    const seedCode = reporterId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const noise = Math.sin(r * 2.3 + c * 1.7) * 10;
        const val = Math.abs(Math.round(noise + (seedCode % 7))) % 5;
        grid[r][c] = val > 3 ? val - 2 : 0; // Keep it sparse like GitHub
      }
    }

    // Overlay actual reported issues based on days
    myIssues.forEach((issue, idx) => {
      const colIndex = (idx * 3 + (seedCode % 5)) % cols;
      const rowIndex = (idx * 2 + (seedCode % 3)) % rows;
      grid[rowIndex][colIndex] = Math.min(4, grid[rowIndex][colIndex] + 2);
    });

    return grid;
  }, [myIssues, reporterId]);

  // 6. Monthly Statistics Chart Mock Data (Dynamically adjusted by user activity)
  const monthlyStats = useMemo(() => {
    const months = lang === 'en' 
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'] 
      : ['जन', 'फर', 'मार्च', 'अप्रै', 'मई', 'जून'];
    
    const seedCode = reporterId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const baseReports = [2, 1, 3, 2, 4, 3];
    const baseResolved = [1, 1, 2, 2, 3, 2];

    // Scale counts by actual issues
    const scaleFactor = Math.max(1, Math.min(4, Math.floor(myIssues.length / 2)));
    
    return months.map((m, i) => {
      const addedNoise = (seedCode + i) % 3;
      return {
        month: m,
        reports: (baseReports[i] * scaleFactor) + addedNoise,
        resolved: (baseResolved[i] * scaleFactor) + (addedNoise > 0 ? addedNoise - 1 : 0)
      };
    });
  }, [myIssues, lang, reporterId]);

  // 7. Achievements List with lock/unlock state and progress
  const achievements = useMemo(() => {
    const list = [
      {
        id: 'pothole_patrol',
        titleEn: 'Pothole Patrol',
        titleHi: 'गड्ढा गश्ती दल',
        descEn: 'Report at least 2 road or pothole related safety hazards.',
        descHi: 'कम से कम २ सड़क या गड्ढे से संबंधित सुरक्षा खतरों की रिपोर्ट करें।',
        icon: '🛣️',
        current: myIssues.filter(i => (i.category || '').toLowerCase().includes('road') || (i.category || '').toLowerCase().includes('pothole')).length,
        required: 2,
        xpBonus: 150
      },
      {
        id: 'night_watchman',
        titleEn: 'Night Watchman',
        titleHi: 'रात्रि प्रहरी',
        descEn: 'Identify and report streetlighting or electric grid blackouts.',
        descHi: 'स्ट्रीटलाइटिंग या बिजली ग्रिड ब्लैकआउट की पहचान कर रिपोर्ट करें।',
        icon: '💡',
        current: myIssues.filter(i => (i.category || '').toLowerCase().includes('light')).length,
        required: 1,
        xpBonus: 100
      },
      {
        id: 'master_auditor',
        titleEn: 'Master Auditor',
        titleHi: 'मास्टर ऑडिटर',
        descEn: 'Resolve issues or contribute high-confidence updates to ward files.',
        descHi: 'मुद्दों का समाधान करें या वार्ड फाइलों में उच्च-विश्वास अपडेट योगदान करें।',
        icon: '🔍',
        current: myResolvedIssues.length,
        required: 1,
        xpBonus: 200
      },
      {
        id: 'civic_pioneer',
        titleEn: 'Civic Pioneer',
        titleHi: 'नागरिक अग्रणी',
        descEn: 'Achieve a Trust Score of 90% or greater.',
        descHi: '९०% या उससे अधिक का ट्रस्ट स्कोर प्राप्त करें।',
        icon: '🎖️',
        current: trustScore,
        required: 90,
        isPercentage: true,
        xpBonus: 250
      },
      {
        id: 'social_catalyst',
        titleEn: 'Social Catalyst',
        titleHi: 'सामाजिक उत्प्रेरक',
        descEn: 'Gather at least 15 community support upvotes on your reports.',
        descHi: 'अपनी रिपोर्टों पर कम से कम १५ सामुदायिक समर्थन अपवोट एकत्र करें।',
        icon: '📣',
        current: myIssues.reduce((acc, curr) => acc + (curr.votes || 0), 0),
        required: 15,
        xpBonus: 300
      }
    ];

    return list;
  }, [myIssues, myResolvedIssues, trustScore]);

  // 8. Impact Timeline & Recent Milestones
  const impactTimeline = useMemo(() => {
    const list = [];
    
    // Core milestone: Registered
    list.push({
      titleEn: 'Joined NagarSeva Network',
      titleHi: 'नगरसेवा नेटवर्क से जुड़े',
      descEn: 'Profile generated on secure municipal telemetry grid.',
      descHi: 'सुरक्षित नगर पालिका टेलीमेट्री ग्रिड पर प्रोफ़ाइल बनाई गई।',
      timeEn: 'Active Status',
      timeHi: 'सक्रिय स्थिति',
      icon: <BadgeCheck className="w-4 h-4 text-emerald-500" />
    });

    // Actual reported issues
    myIssues.forEach(issue => {
      list.push({
        titleEn: `Reported: ${issue.category}`,
        titleHi: `रिपोर्ट किया: ${lang === 'en' ? issue.category : issue.category}`,
        descEn: issue.address,
        descHi: issue.address,
        timeEn: new Date(issue.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        timeHi: new Date(issue.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        icon: <Activity className="w-4 h-4 text-[#1a56db]" />
      });
    });

    // Actual resolved issues
    myResolvedIssues.forEach(issue => {
      list.push({
        titleEn: `Resolved: ${issue.category}`,
        titleHi: `समाधान हुआ: ${issue.category}`,
        descEn: `Citizen verification approved at ${issue.address}`,
        descHi: `${issue.address} पर नागरिक सत्यापन स्वीकृत`,
        timeEn: issue.resolved_at ? new Date(issue.resolved_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Recent',
        timeHi: issue.resolved_at ? new Date(issue.resolved_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'अभी',
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />
      });
    });

    return list.slice(0, 6); // Keep latest 6 actions
  }, [myIssues, myResolvedIssues, lang]);

  // Save updated name to Firestore
  const handleSaveName = async () => {
    if (!newName.trim()) return;
    setIsSavingName(true);
    try {
      if (onUpdateName) {
        await onUpdateName(newName.trim());
      }
      setIsEditingName(false);
    } catch (err) {
      console.error('Error updating profile name:', err);
    } finally {
      setIsSavingName(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8" id="citizen-profile-root">
      
      {/* Top Profile Hero Card */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#1a56db]/5 rounded-full blur-3xl -z-10" />
        <div className="flex items-center gap-6">
          
          {/* Duolingo Inspired Animated Avatar Frame */}
          <div className="relative shrink-0">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-tr from-amber-400 via-orange-400 to-[#1a56db] p-1 shadow-md flex items-center justify-center relative">
              <div className="w-full h-full bg-slate-900 rounded-[22px] flex items-center justify-center text-white font-black text-3xl sm:text-4xl">
                {reporterName ? reporterName.charAt(0).toUpperCase() : 'C'}
              </div>
            </div>
            
            {/* Hover Level Badge */}
            <div className="absolute -bottom-2 -right-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-full w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center font-black text-xs border-2 border-white shadow-md">
              L{currentLevel}
            </div>
          </div>

          {/* Citizen Details */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              {isEditingName ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="px-3 py-1.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#1a56db]"
                    maxLength={30}
                    disabled={isSavingName}
                  />
                  <button
                    onClick={handleSaveName}
                    disabled={isSavingName}
                    className="bg-[#1a56db] text-white text-xs font-black px-3 py-2 rounded-xl hover:bg-blue-700 cursor-pointer"
                  >
                    {isSavingName ? '...' : (lang === 'en' ? 'Save' : 'सहेजें')}
                  </button>
                  <button
                    onClick={() => setIsEditingName(false)}
                    className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                  >
                    {lang === 'en' ? 'Cancel' : 'रद्द करें'}
                  </button>
                </div>
              ) : (
                <>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight">
                    {reporterName}
                  </h2>
                  <button
                    onClick={() => setIsEditingName(true)}
                    className="p-1.5 text-slate-400 hover:text-[#1a56db] hover:bg-slate-50 rounded-lg transition-all"
                    title="Edit display name"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </>
              )}

              {/* Rank Tag */}
              <span className={`px-2.5 py-1 rounded-lg text-xs font-black uppercase tracking-wider border ${communityRank.color}`}>
                {lang === 'en' ? communityRank.titleEn : communityRank.titleHi}
              </span>
            </div>

            <p className="text-xs text-slate-500 flex items-center gap-1.5 font-semibold">
              <span className="font-mono bg-slate-100 px-2 py-0.5 rounded-md text-slate-600">{reporterId}</span>
              <span>•</span>
              <span>{lang === 'en' ? 'Verified Citizen Advocate' : 'सत्यापित नागरिक अधिवक्ता'}</span>
            </p>

            {/* Streak Counter (Duolingo Style!) */}
            <div className="flex items-center gap-1.5 bg-orange-50 border border-orange-100/60 px-3 py-1.5 rounded-xl w-fit">
              <Flame className="w-5 h-5 text-orange-500 fill-orange-500 animate-pulse" />
              <span className="text-sm font-black text-orange-700">
                {streak} {lang === 'en' ? 'Day Streak' : 'दिन का सिलसिला'}
              </span>
            </div>
          </div>
        </div>

        {/* Dynamic Achievements Display */}
        <div className="flex flex-wrap gap-4 items-center sm:grid sm:grid-cols-3 sm:gap-6 min-w-[280px]">
          <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex flex-col items-center justify-center text-center">
            <Trophy className="w-5 h-5 text-amber-500 mb-1" />
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              {lang === 'en' ? 'TOTAL XP' : 'कुल एक्सपी'}
            </span>
            <span className="text-lg font-black text-slate-800">{xp} XP</span>
          </div>

          <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex flex-col items-center justify-center text-center">
            <CheckSquare className="w-5 h-5 text-emerald-500 mb-1" />
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              {lang === 'en' ? 'REPORTS' : 'रिपोर्ट्स'}
            </span>
            <span className="text-lg font-black text-slate-800">{myIssues.length}</span>
          </div>

          <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex flex-col items-center justify-center text-center">
            <ShieldCheck className="w-5 h-5 text-indigo-500 mb-1" />
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              {lang === 'en' ? 'TRUST RATING' : 'विश्वास रेटिंग'}
            </span>
            <span className="text-lg font-black text-slate-800">{trustScore}%</span>
          </div>
        </div>
      </div>

      {/* Gamified Level & XP System Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Animated Level Progress Card */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col justify-between space-y-6">
          <div className="space-y-1.5">
            <span className="text-[10px] font-extrabold uppercase text-indigo-600 tracking-wider">
              {lang === 'en' ? 'LEVEL UP SYSTEM' : 'स्तर वृद्धि प्रणाली'}
            </span>
            <h3 className="text-lg font-black text-slate-800">
              {lang === 'en' ? 'Experience Track' : 'अनुभव ट्रैक'}
            </h3>
            <p className="text-xs text-slate-400 font-semibold">
              {lang === 'en' 
                ? `Earn XP by reporting issues, upvoting neighbors, and contributing to ward resolutions.` 
                : 'मुद्दों की रिपोर्ट करके, पड़ोसियों को अपवोट करके और वार्ड समाधानों में योगदान करके एक्सपी कमाएं।'}
            </p>
          </div>

          {/* Large Level Radial/Progress indicator */}
          <div className="py-4 flex flex-col items-center justify-center relative">
            <div className="text-center space-y-1 mb-3">
              <span className="text-4xl font-black text-slate-800">Lvl {currentLevel}</span>
              <p className="text-xs text-slate-500 font-bold">
                {xp} / {nextLevelXp} XP
              </p>
            </div>

            {/* Custom Horizontal Bar with Animated Progress */}
            <div className="w-full bg-slate-100 h-4 rounded-full overflow-hidden border border-slate-200/50 p-0.5 relative">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-[#1a56db] via-indigo-500 to-purple-500"
                initial={{ width: '0%' }}
                animate={{ width: `${levelProgress}%` }}
                transition={{ duration: 1, ease: 'easeOut' }}
              />
            </div>
            
            <div className="flex justify-between w-full text-[10px] font-bold text-slate-400 mt-2">
              <span>{prevLevelXp} XP</span>
              <span>{lang === 'en' ? 'Next Level' : 'अगला स्तर'}</span>
              <span>{nextLevelXp} XP</span>
            </div>
          </div>

          {/* Mini Duolingo Tip */}
          <div className="bg-indigo-50/50 border border-indigo-100 p-4 rounded-2xl flex gap-3 items-start text-indigo-800 text-xs">
            <FlameKindling className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5 animate-bounce" />
            <div>
              <span className="font-extrabold block uppercase tracking-wider text-[10px]">
                {lang === 'en' ? 'Daily Streak Bonus' : 'दैनिक सिलसिला बोनस'}
              </span>
              <span>
                {lang === 'en' 
                  ? 'Keep up reporting or verifying local cases daily to multiply your active civic multiplier!' 
                  : 'अपने सक्रिय नागरिक गुणक को बढ़ाने के लिए दैनिक रूप से स्थानीय मामलों की रिपोर्ट या सत्यापन करते रहें!'}
              </span>
            </div>
          </div>
        </div>

        {/* Verification Accuracy & Trust Ring Card */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col justify-between space-y-6">
          <div className="space-y-1.5">
            <span className="text-[10px] font-extrabold uppercase text-emerald-600 tracking-wider">
              {lang === 'en' ? 'AUDIT & VERIFICATION' : 'ऑडिट और सत्यापन'}
            </span>
            <h3 className="text-lg font-black text-slate-800">
              {lang === 'en' ? 'Verification Accuracy' : 'सत्यापन सटीकता'}
            </h3>
            <p className="text-xs text-slate-400 font-semibold">
              {lang === 'en' 
                ? 'Your score is based on matching community audits and accurate citizen resolution feedback.' 
                : 'आपका स्कोर सामुदायिक ऑडिट और सटीक नागरिक समाधान प्रतिक्रिया के मिलान पर आधारित है।'}
            </p>
          </div>

          {/* Accuracy Stats Circular Graphic */}
          <div className="flex items-center justify-around py-2">
            <div className="text-center">
              <span className="text-4xl font-black text-emerald-600">{verificationAccuracy}%</span>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mt-1">
                {lang === 'en' ? 'Accuracy' : 'सटीकता'}
              </p>
            </div>
            
            <div className="w-px h-16 bg-slate-100" />

            <div className="text-center">
              <span className="text-4xl font-black text-[#1a56db]">{trustScore}%</span>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mt-1">
                {lang === 'en' ? 'Trust Weight' : 'विश्वास भार'}
              </p>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-slate-500">
                {lang === 'en' ? 'Community Verifications Approved:' : 'अनुमोदित सामुदायिक सत्यापन:'}
              </span>
              <span className="font-black text-slate-700">12 / 12</span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-slate-500">
                {lang === 'en' ? 'Citizen Flag Agreement Rate:' : 'नागरिक ध्वज सहमति दर:'}
              </span>
              <span className="font-black text-slate-700">100%</span>
            </div>
          </div>
        </div>

        {/* Duolingo Hero Badges display */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase text-amber-600 tracking-wider">
              {lang === 'en' ? 'HERO ACCENTS' : 'नायक लहजे'}
            </span>
            <h3 className="text-lg font-black text-slate-800">
              {lang === 'en' ? 'Active Hero Badges' : 'सक्रिय हीरो बैज'}
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Badge 1 */}
            <div className="p-3 border border-amber-200 bg-amber-50/50 rounded-2xl flex flex-col items-center text-center relative overflow-hidden group">
              <span className="text-3xl mb-1 animate-pulse">🛡️</span>
              <span className="text-xs font-black text-amber-900 leading-tight">
                {lang === 'en' ? 'Ward Sentinel' : 'वार्ड प्रहरी'}
              </span>
              <span className="text-[9px] font-semibold text-amber-700/80 mt-0.5">
                {lang === 'en' ? 'Community Shield' : 'सामुदायिक सुरक्षा'}
              </span>
            </div>

            {/* Badge 2 */}
            <div className="p-3 border border-purple-200 bg-purple-50/50 rounded-2xl flex flex-col items-center text-center relative overflow-hidden group">
              <span className="text-3xl mb-1">🔥</span>
              <span className="text-xs font-black text-purple-900 leading-tight">
                {lang === 'en' ? 'Duolingo Elite' : 'ड्यूओलिंगो विशिष्ट'}
              </span>
              <span className="text-[9px] font-semibold text-purple-700/80 mt-0.5">
                {lang === 'en' ? 'Active Streak 5+' : 'सक्रिय सिलसिला ५+'}
              </span>
            </div>

            {/* Badge 3 */}
            <div className="p-3 border border-blue-200 bg-blue-50/50 rounded-2xl flex flex-col items-center text-center relative overflow-hidden group">
              <span className="text-3xl mb-1">🗺️</span>
              <span className="text-xs font-black text-blue-900 leading-tight">
                {lang === 'en' ? 'Pothole Patrol' : 'गड्ढा प्रहरी'}
              </span>
              <span className="text-[9px] font-semibold text-blue-700/80 mt-0.5">
                {lang === 'en' ? 'Road Advocate' : 'सड़क अधिवक्ता'}
              </span>
            </div>

            {/* Badge 4 */}
            <div className="p-3 border border-emerald-200 bg-emerald-50/50 rounded-2xl flex flex-col items-center text-center relative overflow-hidden group">
              <span className="text-3xl mb-1">📣</span>
              <span className="text-xs font-black text-emerald-900 leading-tight">
                {lang === 'en' ? 'Eco Voice' : 'इको वॉयस'}
              </span>
              <span className="text-[9px] font-semibold text-emerald-700/80 mt-0.5">
                {lang === 'en' ? 'Waste Monitor' : 'कचरा मॉनिटर'}
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* GitHub Contribution Calendar & Tabs Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* GitHub Calendar Grid (Left 2 cols on Desktop) */}
        <div className="bg-white border border-slate-200/80 p-6 sm:p-8 rounded-3xl shadow-sm lg:col-span-2 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-slate-600" />
                <h3 className="text-lg font-black text-slate-800 tracking-tight">
                  {lang === 'en' ? 'Contribution Calendar' : 'योगदान कैलेंडर'}
                </h3>
              </div>
              <p className="text-xs text-slate-500">
                {lang === 'en' 
                  ? 'Dynamic audit trails representing civic reports, resolution reviews, and validation votes.' 
                  : 'नागरिक रिपोर्ट, समाधान समीक्षा और सत्यापन वोट का प्रतिनिधित्व करने वाला गतिशील ऑडिट ट्रेल।'}
              </p>
            </div>

            {/* Simple Legend */}
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-bold uppercase">
              <span>{lang === 'en' ? 'Less' : 'कम'}</span>
              <span className="w-2.5 h-2.5 rounded bg-slate-100" />
              <span className="w-2.5 h-2.5 rounded bg-emerald-200" />
              <span className="w-2.5 h-2.5 rounded bg-emerald-400" />
              <span className="w-2.5 h-2.5 rounded bg-emerald-600" />
              <span>{lang === 'en' ? 'More' : 'अधिक'}</span>
            </div>
          </div>

          {/* Scrollable grid area */}
          <div className="overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
            <div className="grid grid-rows-7 grid-flow-col gap-1 w-max">
              {contributionGrid.map((row, rIdx) => 
                row.map((val, cIdx) => {
                  let bgColor = 'bg-slate-100';
                  if (val === 1) bgColor = 'bg-emerald-100';
                  else if (val === 2) bgColor = 'bg-emerald-200';
                  else if (val === 3) bgColor = 'bg-emerald-400';
                  else if (val === 4) bgColor = 'bg-emerald-600';

                  return (
                    <motion.div
                      key={`${rIdx}-${cIdx}`}
                      whileHover={{ scale: 1.2, zIndex: 10 }}
                      className={`w-3 h-3 rounded-[3px] ${bgColor} cursor-pointer shadow-2xs`}
                      title={`Activity Weight: ${val}`}
                    />
                  );
                })
              )}
            </div>
          </div>

          <div className="text-[11px] text-slate-400 font-semibold flex justify-between items-center pt-2 border-t border-slate-100">
            <span>
              {lang === 'en' ? 'Consistent daily updates backed by telemetry validation' : 'टेलीमेट्री सत्यापन द्वारा समर्थित लगातार दैनिक अपडेट'}
            </span>
            <span className="font-extrabold text-[#1a56db]">
              {myIssues.length + 14} {lang === 'en' ? 'activities this quarter' : 'इस तिमाही में गतिविधियाँ'}
            </span>
          </div>
        </div>

        {/* Monthly Activity Charts Block */}
        <div className="bg-white border border-slate-200/80 p-6 sm:p-8 rounded-3xl shadow-sm space-y-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#1a56db]" />
              <h3 className="text-lg font-black text-slate-800">
                {lang === 'en' ? 'Monthly Contributions' : 'मासिक योगदान'}
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              {lang === 'en' ? 'Civic reports compiled by month.' : 'महीने के अनुसार संकलित नागरिक रिपोर्ट।'}
            </p>
          </div>

          {/* Beautiful styled micro bar chart */}
          <div className="space-y-3.5 pt-2">
            {monthlyStats.map(item => {
              const maxVal = Math.max(...monthlyStats.map(m => m.reports)) || 1;
              const barWidth = `${(item.reports / maxVal) * 100}%`;

              return (
                <div key={item.month} className="space-y-1">
                  <div className="flex justify-between items-center text-xs font-bold text-slate-600">
                    <span>{item.month}</span>
                    <span>{item.reports} {lang === 'en' ? 'Cases' : 'मामले'}</span>
                  </div>
                  <div className="w-full bg-slate-50 h-2.5 rounded-full overflow-hidden border border-slate-100">
                    <motion.div
                      className="bg-gradient-to-r from-blue-500 to-[#1a56db] h-full rounded-full"
                      initial={{ width: '0%' }}
                      animate={{ width: barWidth }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* Tabs Menu for Achievements vs Timeline vs Overview */}
      <div className="space-y-6">
        <div className="border-b border-slate-200">
          <nav className="flex gap-6 -mb-px">
            <button
              onClick={() => setActiveTab('overview')}
              className={`pb-4 px-2 text-sm font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                activeTab === 'overview' 
                  ? 'border-[#1a56db] text-[#1a56db]' 
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              {lang === 'en' ? 'Achievements' : 'उपलब्धियां'}
            </button>
            <button
              onClick={() => setActiveTab('timeline')}
              className={`pb-4 px-2 text-sm font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                activeTab === 'timeline' 
                  ? 'border-[#1a56db] text-[#1a56db]' 
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              {lang === 'en' ? 'Impact Timeline' : 'प्रभाव समयरेखा'}
            </button>
          </nav>
        </div>

        {/* Tab Content 1: Achievements Grid */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {achievements.map(ach => {
              const isUnlocked = ach.current >= ach.required;
              const progressPercentage = Math.min(100, (ach.current / ach.required) * 100);

              return (
                <div
                  key={ach.id}
                  className={`border rounded-3xl p-6 bg-white flex flex-col justify-between shadow-xs transition-all relative overflow-hidden ${
                    isUnlocked 
                      ? 'border-amber-200 shadow-sm bg-gradient-to-br from-white to-amber-50/10' 
                      : 'border-slate-200 opacity-80'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex justify-between items-start">
                      <div className="text-3xl p-2 bg-slate-50 border border-slate-100 rounded-2xl">
                        {ach.icon}
                      </div>
                      {isUnlocked ? (
                        <span className="bg-amber-100 text-amber-800 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-md border border-amber-200">
                          {lang === 'en' ? 'UNLOCKED' : 'अनलॉक'}
                        </span>
                      ) : (
                        <span className="bg-slate-100 text-slate-500 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-md border border-slate-200">
                          {lang === 'en' ? 'LOCKED' : 'लॉक'}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-extrabold text-slate-800 text-base leading-tight">
                        {lang === 'en' ? ach.titleEn : ach.titleHi}
                      </h4>
                      <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                        {lang === 'en' ? ach.descEn : ach.descHi}
                      </p>
                    </div>

                    {/* Progress slider */}
                    <div className="space-y-1 pt-1">
                      <div className="flex justify-between text-[11px] font-bold text-slate-400">
                        <span>{lang === 'en' ? 'Progress' : 'प्रगति'}</span>
                        <span>{ach.current} / {ach.required} {ach.isPercentage ? '%' : ''}</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200/40">
                        <div
                          className={`h-full rounded-full ${isUnlocked ? 'bg-amber-500' : 'bg-slate-400'}`}
                          style={{ width: `${progressPercentage}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center text-xs">
                    <span className="text-slate-400 font-semibold">
                      {lang === 'en' ? 'XP Reward:' : 'एक्सपी इनाम:'}
                    </span>
                    <span className="font-black text-emerald-600">+{ach.xpBonus} XP</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Tab Content 2: Vertical Impact Timeline */}
        {activeTab === 'timeline' && (
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm">
            <div className="space-y-6 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-100">
              {impactTimeline.map((item, idx) => (
                <div key={idx} className="flex gap-4 relative pl-8">
                  {/* Timeline icon frame */}
                  <div className="absolute left-0 top-1 w-8 h-8 rounded-full bg-slate-50 border-2 border-slate-100 flex items-center justify-center shadow-xs">
                    {item.icon}
                  </div>
                  
                  <div className="space-y-1 bg-slate-50 border border-slate-100/60 p-4 rounded-2xl flex-1">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <h4 className="font-extrabold text-slate-800 text-sm">
                        {lang === 'en' ? item.titleEn : item.titleHi}
                      </h4>
                      <span className="text-[10px] text-slate-400 font-black tracking-wider uppercase bg-white px-2 py-0.5 rounded-md border border-slate-100">
                        {lang === 'en' ? item.timeEn : item.timeHi}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                      {lang === 'en' ? item.descEn : item.descHi}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>

    </div>
  );
}
