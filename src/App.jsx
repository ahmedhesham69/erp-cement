import React, { useState, useEffect } from 'react';
import { 
  Truck, Database, ShieldAlert, Sparkles, RefreshCw, 
  HelpCircle, Settings, HardDrive, LayoutGrid 
} from 'lucide-react';
import { 
  getQuotas, getTraders, getLoadings, createLoading,
  getDbMode, setDbMode, resetMockDatabase, seedFirebaseCollections 
} from './services/db';
import { isFirebaseConfigured } from './firebase';
import { translations } from './services/translations';

import FactoryQuotaDashboard from './components/FactoryQuotaDashboard';
import DailyLoadingForm from './components/DailyLoadingForm';
import ShipmentsList from './components/ShipmentsList';
import TraderLedgerView from './components/TraderLedgerView';

export default function App() {
  const [quotas, setQuotas] = useState([]);
  const [traders, setTraders] = useState([]);
  const [loadings, setLoadings] = useState([]);
  const [dbMode, setDbModeState] = useState(getDbMode());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lang, setLang] = useState(localStorage.getItem("cementflow_lang") || "en");
  
  // Controls feedback states
  const [seedingFirebase, setSeedingFirebase] = useState(false);
  const [seedingMessage, setSeedingMessage] = useState('');

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    localStorage.setItem("cementflow_lang", lang);
  }, [lang]);

  const t = (key) => {
    return translations[lang]?.[key] || key;
  };

  const loadAllData = async () => {
    setLoading(true);
    setError('');
    try {
      const [q, t, l] = await Promise.all([
        getQuotas(),
        getTraders(),
        getLoadings()
      ]);
      setQuotas(q);
      setTraders(t);
      setLoadings(l);
    } catch (err) {
      console.error("Failed to load application data:", err);
      setError("Database connection error. If using Firebase, check keys and security rules.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();

    // Listen to custom DB mode change events to reload data reactively
    const handleModeChange = () => {
      setDbModeState(getDbMode());
      loadAllData();
    };

    window.addEventListener("db-mode-changed", handleModeChange);
    return () => window.removeEventListener("db-mode-changed", handleModeChange);
  }, []);

  const handleModeToggle = (mode) => {
    try {
      setDbMode(mode);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleResetMock = () => {
    if (window.confirm(t('resetMockPrompt'))) {
      resetMockDatabase();
      loadAllData();
    }
  };

  const handleSeedFirebase = async () => {
    if (!window.confirm(t('seedFirebasePrompt'))) {
      return;
    }
    
    setSeedingFirebase(true);
    setSeedingMessage(lang === 'ar' ? 'جاري تهيئة المجموعات النشطة...' : 'Seeding active collections...');
    try {
      await seedFirebaseCollections();
      setSeedingMessage(lang === 'ar' ? 'تمت تهيئة قاعدة بيانات Firebase بنجاح!' : 'Firebase database successfully seeded!');
      loadAllData();
      setTimeout(() => setSeedingMessage(''), 3000);
    } catch (err) {
      setError(err.message || (lang === 'ar' ? 'فشلت التهيئة. تحقق من صلاحيات الكتابة.' : 'Seeding failed. Verify your security rules permit writes.'));
    } finally {
      setSeedingFirebase(false);
    }
  };

  const handleCreateShipment = async (formData) => {
    await createLoading(formData);
    loadAllData(); // Reload all statistics atomically
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#070b19] pb-10">
      
      {/* 1. STUNNING NAVIGATION HEADER */}
      <header className="sticky top-0 z-40 bg-[#0a0f24]/80 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-4">
        
        {/* Title Brand Logo */}
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-teal-500 shadow-md">
            <Truck className="w-5.5 h-5.5 text-white" />
            <span className="absolute -bottom-1 -right-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-teal-500"></span>
            </span>
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-slate-100 flex items-center gap-1.5 leading-none">
              {t('brandName')}
              <span className="text-[10px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 px-1.5 py-0.5 rounded font-mono">v1.0</span>
            </h1>
            <p className="text-[10.5px] text-slate-400 font-medium tracking-wide mt-1">{t('brandSubtitle')}</p>
          </div>
        </div>

        {/* Database Mode Switcher & Tools */}
        <div className="flex items-center flex-wrap justify-center gap-3.5">
          
          {/* Language Switcher */}
          <button
            onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 rounded-lg text-xs font-semibold text-slate-300 transition-colors font-sans"
          >
            <span>🌐</span>
            <span>{lang === 'en' ? 'العربية' : 'English'}</span>
          </button>

          {/* Active indicator */}
          <div className="flex items-center bg-[#0d1226] border border-slate-800 rounded-lg p-1 text-xs">
            <button
              onClick={() => handleModeToggle('mock')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md font-semibold transition-all ${
                dbMode === 'mock' 
                  ? 'bg-indigo-600/90 text-white shadow' 
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
              {t('mockStorage')}
            </button>
            <button
              onClick={() => handleModeToggle('firebase')}
              disabled={!isFirebaseConfigured}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md font-semibold transition-all ${
                dbMode === 'firebase' 
                  ? 'bg-emerald-600/90 text-white shadow' 
                  : 'text-slate-600 cursor-not-allowed'
              }`}
              title={!isFirebaseConfigured ? "Firebase config keys are missing. Configure in firebase.js to unlock." : ""}
            >
              <Database className="w-3.5 h-3.5" />
              {t('firestoreLive')}
            </button>
          </div>

          {/* Quick Administration Actions */}
          <div className="flex items-center gap-2">
            {dbMode === 'mock' ? (
              <button
                onClick={handleResetMock}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 rounded-lg text-xs font-semibold text-slate-300 transition-colors"
                title={lang === 'ar' ? 'إعادة تعيين المحاكاة إلى القيم الافتراضية' : 'Reset simulation parameters to default values'}
              >
                <RefreshCw className="w-3.5 h-3.5 text-indigo-400" />
                {t('resetMock')}
              </button>
            ) : (
              <button
                onClick={handleSeedFirebase}
                disabled={seedingFirebase}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-950/40 hover:bg-emerald-900/40 border border-emerald-800/50 rounded-lg text-xs font-semibold text-emerald-400 transition-colors"
              >
                <Database className="w-3.5 h-3.5" />
                {seedingFirebase ? (lang === 'ar' ? 'جاري التهيئة...' : 'Seeding...') : t('seedFirestore')}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* 2. PAGE CONTENT ROOT */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        
        {/* Connection status feedback panel */}
        {error && (
          <div className="flex items-start gap-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 p-4 rounded-xl text-sm">
            <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold">{t('dbError')}</h4>
              <p className="text-xs text-rose-400/90 mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {seedingMessage && (
          <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-3 rounded-lg text-sm">
            <Sparkles className="w-4 h-4 flex-shrink-0" />
            <span>{seedingMessage}</span>
          </div>
        )}

        {/* Database configuration banner */}
        {!isFirebaseConfigured && dbMode === 'mock' && (
          <div className="bg-indigo-950/20 border border-indigo-900/30 rounded-xl p-3.5 text-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-400">
            <span className="flex items-center gap-2">
              <Settings className="w-4 h-4 text-indigo-400" />
              <span>{t('runningInMock')}</span>
            </span>
            <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded text-center">
              {t('configureEnv')}
            </span>
          </div>
        )}

        {loading ? (
          /* Loading Indicator */
          <div className="flex flex-col items-center justify-center py-28 text-slate-400 space-y-3">
            <div className="w-8 h-8 border-4 border-indigo-500/20 border-t-indigo-600 rounded-full animate-spin" />
            <p className="text-xs font-semibold">{t('loadingSystemLedger')}</p>
          </div>
        ) : (
          /* Main Dashboard Layout */
          <div className="space-y-6">
            
            {/* Row 1: Factory Quota Comparative Analytics */}
            <section className="transition-all duration-300">
              <FactoryQuotaDashboard quotas={quotas} t={t} lang={lang} onDataChanged={loadAllData} />
            </section>

            {/* Row 2: Dispatcher Log Form & Trader Credit Ledger View */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
              
              {/* Daily Loading Entry Form (Grid: 2 cols) */}
              <section className="lg:col-span-2">
                <DailyLoadingForm 
                  quotas={quotas} 
                  traders={traders} 
                  onSubmitSuccess={handleCreateShipment} 
                  t={t}
                  lang={lang}
                />
              </section>

              {/* Trader credit and transactions timeline (Grid: 3 cols) */}
              <section className="lg:col-span-3">
                <TraderLedgerView 
                  traders={traders} 
                  loadings={loadings} 
                  onDataChanged={loadAllData} 
                  t={t}
                  lang={lang}
                />
              </section>

            </div>

            {/* Row 3: Shipment registry and Redirection controller */}
            <section>
              <ShipmentsList 
                loadings={loadings} 
                traders={traders} 
                quotas={quotas} 
                onDataChanged={loadAllData} 
                t={t}
                lang={lang}
              />
            </section>

          </div>
        )}
      </main>

      {/* Footer copyright */}
      <footer className="mt-12 text-center text-xs text-slate-600 font-medium">
        {t('footerCopyright')}
      </footer>
    </div>
  );
}
