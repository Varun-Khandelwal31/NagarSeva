import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Sparkles, Send, Bot, User, ArrowRight, Loader2, HelpCircle, AlertTriangle, MapPin, Trash2, ShieldAlert } from 'lucide-react';
import { Issue } from '../types';

interface AICivicAssistantPageProps {
  issues: Issue[];
  userLocation: { lat: number; lng: number } | null;
  userId: string;
  navigateTo: (hash: string) => void;
  lang: 'en' | 'hi';
}

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  citedIssueIds?: string[];
}

export function AICivicAssistantPage({
  issues,
  userLocation,
  userId,
  navigateTo,
  lang,
}: AICivicAssistantPageProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initial welcome message
  useEffect(() => {
    const welcomeText = lang === 'en'
      ? "Hello! I am your **NagarSeva AI Civic Assistant** powered by Gemini. 🤖\n\nI have real-time access to our ward's grievance database. I can help you analyze local infrastructure, look up details, and track your reported issues.\n\n**Here are a few things you can ask me:**\n- *\"Show nearby potholes.\"*\n- *\"Why is my report pending?\"*\n- *\"Which area has the most issues?\"*\n- *\"How many garbage complaints today?\"*\n- *\"Summarize today's activity.\"*"
      : "नमस्ते! मैं जेमिनी द्वारा संचालित आपका **नगरसेवा एआई नागरिक सहायक** हूँ। 🤖\n\nमेरे पास हमारे वार्ड के शिकायत डेटाबेस की लाइव जानकारी है। मैं स्थानीय बुनियादी ढांचे का विश्लेषण करने, विवरण खोजने और आपकी दर्ज शिकायतों को ट्रैक करने में आपकी सहायता कर सकता हूँ।\n\n**आप मुझसे ये प्रश्न पूछ सकते हैं:**\n- *\"आसपास के गड्ढे दिखाएं।\"*\n- *\"मेरी शिकायत लंबित क्यों है?\"*\n- *\"किस क्षेत्र में सबसे अधिक समस्याएं हैं?\"*\n- *\"आज कचरे की कितनी शिकायतें आई हैं?\"*\n- *\"आज की गतिविधियों का सारांश बताएं।\"*";

    setMessages([
      {
        id: 'welcome',
        sender: 'assistant',
        text: welcomeText,
        timestamp: new Date(),
      },
    ]);
  }, [lang]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || loading) return;

    const userMessage: Message = {
      id: Math.random().toString(),
      sender: 'user',
      text: textToSend,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText('');
    setLoading(true);

    try {
      const response = await fetch('/api/gemini/civic-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: textToSend,
          issues,
          userLocation,
          userId,
        }),
      });

      if (!response.ok) {
        throw new Error('Server error processing request');
      }

      const data = await response.json();
      
      const assistantMessage: Message = {
        id: Math.random().toString(),
        sender: 'assistant',
        text: data.answer || "I could not generate an answer right now.",
        timestamp: new Date(),
        citedIssueIds: data.citedIssueIds || [],
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Error fetching civic assistant answer:', error);
      
      const errorMessage: Message = {
        id: Math.random().toString(),
        sender: 'assistant',
        text: lang === 'en' 
          ? "I am having trouble connecting to the municipal database servers right now. Please try again in a few moments."
          : "मैं अभी नगर निगम के डेटाबेस सर्वर से कनेक्ट नहीं हो पा रहा हूँ। कृपया कुछ क्षणों में पुनः प्रयास करें।",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const renderMessageText = (text: string) => {
    const lines = text.split('\n');
    return (
      <div className="space-y-2">
        {lines.map((line, i) => {
          let cleanLine = line;
          
          // Render markdown headers
          if (cleanLine.startsWith('### ')) {
            return <h4 key={i} className="text-[16px] font-black text-slate-900 mt-4 mb-1.5 flex items-center gap-1.5">{cleanLine.replace('### ', '')}</h4>;
          }
          if (cleanLine.startsWith('## ')) {
            return <h3 key={i} className="text-[18px] font-black text-slate-900 mt-5 mb-2 flex items-center gap-1.5">{cleanLine.replace('## ', '')}</h3>;
          }
          if (cleanLine.startsWith('# ')) {
            return <h2 key={i} className="text-[20px] font-black text-slate-900 mt-6 mb-2.5 flex items-center gap-1.5">{cleanLine.replace('# ', '')}</h2>;
          }

          // Bullet point parsing
          const isBullet = cleanLine.startsWith('- ') || cleanLine.startsWith('* ');
          if (isBullet) {
            cleanLine = cleanLine.substring(2);
          }

          // Process bold tokens and issue citations
          const parts: React.ReactNode[] = [];
          let index = 0;
          
          // Matches bold text e.g. **text** and citation brackets e.g. [Issue #id] or [Issue - id]
          const inlineRegex = /(\*\*.*?\*\*|\[Issue\s*(?:#|-)?\s*([a-zA-Z0-9]+)\])/gi;
          let match;
          
          while ((match = inlineRegex.exec(cleanLine)) !== null) {
            const matchStart = match.index;
            const matchText = match[0];
            
            // Add prior text
            if (matchStart > index) {
              parts.push(cleanLine.substring(index, matchStart));
            }
            
            if (matchText.startsWith('**') && matchText.endsWith('**')) {
              parts.push(<strong key={matchStart} className="font-extrabold text-slate-900">{matchText.slice(2, -2)}</strong>);
            } else {
              const issueId = match[2];
              const exists = issues.some(iss => iss.id === issueId);
              parts.push(
                <button
                  key={matchStart}
                  onClick={() => navigateTo(`#/issue/${issueId}`)}
                  className={`inline-flex items-center gap-1 mx-1 px-2 py-0.5 rounded text-xs font-black shadow-xs cursor-pointer select-none transition-all duration-150 ${
                    exists 
                      ? 'bg-blue-100 hover:bg-blue-200 text-blue-800 border border-blue-200' 
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                  }`}
                  title={exists ? "Click to view real-time issue detail" : "Issue reference marker"}
                >
                  🔍 {lang === 'en' ? 'Report' : 'रिपोर्ट'} #{issueId.substring(0, 6)}
                </button>
              );
            }
            
            index = inlineRegex.lastIndex;
          }
          
          if (index < cleanLine.length) {
            parts.push(cleanLine.substring(index));
          }

          if (isBullet) {
            return (
              <div key={i} className="flex items-start gap-2 pl-3">
                <span className="text-[#1a56db] mt-2 shrink-0 text-xs font-bold">•</span>
                <span className="text-slate-700 text-sm leading-relaxed">{parts}</span>
              </div>
            );
          }

          return <p key={i} className="text-slate-700 text-sm leading-relaxed">{parts}</p>;
        })}
      </div>
    );
  };

  const getEnglishChips = () => [
    { label: "Show nearby potholes", icon: "🛣️" },
    { label: "Why is my report pending?", icon: "📝" },
    { label: "Which area has the most issues?", icon: "📊" },
    { label: "How many garbage complaints today?", icon: "🗑️" },
    { label: "Summarize today's activity", icon: "📈" },
  ];

  const getHindiChips = () => [
    { label: "आसपास के गड्ढे दिखाएं", icon: "🛣️" },
    { label: "मेरी शिकायत लंबित क्यों है?", icon: "📝" },
    { label: "किस क्षेत्र में सबसे अधिक समस्याएं हैं?", icon: "📊" },
    { label: "आज कचरे की कितनी शिकायतें आई हैं?", icon: "🗑️" },
    { label: "आज की गतिविधियों का सारांश बताएं", icon: "📈" },
  ];

  const chips = lang === 'en' ? getEnglishChips() : getHindiChips();

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-80px)] bg-[#f8fafc]">
      {/* Assistant Header banner */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-800 text-white px-6 py-5 shadow-md flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3.5">
          <div className="bg-white/10 p-2.5 rounded-xl border border-white/15 backdrop-blur-xs flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
          </div>
          <div>
            <h2 className="text-lg font-black tracking-tight">
              {lang === 'en' ? 'NagarSeva AI Civic Assistant' : 'नगरसेवा एआई नागरिक सहायक'}
            </h2>
            <p className="text-[11px] sm:text-xs text-blue-100 font-semibold flex items-center gap-1">
              <Bot className="w-3.5 h-3.5 inline text-blue-200" />
              {lang === 'en' ? 'Powered by Gemini 3.5' : 'जेमिनी 3.5 द्वारा संचालित'}
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs font-bold px-3 py-1.5 bg-white/10 border border-white/15 rounded-lg text-blue-100 shadow-inner">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-ping inline-block" />
          <span>
            {lang === 'en' ? 'Database Connected' : 'डेटाबेस जुड़ा है'}
          </span>
        </div>
      </div>

      {/* Messages Thread list */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.sender === 'assistant' && (
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-md border border-indigo-200 shrink-0 mt-0.5">
                  <Bot className="w-5 h-5" />
                </div>
              )}

              <div className="flex flex-col max-w-[85%] sm:max-w-[75%] gap-1">
                <div
                  className={`px-4.5 py-3 rounded-2xl shadow-xs border ${
                    msg.sender === 'user'
                      ? 'bg-[#1a56db] text-white border-blue-600 rounded-tr-none'
                      : 'bg-white text-slate-800 border-slate-200/70 rounded-tl-none'
                  }`}
                >
                  {msg.sender === 'user' ? (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  ) : (
                    renderMessageText(msg.text)
                  )}
                </div>
                
                {/* Visual citations cards tray attached to the message */}
                {msg.sender === 'assistant' && msg.citedIssueIds && msg.citedIssueIds.length > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest pl-1">
                      {lang === 'en' ? 'Cited Grievances' : 'उद्धृत शिकायतें'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {msg.citedIssueIds.map((id) => {
                        const original = issues.find(i => i.id === id);
                        if (!original) return null;
                        return (
                          <button
                            key={id}
                            onClick={() => navigateTo(`#/issue/${id}`)}
                            className="flex items-center gap-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 shadow-2xs hover:shadow-xs text-left cursor-pointer transition-all duration-150 text-xs text-slate-700 font-bold shrink-0 hover:scale-[1.02]"
                          >
                            <span className="text-amber-500">
                              {original.category === 'Pothole' ? '🕳️' : original.category === 'Streetlight' ? '💡' : original.category === 'Water Leakage' ? '🚰' : original.category === 'Garbage' ? '🗑️' : original.category === 'Sewage' ? '🌀' : original.category === 'Tree Fall' ? '🌳' : '📋'}
                            </span>
                            <span className="truncate max-w-[140px]">{original.address}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                              original.status === 'Resolved' ? 'bg-green-100 text-green-800' : original.status === 'In Progress' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {original.status}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <span className="text-[10px] text-slate-400 font-bold pl-1 mt-0.5 select-none">
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              {msg.sender === 'user' && (
                <div className="w-9 h-9 rounded-xl bg-[#1e293b] text-white flex items-center justify-center shadow-md border border-slate-700 shrink-0 mt-0.5">
                  <User className="w-5 h-5" />
                </div>
              )}
            </div>
          ))}

          {/* Assistant thinking indicator */}
          {loading && (
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-md shrink-0 animate-pulse">
                <Bot className="w-5 h-5" />
              </div>
              <div className="bg-white border border-slate-200/70 rounded-2xl rounded-tl-none px-5 py-3 shadow-2xs flex items-center gap-3">
                <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
                <span className="text-sm font-bold text-slate-500 animate-pulse">
                  {lang === 'en' ? 'AI Assistant is analyzing ward records...' : 'ए एआई सहायक वार्ड रिकॉर्ड का विश्लेषण कर रहा है...'}
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Suggested helper prompts and input form controls */}
      <div className="p-4 sm:p-6 bg-white border-t border-slate-200/80 shrink-0">
        <div className="max-w-4xl mx-auto space-y-4">
          
          {/* Quick Helper Chips */}
          <div className="flex flex-wrap gap-2 overflow-x-auto pb-1 scrollbar-none">
            {chips.map((chip, idx) => (
              <button
                key={idx}
                disabled={loading}
                onClick={() => handleSendMessage(chip.label)}
                className="flex items-center gap-1.5 bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 border border-slate-200/70 hover:border-indigo-200 rounded-full px-4 py-2 text-xs font-bold text-slate-600 transition-all hover:scale-105 active:scale-95 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <span>{chip.icon}</span>
                <span>{chip.label}</span>
              </button>
            ))}
          </div>

          {/* Form input container */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage(inputText);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={loading}
              placeholder={
                lang === 'en'
                  ? "Ask Gemini about ward potholes, garbage issues, or report statuses..."
                  : "वार्ड के गड्ढों, कचरे की शिकायतों या रिपोर्ट की स्थिति के बारे में पूछें..."
              }
              className="flex-1 bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white rounded-xl px-4 py-3.5 text-sm font-bold placeholder-slate-400/90 text-slate-800 transition-all focus:outline-hidden disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || loading}
              className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl p-3.5 flex items-center justify-center hover:shadow-md transition-all active:scale-95 disabled:opacity-40 disabled:hover:shadow-none cursor-pointer"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
          
          <p className="text-[10px] text-center text-slate-400 font-bold tracking-tight uppercase">
            {lang === 'en' 
              ? "Civic data is processed safely and privately on NagarSeva core infrastructure"
              : "नागरिक डेटा को नगरसेवा कोर इन्फ्रास्ट्रक्चर पर सुरक्षित रूप से संसाधित किया जाता है"}
          </p>
        </div>
      </div>
    </div>
  );
}
