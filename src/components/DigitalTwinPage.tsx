import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Activity, Zap, Droplet, Trash2, Shield, AlertTriangle, CheckCircle, Clock,
  TrendingUp, TrendingDown, RefreshCw, Play, Pause, Sparkles, Database,
  Building2, HelpCircle, ChevronRight, Eye, Wrench, Thermometer
} from 'lucide-react';
import { Issue } from '../types';

interface DigitalTwinPageProps {
  issues: Issue[];
  lang?: 'en' | 'hi';
  navigateTo: (hash: string) => void;
}

interface CategoryTwinData {
  id: string;
  nameEn: string;
  nameHi: string;
  icon: React.ReactNode;
  color: string;
  borderColor: string;
  glowColor: string;
  sensorPrefix: string;
}

const TWIN_CATEGORIES: CategoryTwinData[] = [
  {
    id: 'Roads',
    nameEn: 'Roads & Pavement',
    nameHi: 'सड़कें और फुटपाथ',
    icon: <Wrench className="w-5 h-5 text-rose-600" />,
    color: 'from-rose-50 to-red-50 text-rose-800',
    borderColor: 'border-rose-200',
    glowColor: 'rgba(244, 63, 94, 0.15)',
    sensorPrefix: 'RD-S'
  },
  {
    id: 'Streetlights',
    nameEn: 'Streetlighting Grid',
    nameHi: 'स्ट्रीटलाइट ग्रिड',
    icon: <Zap className="w-5 h-5 text-amber-500" />,
    color: 'from-amber-50 to-yellow-50 text-amber-800',
    borderColor: 'border-amber-200',
    glowColor: 'rgba(245, 158, 11, 0.15)',
    sensorPrefix: 'SL-G'
  },
  {
    id: 'Garbage',
    nameEn: 'Waste Management',
    nameHi: 'कचरा प्रबंधन',
    icon: <Trash2 className="w-5 h-5 text-emerald-600" />,
    color: 'from-emerald-50 to-teal-50 text-emerald-800',
    borderColor: 'border-emerald-200',
    glowColor: 'rgba(16, 185, 129, 0.15)',
    sensorPrefix: 'WM-B'
  },
  {
    id: 'Water',
    nameEn: 'Water Distribution',
    nameHi: 'जल वितरण प्रणाली',
    icon: <Droplet className="w-5 h-5 text-blue-600" />,
    color: 'from-blue-50 to-indigo-50 text-blue-800',
    borderColor: 'border-blue-200',
    glowColor: 'rgba(59, 130, 246, 0.15)',
    sensorPrefix: 'WTR-P'
  },
  {
    id: 'Drainage',
    nameEn: 'Sewer & Drainage',
    nameHi: 'सीवेज और जल निकासी',
    icon: <Activity className="w-5 h-5 text-purple-600" />,
    color: 'from-purple-50 to-fuchsia-50 text-purple-800',
    borderColor: 'border-purple-200',
    glowColor: 'rgba(168, 85, 247, 0.15)',
    sensorPrefix: 'DRN-M'
  },
  {
    id: 'Trees',
    nameEn: 'Urban Forestry',
    nameHi: 'शहरी वानिकी',
    icon: <Activity className="w-5 h-5 text-teal-600" />,
    color: 'from-teal-50 to-green-50 text-teal-800',
    borderColor: 'border-teal-200',
    glowColor: 'rgba(20, 184, 166, 0.15)',
    sensorPrefix: 'TR-U'
  },
  {
    id: 'Electricity',
    nameEn: 'Power Distribution',
    nameHi: 'बिजली वितरण',
    icon: <Zap className="w-5 h-5 text-cyan-600" />,
    color: 'from-cyan-50 to-sky-50 text-cyan-800',
    borderColor: 'border-cyan-200',
    glowColor: 'rgba(6, 182, 212, 0.15)',
    sensorPrefix: 'PWR-T'
  }
];

