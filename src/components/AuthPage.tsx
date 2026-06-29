import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Mail, Lock, User, MapPin, Loader2, ArrowRight, CheckCircle2, Shield } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider 
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { translations } from '../translations';

interface AuthPageProps {
  user: any;
  userProfile: any;
  showToast: (msg: string, type?: 'success' | 'error') => void;
  navigateTo: (hash: string) => void;
  lang?: 'en' | 'hi';
}

export function AuthPage({ user, userProfile, showToast, navigateTo, lang = 'en' }: AuthPageProps) {
  const t = translations[lang];
  const [isSignUp, setIsSignUp] = useState<boolean>(true);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [ward, setWard] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  // Setup state for post-Google login profile completion
  const [googleNeedsProfile, setGoogleNeedsProfile] = useState<boolean>(false);
  const [pendingGoogleUid, setPendingGoogleUid] = useState<string>('');
  const [pendingGoogleEmail, setPendingGoogleEmail] = useState<string>('');
  const [pendingGoogleName, setPendingGoogleName] = useState<string>('');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!email || !password) {
      showToast('Please fill in all standard credentials', 'error');
      return;
    }

    if (isSignUp && (!name || !ward)) {
      showToast('Please provide your name and ward selection to sign up', 'error');
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        // Create standard Email & Password user
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        const uid = credential.user.uid;

        // Save customized profile details to Firestore
        const profileData = {
          id: uid,
          name,
          email,
          ward,
          createdAt: new Date().toISOString()
        };

        await setDoc(doc(db, 'users', uid), profileData);
        showToast('Account created and civic profile saved! Welcome to NagarSeva.');
        
        // Wait briefly for state, then navigate to Dashboard
        setTimeout(() => navigateTo('#/dashboard'), 500);
      } else {
        // Standard Sign In
        await signInWithEmailAndPassword(auth, email, password);
        showToast('Successfully signed in. Welcome back!');
        setTimeout(() => navigateTo('#/dashboard'), 500);
      }
    } catch (err: any) {
      console.error('Email password auth failed:', err);
      let errMsg = lang === 'en' ? 'Authentication failed. Please verify your details.' : 'प्रमाणीकरण विफल रहा। कृपया अपने विवरण की पुष्टि करें।';
      if (err.code === 'auth/email-already-in-use') {
        errMsg = lang === 'en' 
          ? 'This email address is already in use by another citizen. Switching to Sign In...' 
          : 'यह ईमेल पता पहले से ही एक अन्य नागरिक द्वारा उपयोग में है। साइन इन पर स्विच कर रहे हैं...';
        setIsSignUp(false);
      } else if (err.code === 'auth/weak-password') {
        errMsg = lang === 'en' 
          ? 'Password is too weak. Please use at least 6 characters.'
          : 'पासवर्ड बहुत कमजोर है। कृपया कम से कम 6 वर्णों का उपयोग करें।';
      } else if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        errMsg = lang === 'en' 
          ? 'Invalid email or password. Please try again or sign up.'
          : 'अमान्य ईमेल या पासवर्ड। कृपया पुनः प्रयास करें या साइन अप करें।';
      } else if (err.code === 'auth/operation-not-allowed') {
        errMsg = lang === 'en'
          ? 'Email/Password Authentication is not enabled on this Firebase project. Please use "Continue with Google" below, or enable Email/Password in your Firebase Console under Authentication > Sign-in method.'
          : 'इस फायरबेस प्रोजेक्ट पर ईमेल/पासवर्ड प्रमाणीकरण सक्षम नहीं है। कृपया नीचे "गूगल के साथ जारी रखें" का उपयोग करें, या फायरबेस कंसोल में ईमेल/पासवर्ड सक्षम करें।';
      }
      showToast(errMsg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (loading) return;
    setLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const authUser = result.user;
      
      // Check if user already has a profile document
      const docRef = doc(db, 'users', authUser.uid);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        showToast(`Welcome back, ${docSnap.data().name || authUser.displayName}!`);
        setTimeout(() => navigateTo('#/dashboard'), 500);
      } else {
        // Prompt for profile details completion (such as Ward Number)
        setPendingGoogleUid(authUser.uid);
        setPendingGoogleEmail(authUser.email || '');
        setPendingGoogleName(authUser.displayName || '');
        setGoogleNeedsProfile(true);
        showToast('Google Sign In successful. Please complete your civic profile!');
      }
    } catch (err: any) {
      console.error('Google Sign In failed:', err);
      let errMsg = err.message || 'Google Sign In was cancelled or failed.';
      
      if (err.code === 'auth/unauthorized-domain') {
        errMsg = lang === 'en'
          ? 'This domain is not authorized for OAuth operations. Please go to your Firebase Console -> Authentication -> Settings -> Authorized domains, and add this app URL to the list.'
          : 'यह डोमेन OAuth के लिए अधिकृत नहीं है। कृपया फायरबेस कंसोल -> प्रमाणीकरण -> सेटिंग्स -> अधिकृत डोमेन में जाएं, और इस ऐप URL को सूची में जोड़ें।';
      } else if (err.code === 'auth/operation-not-allowed') {
        errMsg = lang === 'en'
          ? 'Google Sign-In is not enabled on this Firebase project. Please enable it in your Firebase Console under Authentication > Sign-in method.'
          : 'इस फायरबेस प्रोजेक्ट पर Google साइन-इन सक्षम नहीं है। कृपया इसे फायरबेस कंसोल में प्रमाणीकरण > साइन-इन विधि के अंतर्गत सक्षम करें।';
      } else if (err.code === 'auth/popup-closed-by-user') {
        errMsg = lang === 'en' ? 'Sign-in popup was closed before completing.' : 'साइन-इन पॉपअप पूरा होने से पहले बंद कर दिया गया था।';
      }
      
      showToast(errMsg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingGoogleName || !ward) {
      showToast('Please fill in your name and ward to complete your profile', 'error');
      return;
    }

    setLoading(true);
    try {
      const profileData = {
        id: pendingGoogleUid,
        name: pendingGoogleName,
        email: pendingGoogleEmail,
        ward: ward,
        createdAt: new Date().toISOString()
      };

      await setDoc(doc(db, 'users', pendingGoogleUid), profileData);
      showToast('Civic profile registered successfully!');
      
      // Force page reload or fast route trigger to refresh Auth Profile state
      window.location.reload();
    } catch (err) {
      console.error('Failed to save Google profile:', err);
      showToast('Failed to register civic profile. Please retry.', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (googleNeedsProfile) {
    return (
      <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-slate-50">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-white border border-slate-200 p-8 rounded-2xl shadow-xl space-y-6"
        >
          <div className="text-center space-y-2">
            <div className="inline-flex p-3.5 bg-blue-50 text-[#1a56db] rounded-2xl border border-blue-100">
              <Shield className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-extrabold text-[#0f172a]">{t.completeCivicProfile}</h2>
            <p className="text-sm text-slate-500">To unlock reports and leaderboards, please verify your ward context.</p>
          </div>

          <form onSubmit={handleGoogleProfileSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-black uppercase text-slate-400 tracking-wider">{t.fullName}</label>
              <div className="relative">
                <User className="absolute left-3.5 top-3 w-5 h-5 text-slate-400" />
                <input 
                  type="text"
                  value={pendingGoogleName}
                  onChange={(e) => setPendingGoogleName(e.target.value)}
                  className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1a56db]/20 focus:bg-white"
                  placeholder={t.fullName}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black uppercase text-slate-400 tracking-wider font-sans">{t.enterCityWard}</label>
              <div className="relative">
                <MapPin className="absolute left-3.5 top-3 w-5 h-5 text-slate-400" />
                <input 
                  type="text"
                  value={ward} 
                  onChange={(e) => setWard(e.target.value)}
                  className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1a56db]/20 focus:bg-white font-semibold text-slate-700"
                  placeholder="e.g. Mumbai, Andheri West"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#1a56db] hover:bg-[#1140a3] text-white font-bold py-3 rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  {t.completeRegistration} <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-blue-50/20 to-slate-50">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-md w-full bg-white border border-[#e2e8f0] p-8 rounded-3xl shadow-xl space-y-8"
      >
        <div className="text-center space-y-2">
          <div className="inline-flex bg-blue-100/60 p-3 rounded-2xl border border-blue-200 text-[#1a56db]">
            <Shield className="w-8 h-8" />
          </div>
          <h2 className="text-3xl font-extrabold text-[#0f172a]">
            {isSignUp ? t.joinNagarSeva : t.signInToNagarSeva}
          </h2>
          <p className="text-sm text-slate-500">
            {isSignUp 
              ? t.enterRealDetails 
              : t.accessDynamicDashboard
            }
          </p>
        </div>

        {/* Firebase Authentication Hint Banner */}
        <div className="bg-blue-50 border border-blue-100 text-slate-700 text-xs rounded-2xl p-4 space-y-1.5 shadow-sm">
          <p className="font-extrabold text-blue-700 flex items-center gap-1.5 text-xs">
            💡 {lang === 'en' ? 'Quick Sign-In Configured!' : 'त्वरित साइन-इन तैयार!'}
          </p>
          <p className="leading-relaxed font-semibold text-slate-600">
            {lang === 'en'
              ? 'Google Sign-In is fully configured and ready for immediate use. Simply use "Continue with Google" below! Email/Password is also supported if enabled in your Firebase Console.'
              : 'गूगल साइन-इन पूरी तरह से कॉन्फ़िगर है और तुरंत उपयोग के लिए तैयार है। बस नीचे "गूगल के साथ जारी रखें" का उपयोग करें! यदि फायरबेस कंसोल में सक्षम है, तो ईमेल/पासवर्ड भी समर्थित है।'}
          </p>
        </div>

        {/* Action Form */}
        <form onSubmit={handleAuth} className="space-y-5">
          
          {isSignUp && (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase text-slate-400 tracking-wider">{t.fullName}</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 w-5 h-5 text-slate-400" />
                  <input 
                    type="text" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1a56db]/20 focus:bg-white font-medium"
                    placeholder={t.fullName}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase text-slate-400 tracking-wider">{t.enterCityWard}</label>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-3 w-5 h-5 text-slate-400" />
                  <input 
                    type="text"
                    value={ward} 
                    onChange={(e) => setWard(e.target.value)}
                    className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1a56db]/20 focus:bg-white font-semibold text-slate-700"
                    placeholder="e.g. Mumbai, Andheri West"
                    required
                  />
                </div>
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-black uppercase text-slate-400 tracking-wider">{t.emailAddress}</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 w-5 h-5 text-slate-400" />
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1a56db]/20 focus:bg-white font-medium"
                placeholder="citizen@domain.in"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-black uppercase text-slate-400 tracking-wider">{t.password}</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 w-5 h-5 text-slate-400" />
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1a56db]/20 focus:bg-white font-medium"
                placeholder="••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#1a56db] hover:bg-[#1140a3] text-white font-bold py-3 rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                {isSignUp ? t.completeRegistration : t.signInNow}
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </form>

        {/* Social Dividers */}
        <div className="relative flex items-center justify-center">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-100"></div>
          </div>
          <span className="relative bg-white px-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">{t.orAuthenticateWith}</span>
        </div>

        {/* Google Authentication Trigger */}
        <button
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 border-2 border-slate-100 hover:border-slate-200 py-2.5 rounded-xl bg-slate-50 font-bold text-sm text-slate-700 transition-all shadow-xs"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24">
            <path
              fill="#EA4335"
              d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.14-5.136 4.14A5.72 5.72 0 0 1 8.24 12.8a5.72 5.72 0 0 1 5.751-5.743c1.5 0 2.87.575 3.93 1.503l3.07-3.07C18.995 3.515 16.59 2.5 13.99 2.5a9.74 9.74 0 0 0-9.74 9.74c0 5.38 4.36 9.74 9.74 9.74 5.98 0 9.74-4.21 9.74-9.916 0-.585-.05-1.154-.15-1.704H12.24z"
            />
          </svg>
          {t.googleSignIn}
        </button>

        {/* Toggle Form type links */}
        <p className="text-center text-xs text-slate-500 font-medium">
          {isSignUp ? t.alreadyRegistered : t.firstTimeReporting}
          <button 
            onClick={() => setIsSignUp(!isSignUp)}
            className="text-[#1a56db] font-extrabold ml-1.5 hover:underline focus:outline-none"
          >
            {isSignUp ? t.signOut.replace('Out', 'In') : t.signUpRegister}
          </button>
        </p>
      </motion.div>
    </div>
  );
}