export function DigitalTwinPage({ issues, lang = 'en', navigateTo }: DigitalTwinPageProps) {
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationOffset, setSimulationOffset] = useState<Record<string, number>>({});
  const [sensorEvents, setSensorEvents] = useState<Array<{ id: string; text: string; time: string; type: string }>>([]);
  const [isGeneratingBlueprint, setIsGeneratingBlueprint] = useState(false);
  const [geminiBlueprint, setGeminiBlueprint] = useState<string | null>(null);

  // Initialize some realistic mock IoT events
  useEffect(() => {
    const initialEvents = [
      { id: '1', text: 'IoT node RD-S02 (M.G. Road): Ground vibration within safe threshold.', time: 'Just now', type: 'info' },
      { id: '2', text: 'Substation PWR-T14: Load balance nominal at 64.2%.', time: '2 mins ago', type: 'info' },
      { id: '3', text: 'Flowmeter WTR-P08: Pressure variation detected near Sector 4.', time: '5 mins ago', type: 'warning' },
      { id: '4', text: 'Sewer sensor DRN-M21: Silt level reaching 40% volume limit.', time: '12 mins ago', type: 'info' }
    ];
    setSensorEvents(initialEvents);
  }, []);

  // Live simulation ticker to animate values in real-time
  useEffect(() => {
    if (!isSimulating) return;

    const interval = setInterval(() => {
      // 1. Randomly fluctuate category health or counts slightly to trigger Framer Motion animations
      setSimulationOffset(prev => {
        const next: Record<string, number> = { ...prev };
        TWIN_CATEGORIES.forEach(cat => {
          const change = (Math.random() - 0.5) * 4; // fluctuate between -2% and +2%
          const current = prev[cat.id] || 0;
          next[cat.id] = Math.max(-10, Math.min(10, current + change));
        });
        return next;
      });

      // 2. Generate a new realistic sensor feed event
      const randomCat = TWIN_CATEGORIES[Math.floor(Math.random() * TWIN_CATEGORIES.length)];
      const sensorNode = `${randomCat.sensorPrefix}0${Math.floor(Math.random() * 9) + 1}`;
      const statuses = [
        { text: `Telemetry nominal for ${sensorNode}.`, type: 'info' },
        { text: `Micro-vibrations logged at ${sensorNode}. Adjusting sensitivity.`, type: 'info' },
        { text: `Warning: Minor flow fluctuation detected at ${sensorNode}.`, type: 'warning' },
        { text: `Optimal operation status verified for ${sensorNode}.`, type: 'info' }
      ];
      const selectedStatus = statuses[Math.floor(Math.random() * statuses.length)];

      setSensorEvents(prev => [
        {
          id: Date.now().toString(),
          text: `${lang === 'en' ? 'IoT Alert' : 'आईओटी अलर्ट'} [${sensorNode}]: ${selectedStatus.text}`,
          time: lang === 'en' ? 'Just now' : 'अभी',
          type: selectedStatus.type
        },
        ...prev.slice(0, 7) // keep last 8 events
      ]);
    }, 4000);

    return () => clearInterval(interval);
  }, [isSimulating, lang]);

  // Compute metrics dynamically from the live issues array
  const categoryMetrics = useMemo(() => {
    const metrics: Record<string, {
      health: number;
      issueCount: number;
      avgResolutionHours: number;
      trend: 'Improving' | 'Stable' | 'Degrading';
      recommendation: string;
    }> = {};

    TWIN_CATEGORIES.forEach(cat => {
      // Map category ID to issues
      let mappedIssues = issues.filter(issue => {
        const issueCat = (issue.category || '').toLowerCase();
        if (cat.id === 'Roads') return issueCat.includes('pothole') || issueCat.includes('road');
        if (cat.id === 'Streetlights') return issueCat.includes('light');
        if (cat.id === 'Garbage') return issueCat.includes('garbage') || issueCat.includes('waste');
        if (cat.id === 'Water') return issueCat.includes('water') || issueCat.includes('leak');
        if (cat.id === 'Drainage') return issueCat.includes('sewage') || issueCat.includes('drain');
        if (cat.id === 'Trees') return issueCat.includes('tree');
        if (cat.id === 'Electricity') return issueCat.includes('electric') || issueCat.includes('power') || issueCat.includes('other');
        return false;
      });

      // Issue Count (unresolved: Open or In Progress)
      const unresolvedIssues = mappedIssues.filter(i => i.status !== 'Resolved');
      const unresolvedCount = unresolvedIssues.length;

      // Base Health is 96%.
      // Every unresolved issue reduces health depending on severity
      let penalty = 0;
      unresolvedIssues.forEach(issue => {
        const severity = (issue.urgency || issue.ai_severity || 'Medium').toLowerCase();
        if (severity === 'low') penalty += 2.5;
        else if (severity === 'medium') penalty += 5.0;
        else if (severity === 'high') penalty += 9.0;
        else if (severity === 'critical') penalty += 14.0;
      });

      // Apply simulation offset if simulating
      const offset = simulationOffset[cat.id] || 0;
      let calculatedHealth = Math.max(25, Math.min(100, Math.round(96 - penalty + offset)));

      // If there are literally no issues in this category, let's keep health high and realistic (e.g. 98%)
      if (mappedIssues.length === 0) {
        calculatedHealth = Math.round(Math.max(90, Math.min(100, 98 + offset)));
      }

      // Average Resolution Time (for resolved ones, else default to realistic value)
      const resolvedIssues = mappedIssues.filter(i => i.status === 'Resolved');
      let avgHours = 0;
      if (resolvedIssues.length > 0) {
        let totalHours = 0;
        resolvedIssues.forEach(issue => {
          const start = new Date(issue.created_at).getTime();
          const end = issue.resolved_at ? new Date(issue.resolved_at).getTime() : Date.now();
          totalHours += Math.max(1, (end - start) / (1000 * 60 * 60)); // hours
        });
        avgHours = Math.round((totalHours / resolvedIssues.length) * 10) / 10;
      } else {
        // High fidelity defaults per category
        if (cat.id === 'Roads') avgHours = 72.5;
        else if (cat.id === 'Streetlights') avgHours = 24.8;
        else if (cat.id === 'Garbage') avgHours = 12.2;
        else if (cat.id === 'Water') avgHours = 18.5;
        else if (cat.id === 'Drainage') avgHours = 36.4;
        else if (cat.id === 'Trees') avgHours = 8.6;
        else if (cat.id === 'Electricity') avgHours = 14.0;
      }

      // Trend
      let trend: 'Improving' | 'Stable' | 'Degrading' = 'Stable';
      if (unresolvedCount > 3) {
        trend = 'Degrading';
      } else if (resolvedIssues.length > unresolvedCount && resolvedIssues.length > 0) {
        trend = 'Improving';
      } else {
        trend = 'Stable';
      }

      // Dynamic AI Recommendations
      let recommendation = '';
      if (lang === 'en') {
        if (unresolvedCount === 0) {
          recommendation = `Optimal infrastructure status detected. Schedule standard routine diagnostics to prevent future issues.`;
        } else if (unresolvedCount > 0 && calculatedHealth < 70) {
          recommendation = `Urgent intervention recommended. Multiple unresolved reports detected. Dispatch high-priority work orders to resolve bottleneck.`;
        } else {
          recommendation = `Response dispatch is on track. Monitor resolution latency to maintain community satisfaction rates.`;
        }
      } else {
        if (unresolvedCount === 0) {
          recommendation = `इष्टतम बुनियादी ढांचा स्थिति पाई गई। भविष्य की समस्याओं को रोकने के लिए मानक नियमित नैदानिक परीक्षण शेड्यूल करें।`;
        } else if (unresolvedCount > 0 && calculatedHealth < 70) {
          recommendation = `तत्काल हस्तक्षेप की आवश्यकता है। कई अनसुलझी शिकायतें दर्ज हैं। समस्या के समाधान के लिए उच्च प्राथमिकता वाले कार्य आदेश जारी करें।`;
        } else {
          recommendation = `प्रतिक्रिया प्रेषण सही दिशा में है। सामुदायिक संतुष्टि दर बनाए रखने के लिए समाधान में लगने वाले समय की निगरानी करें।`;
        }
      }

      metrics[cat.id] = {
        health: calculatedHealth,
        issueCount: unresolvedCount,
        avgResolutionHours: avgHours,
        trend,
        recommendation
      };
    });

    return metrics;
  }, [issues, simulationOffset, lang]);

  // Overall City Health Index (Average of categories)
  const cityHealthIndex = useMemo(() => {
    const values = Object.values(categoryMetrics).map(m => m.health);
    const sum = values.reduce((a, b) => a + b, 0);
    return Math.round(sum / values.length);
  }, [categoryMetrics]);

  // Request strategic blueprint from Express API
  const generateCityBlueprint = async () => {
    setIsGeneratingBlueprint(true);
    setGeminiBlueprint(null);
    try {
      const response = await fetch('/api/gemini/daily-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issues })
      });
      const data = await response.json();
      setGeminiBlueprint(data.summary || 'Failed to generate summary blueprint.');
    } catch (err) {
      console.error('Error compiling blueprint:', err);
      setGeminiBlueprint('Municipal services system experiencing temporary high demand. Local fallback: High priority dispatches suggested for Water Supply (Sewerage) and Road Patching teams in Sector 4 & Central Ward.');
    } finally {
      setIsGeneratingBlueprint(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8" id="digital-twin-root">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="bg-[#1a56db]/10 p-2 rounded-xl text-[#1a56db]">
              <Activity className="w-5 h-5 animate-pulse" />
            </div>
            <span className="text-xs font-black text-[#1a56db] uppercase tracking-wider">
              {lang === 'en' ? 'HYPERLOCAL DIGITAL TWIN' : 'हाइपरलोकल डिजिटल ट्विन'}
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-[#0f172a] tracking-tight">
            {lang === 'en' ? 'Smart City Diagnostics Hub' : 'स्मार्ट सिटी डायग्नोस्टिक्स हब'}
          </h2>
          <p className="text-sm text-slate-500 max-w-xl">
            {lang === 'en' 
              ? 'Real-time telemetry and health monitoring of ward infrastructure, compiled dynamically from citizen reports and simulated IoT sensors.' 
              : 'वार्ड के बुनियादी ढांचे की वास्तविक समय टेलीमेट्री और स्वास्थ्य निगरानी, जो नागरिक रिपोर्टों और सिम्युलेटेड आईओटी सेंसर से संकलित है।'}
          </p>
        </div>

        {/* Live Simulation Control Button */}
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200/60 rounded-2xl p-4 shrink-0">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest block">
              {lang === 'en' ? 'SIMULATION SYSTEM' : 'सिमुलेशन सिस्टम'}
            </span>
            <span className="text-xs font-bold text-slate-700 block">
              {isSimulating 
                ? (lang === 'en' ? '● Real-time Telemetry Active' : '● लाइव टेलीमेट्री सक्रिय') 
                : (lang === 'en' ? 'Telemetry Suspended' : 'टेलीमेट्री निलंबित')}
            </span>
          </div>
          <button
            onClick={() => setIsSimulating(!isSimulating)}
            className={`p-3 rounded-xl shadow-md cursor-pointer transition-all active:scale-95 flex items-center justify-center ${
              isSimulating 
                ? 'bg-amber-500 hover:bg-amber-600 text-white' 
                : 'bg-[#1a56db] hover:bg-[#1140a3] text-white'
            }`}
            title={isSimulating ? 'Pause live simulator' : 'Run live telemetry simulator'}
          >
            {isSimulating ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Top Level Summary Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Core City Health Index Card */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-850 text-white p-8 rounded-3xl shadow-xl border border-slate-800 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 w-36 h-36 bg-emerald-500/10 rounded-full blur-2xl" />
          
          <div className="z-10 space-y-4">
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
                {lang === 'en' ? 'OVERALL CITY HEALTH' : 'समग्र शहर स्वास्थ्य'}
              </span>
              <span className="bg-emerald-500/20 text-emerald-400 px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {lang === 'en' ? 'LIVE PULSE' : 'लाइव पल्स'}
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <motion.span 
                key={cityHealthIndex}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="text-6xl font-black tracking-tighter"
              >
                {cityHealthIndex}%
              </motion.span>
              <span className="text-slate-400 text-sm font-semibold">
                {cityHealthIndex >= 85 ? (lang === 'en' ? 'Excellent' : 'उत्कृष्ट') : (lang === 'en' ? 'Stable' : 'स्थिर')}
              </span>
            </div>

            {/* Custom Interactive health gauge */}
            <div className="w-full bg-slate-800/80 h-3 rounded-full overflow-hidden border border-slate-700/50">
              <motion.div 
                className={`h-full rounded-full bg-gradient-to-r ${
                  cityHealthIndex >= 85 ? 'from-emerald-400 to-teal-400' : 'from-amber-400 to-orange-400'
                }`}
                initial={{ width: '0%' }}
                animate={{ width: `${cityHealthIndex}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              />
            </div>
          </div>

          <div className="z-10 mt-6 grid grid-cols-2 gap-4 pt-4 border-t border-slate-800">
            <div>
              <span className="text-[10px] text-slate-400 block uppercase font-bold tracking-wider">
                {lang === 'en' ? 'ACTIVE REPORTS' : 'सक्रिय शिकायतें'}
              </span>
              <span className="text-lg font-bold text-slate-100">
                {issues.filter(i => i.status !== 'Resolved').length}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase font-bold tracking-wider">
                {lang === 'en' ? 'TOTAL RESOLVED' : 'कुल हल की गईं'}
              </span>
              <span className="text-lg font-bold text-slate-100">
                {issues.filter(i => i.status === 'Resolved').length}
              </span>
            </div>
          </div>
        </div>

        {/* Live IoT Sensor event ticker */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm lg:col-span-2 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-indigo-600" />
                <h3 className="text-lg font-black text-slate-800 tracking-tight">
                  {lang === 'en' ? 'IoT Sensor Grid Status' : 'आईओटी सेंसर ग्रिड स्थिति'}
                </h3>
              </div>
              <span className="text-[10px] text-indigo-600 font-extrabold uppercase bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-md tracking-wider">
                {lang === 'en' ? 'TELEMETRY' : 'टेलीमेट्री'}
              </span>
            </div>

            {/* Event logs scrolling */}
            <div className="space-y-2.5 max-h-[140px] overflow-y-auto pr-1">
              <AnimatePresence initial={false}>
                {sensorEvents.map((evt, idx) => (
                  <motion.div
                    key={evt.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.3 }}
                    className={`flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold ${
                      evt.type === 'warning' 
                        ? 'bg-amber-50 border-amber-100 text-amber-800' 
                        : 'bg-slate-50 border-slate-100 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className={`w-2 h-2 rounded-full ${evt.type === 'warning' ? 'bg-amber-500 animate-ping' : 'bg-indigo-400'}`} />
                      <span className="truncate">{evt.text}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0 ml-4 font-normal">{evt.time}</span>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 text-slate-400 text-xs flex justify-between items-center">
            <span>
              {lang === 'en' ? 'Total monitored IoT nodes: 254' : 'कुल मॉनिटर किए गए आईओटी नोड्स: २५४'}
            </span>
            <span className="font-bold text-indigo-600">
              {lang === 'en' ? 'Active Sync' : 'सक्रिय सिंक'}
            </span>
          </div>
        </div>
      </div>

      {/* Grid of Categories - The Core of the Digital Twin */}
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-xl font-black text-slate-800 tracking-tight">
            {lang === 'en' ? 'Ward Infrastructure Telemetry' : 'वार्ड बुनियादी ढांचा टेलीमेट्री'}
          </h3>
          <span className="text-xs text-slate-400 font-semibold">
            {lang === 'en' ? 'Click on cards to trigger dispatches' : 'डिस्पैच ट्रिगर करने के लिए कार्ड पर क्लिक करें'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {TWIN_CATEGORIES.map(cat => {
            const data = categoryMetrics[cat.id] || {
              health: 98,
              issueCount: 0,
              avgResolutionHours: 24,
              trend: 'Stable',
              recommendation: 'Nominal.'
            };

            const isCritical = data.health < 65;
            const isOptimal = data.health >= 90;

            return (
              <motion.div
                key={cat.id}
                layout
                whileHover={{ y: -4, boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.05)' }}
                className={`bg-white border rounded-3xl p-6 flex flex-col justify-between shadow-sm transition-all relative overflow-hidden ${
                  isCritical ? 'border-rose-300 ring-2 ring-rose-100' : 'border-slate-200/80'
                }`}
                style={{
                  boxShadow: `0 8px 30px ${cat.glowColor}`
                }}
              >
                {/* Upper row */}
                <div className="space-y-4">
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2.5 rounded-2xl bg-gradient-to-br ${cat.color} border ${cat.borderColor} flex items-center justify-center`}>
                        {cat.icon}
                      </div>
                      <div>
                        <h4 className="font-extrabold text-[#0f172a] text-[15px] leading-tight">
                          {lang === 'en' ? cat.nameEn : cat.nameHi}
                        </h4>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {cat.sensorPrefix}-0{Math.floor(cat.id.length * 2.3)}
                        </span>
                      </div>
                    </div>

                    {/* Health meter badge */}
                    <div className="text-right">
                      <div className={`text-lg font-black tracking-tight ${
                        isOptimal ? 'text-emerald-600' : isCritical ? 'text-rose-600' : 'text-amber-600'
                      }`}>
                        {data.health}%
                      </div>
                      <span className="text-[9px] font-bold text-slate-400 block uppercase tracking-wider">
                        {lang === 'en' ? 'HEALTH' : 'स्वास्थ्य'}
                      </span>
                    </div>
                  </div>

                  {/* Horizontal progress visualization */}
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200/40">
                    <motion.div
                      className={`h-full rounded-full bg-gradient-to-r ${
                        isOptimal ? 'from-emerald-400 to-teal-400' : isCritical ? 'from-rose-500 to-red-500' : 'from-amber-400 to-yellow-500'
                      }`}
                      initial={{ width: '0%' }}
                      animate={{ width: `${data.health}%` }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                    />
                  </div>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-2 gap-4 py-3 border-y border-slate-100 text-xs font-bold text-slate-700">
                    <div>
                      <span className="text-[9px] text-slate-400 block uppercase font-black tracking-wider mb-0.5">
                        {lang === 'en' ? 'ACTIVE CASELOAD' : 'सक्रिय मामले'}
                      </span>
                      <span className="text-sm font-black text-slate-800">
                        {data.issueCount} {lang === 'en' ? 'Issues' : 'मामले'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[9px] text-slate-400 block uppercase font-black tracking-wider mb-0.5">
                        {lang === 'en' ? 'AVG RESOLUTION' : 'औसत समाधान'}
                      </span>
                      <span className="text-sm font-black text-slate-800 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {data.avgResolutionHours}h
                      </span>
                    </div>
                  </div>

                  {/* Trend Indicator */}
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-400">
                      {lang === 'en' ? 'Status Trend:' : 'स्थिति रुझान:'}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full flex items-center gap-1 ${
                      data.trend === 'Improving' 
                        ? 'bg-green-50 text-green-700' 
                        : data.trend === 'Degrading' 
                          ? 'bg-rose-50 text-rose-700 animate-pulse' 
                          : 'bg-slate-50 text-slate-600'
                    }`}>
                      {data.trend === 'Improving' ? (
                        <>
                          <TrendingUp className="w-3 h-3 text-green-600" />
                          {lang === 'en' ? 'Improving' : 'सुधार'}
                        </>
                      ) : data.trend === 'Degrading' ? (
                        <>
                          <TrendingDown className="w-3 h-3 text-rose-600" />
                          {lang === 'en' ? 'Degrading' : 'गिरावट'}
                        </>
                      ) : (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                          {lang === 'en' ? 'Stable' : 'स्थिर'}
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {/* AI Recommendation bubble */}
                <div className="mt-4 pt-4 border-t border-slate-50">
                  <div className="bg-slate-50 border border-slate-100 p-3 rounded-2xl flex gap-2 items-start text-slate-600 text-[11px] leading-relaxed relative">
                    <Sparkles className="w-3.5 h-3.5 text-[#1a56db] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-extrabold text-[9px] text-[#1a56db] uppercase tracking-wider block mb-0.5">
                        {lang === 'en' ? 'Twin Recommendation' : 'ट्विन अनुशंसा'}
                      </span>
                      <span>{data.recommendation}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Advanced Section: Mayor's Strategic AI Optimization Blueprint */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#1a56db]" />
              <h3 className="text-lg font-black text-slate-800 tracking-tight">
                {lang === 'en' ? 'Civic Optimization Blueprint' : 'नागरिक अनुकूलन ब्लूप्रिंट'}
              </h3>
            </div>
            <p className="text-sm text-slate-500">
              {lang === 'en' 
                ? 'Compile raw citizen telemetry into a unified municipal dispatch strategy using Gemini AI.' 
                : 'जेमिनी एआई का उपयोग करके कच्चे नागरिक टेलीमेट्री को एक एकीकृत नगरपालिका प्रेषण रणनीति में संकलित करें।'}
            </p>
          </div>

          <button
            onClick={generateCityBlueprint}
            disabled={isGeneratingBlueprint}
            className="bg-[#1a56db] hover:bg-[#1140a3] disabled:opacity-50 text-white font-extrabold text-sm px-6 py-3.5 rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            {isGeneratingBlueprint ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                {lang === 'en' ? 'Analyzing Telemetry Grid...' : 'टेलीमेट्री ग्रिड का विश्लेषण...'}
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-300" />
                {lang === 'en' ? 'Compile Mayor\'s AI Blueprint' : 'महापौर का एआई ब्लूप्रिंट संकलित करें'}
              </>
            )}
          </button>
        </div>

        {geminiBlueprint && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-blue-50/50 border border-blue-100 p-6 rounded-2xl text-slate-700 text-sm leading-relaxed"
          >
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-[#1a56db]" />
              <span className="font-extrabold text-xs text-[#1a56db] uppercase tracking-wider">
                {lang === 'en' ? 'OFFICIAL STRATEGIC COMPILATION BY GEMINI' : 'जेमिनी द्वारा आधिकारिक रणनीतिक संकलन'}
              </span>
            </div>
            <div className="prose prose-sm max-w-none text-slate-600 whitespace-pre-line font-medium">
              {geminiBlueprint}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
