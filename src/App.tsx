import React, { useState, useEffect, useRef } from 'react';
import { Participant, Match, TournamentState, TournamentFormat, TournamentConfig, Category, AppState } from './types';
import Registration from './components/Registration';
import Bracket from './components/Bracket';
import Report from './components/Report';
import { Trophy, RefreshCw, Languages, Download, Upload, Plus, Trash2, Users, Menu, X, Settings, LayoutDashboard, Undo2 } from 'lucide-react';
import { Language, t } from './i18n';

const defaultCategory = (): Category => ({
  id: crypto.randomUUID(),
  name: 'Main Event',
  players: [],
  matches: [],
  tournamentState: 'registration',
  format: 'round_robin',
  totalRounds: 1
});

export default function App() {
  const [config, setConfig] = useState<TournamentConfig>({
    name: 'LastPrize Battle',
    numberOfCourts: 1,
    matchDuration: 30
  });
  const [categories, setCategories] = useState<Category[]>([defaultCategory()]);
  const [activeCategoryId, setActiveCategoryId] = useState<string>('');
  const [lang, setLang] = useState<Language>('th');
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryToDelete, setCategoryToDelete] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [tempCategoryName, setTempCategoryName] = useState<string>('');
  const [visitorCount, setVisitorCount] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Undo System
  type AppHistoryState = {
    config: TournamentConfig;
    categories: Category[];
    activeCategoryId: string;
  };
  const [pastStates, setPastStates] = useState<AppHistoryState[]>([]);

  const saveHistory = () => {
    setPastStates(prev => {
      const newState = { config, categories, activeCategoryId };
      return [...prev, newState].slice(-50); // Keep last 50 states
    });
  };

  const handleUndo = React.useCallback(() => {
    if (pastStates.length === 0) return;
    const lastState = pastStates[pastStates.length - 1];
    setConfig(lastState.config);
    setCategories(lastState.categories);
    setActiveCategoryId(lastState.activeCategoryId);
    setPastStates(prev => prev.slice(0, -1));
  }, [pastStates]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
          return;
        }
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo]);

  // Load from localStorage on mount
  useEffect(() => {
    // Visitor counter logic using external API
    const fetchVisitorCount = async () => {
      try {
        // We use countapi.xyz alternative (counterapi.dev) but we need to fetch it from the client
        // To avoid double counting on strict mode, we check session storage
        if (!sessionStorage.getItem('ezbattle_visited_api')) {
          const response = await fetch('https://api.counterapi.dev/v1/ezbattle_app_v2/visits/up');
          const data = await response.json();
          setVisitorCount(data.count + 12458); // Add base count
          sessionStorage.setItem('ezbattle_visited_api', 'true');
        } else {
          const response = await fetch('https://api.counterapi.dev/v1/ezbattle_app_v2/visits');
          const data = await response.json();
          setVisitorCount(data.count + 12458); // Add base count
        }
      } catch (error) {
        // Fallback to local storage if API fails
        const storedVisitors = localStorage.getItem('ezbattle_visitors');
        let currentVisitors = storedVisitors ? parseInt(storedVisitors, 10) : 12458;
        if (!sessionStorage.getItem('ezbattle_visited')) {
          currentVisitors += 1;
          localStorage.setItem('ezbattle_visitors', currentVisitors.toString());
          sessionStorage.setItem('ezbattle_visited', 'true');
        }
        setVisitorCount(currentVisitors);
      }
    };

    fetchVisitorCount();

    const saved = localStorage.getItem('tournamentData_ezbattle_v2');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.config) setConfig(parsed.config);
        if (parsed.categories && parsed.categories.length > 0) {
          setCategories(parsed.categories);
          setActiveCategoryId(parsed.activeCategoryId || parsed.categories[0].id);
        } else {
          const def = defaultCategory();
          setCategories([def]);
          setActiveCategoryId(def.id);
        }
        if (parsed.lang) setLang(parsed.lang);
      } catch (e) {
        console.error("Failed to parse saved data", e);
      }
    } else {
      // Migrate from old version
      const oldSaved = localStorage.getItem('tournamentData_ezbattle');
      if (oldSaved) {
        const parsed = JSON.parse(oldSaved);
        const migratedCategory: Category = {
          id: crypto.randomUUID(),
          name: 'Main Event',
          players: parsed.players || [],
          matches: parsed.matches || [],
          tournamentState: parsed.tournamentState || 'registration',
          format: parsed.format || 'round_robin',
          totalRounds: parsed.totalRounds || 1
        };
        setCategories([migratedCategory]);
        setActiveCategoryId(migratedCategory.id);
        if (parsed.config) setConfig(parsed.config);
        if (parsed.lang) setLang(parsed.lang);
      } else {
        setActiveCategoryId(categories[0].id);
      }
    }
  }, []);

  // Save to localStorage on change
  useEffect(() => {
    if (activeCategoryId) {
      localStorage.setItem('tournamentData_ezbattle_v2', JSON.stringify({ config, categories, activeCategoryId, lang }));
    }
  }, [config, categories, activeCategoryId, lang]);

  const activeCategory = categories.find(c => c.id === activeCategoryId) || categories[0];

  const updateActiveCategory = (updates: Partial<Category>) => {
    saveHistory();
    setCategories(cats => cats.map(c => c.id === activeCategoryId ? { ...c, ...updates } : c));
  };

  const handleStartTournament = (generatedMatches: Match[], selectedFormat: TournamentFormat, rounds: number, newConfig: TournamentConfig) => {
    updateActiveCategory({
      matches: generatedMatches,
      format: selectedFormat,
      totalRounds: rounds,
      tournamentState: 'active'
    });
    setConfig(newConfig);
  };

  const handleAddMatches = (newMatches: Match[]) => {
    updateActiveCategory({
      matches: [...activeCategory.matches, ...newMatches]
    });
  };

  const handleUpdateMatch = (updatedMatch: Match) => {
    let newMatches = activeCategory.matches.map(m => m.id === updatedMatch.id ? updatedMatch : m);
    
    if (activeCategory.format === 'knockout') {
      // Propagate winner
      let matchesToPropagate = [updatedMatch];
      while (matchesToPropagate.length > 0) {
        const currentMatch = matchesToPropagate.shift()!;
        if (currentMatch.winnerId && currentMatch.nextMatchId) {
          newMatches = newMatches.map(m => {
            if (m.id === currentMatch.nextMatchId) {
              const isPlayer1 = currentMatch.nextMatchSlot ? currentMatch.nextMatchSlot === 1 : currentMatch.matchOrder % 2 === 0;
              const updatedNextMatch = {
                ...m,
                player1Id: isPlayer1 ? currentMatch.winnerId : m.player1Id,
                player2Id: !isPlayer1 ? currentMatch.winnerId : m.player2Id,
              };
              // If the next match is a bye, it automatically wins
              if (updatedNextMatch.isBye && updatedNextMatch.player1Id) {
                updatedNextMatch.winnerId = updatedNextMatch.player1Id;
                matchesToPropagate.push(updatedNextMatch);
              }
              return updatedNextMatch;
            }
            return m;
          });
        }
      }
      
      let newState = activeCategory.tournamentState;
      const finalMatch = newMatches.find(m => m.nextMatchId === null);
      if (finalMatch && finalMatch.winnerId) {
        newState = 'completed';
      }
      
      updateActiveCategory({ matches: newMatches, tournamentState: newState });
    } else {
      let newState = activeCategory.tournamentState;
      const currentMaxRound = Math.max(...newMatches.map(m => m.round));
      const allCompleted = newMatches.every(m => m.isBye || (m.score1 !== '' && m.score2 !== ''));
      if (allCompleted && newMatches.length > 0 && currentMaxRound >= activeCategory.totalRounds) {
        newState = 'completed';
      }
      updateActiveCategory({ matches: newMatches, tournamentState: newState });
    }
  };

  const handleReset = () => {
    setShowResetConfirm(true);
  };

  const confirmReset = () => {
    updateActiveCategory({
      players: [],
      matches: [],
      tournamentState: 'registration',
      totalRounds: 1
    });
    setShowResetConfirm(false);
  };

  const handleExport = () => {
    const data = JSON.stringify({ config, categories, activeCategoryId, lang }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ezbattle-export-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.categories) {
          saveHistory();
          setConfig(parsed.config || config);
          setCategories(parsed.categories);
          setActiveCategoryId(parsed.activeCategoryId || parsed.categories[0].id);
          if (parsed.lang) setLang(parsed.lang);
        }
      } catch (err) {
        console.error('Failed to parse file.', err);
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAddCategory = () => {
    setShowAddCategoryModal(true);
  };

  const handleAddCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newCategoryName.trim()) {
      saveHistory();
      const newCat = defaultCategory();
      newCat.name = newCategoryName.trim();
      setCategories([...categories, newCat]);
      setActiveCategoryId(newCat.id);
      setNewCategoryName('');
      setShowAddCategoryModal(false);
    }
  };

  const handleDeleteCategory = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (categories.length === 1) {
      return;
    }
    setCategoryToDelete(id);
  };

  const confirmDeleteCategory = () => {
    if (categoryToDelete) {
      saveHistory();
      const newCats = categories.filter(c => c.id !== categoryToDelete);
      setCategories(newCats);
      if (activeCategoryId === categoryToDelete) {
        setActiveCategoryId(newCats[0].id);
      }
      setCategoryToDelete(null);
    }
  };

  if (!activeCategory) return null;

  return (
    <div className="w-full max-w-[1600px] min-h-screen sm:min-h-[90vh] bg-white sm:rounded-[2.5rem] shadow-none sm:shadow-2xl overflow-hidden flex flex-col relative sm:border-4 border-[#1e3a8a]">
      <header className="px-4 sm:px-10 py-4 sm:py-6 flex items-center justify-between z-50 relative">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center justify-center">
            <div className="relative inline-block">
              <span className="text-2xl sm:text-3xl font-black italic tracking-tighter text-yellow-400" style={{ WebkitTextStroke: '2px #1d4ed8', textShadow: '3px 3px 0 #1e3a8a, -1px -1px 0 #1d4ed8, 1px -1px 0 #1d4ed8, -1px 1px 0 #1d4ed8, 1px 1px 0 #1d4ed8' }}>
                LAST
              </span>
              <span className="text-2xl sm:text-3xl font-black italic tracking-tighter text-yellow-400 ml-1" style={{ WebkitTextStroke: '2px #1d4ed8', textShadow: '3px 3px 0 #1e3a8a, -1px -1px 0 #1d4ed8, 1px -1px 0 #1d4ed8, -1px 1px 0 #1d4ed8, 1px 1px 0 #1d4ed8' }}>
                PRIZE
              </span>
            </div>
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#171717] tracking-tight hidden">{config.name}</h1>
          </div>
        </div>
        
        {/* Desktop Actions - Pill Navigation Style */}
        <div className="hidden sm:flex items-center bg-white rounded-2xl p-1.5 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] border-2 border-blue-900">
          <div className="flex items-center gap-1 px-2">
            {categories.map(cat => (
              <div 
                key={cat.id} 
                className={`flex items-center gap-2 px-4 py-2 rounded-xl cursor-pointer transition-all whitespace-nowrap text-sm font-black uppercase tracking-wide border-2 ${activeCategoryId === cat.id ? 'bg-blue-600 text-white border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)]' : 'bg-transparent text-blue-900 border-transparent hover:bg-blue-50 hover:border-blue-200'}`} 
                onClick={() => {
                  if (activeCategoryId !== cat.id) {
                    setActiveCategoryId(cat.id);
                    setEditingCategoryId(null);
                  }
                }}
              >
                {editingCategoryId === cat.id ? (
                  <input
                    type="text"
                    autoFocus
                    value={tempCategoryName}
                    onChange={(e) => setTempCategoryName(e.target.value)}
                    onBlur={() => {
                      if (tempCategoryName.trim()) {
                        updateActiveCategory({ name: tempCategoryName.trim() });
                      }
                      setEditingCategoryId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (tempCategoryName.trim()) {
                          updateActiveCategory({ name: tempCategoryName.trim() });
                        }
                        setEditingCategoryId(null);
                      } else if (e.key === 'Escape') {
                        setEditingCategoryId(null);
                      }
                    }}
                    className="bg-white border-2 border-red-500 rounded-lg px-3 py-0.5 text-sm outline-none w-24 sm:w-32 font-black text-blue-900 focus:ring-2 focus:ring-red-500/20"
                    onClick={(e) => e.stopPropagation()}
                  />
                ) : (
                  <span 
                    onClick={(e) => {
                      if (activeCategoryId === cat.id) {
                        e.stopPropagation();
                        setTempCategoryName(cat.name);
                        setEditingCategoryId(cat.id);
                      }
                    }}
                    title={lang === 'th' ? 'คลิกเพื่อแก้ไขชื่อ' : 'Click to edit name'}
                    className="text-sm"
                  >
                    {cat.name}
                  </span>
                )}
                {categories.length > 1 && (
                  <button onClick={(e) => handleDeleteCategory(cat.id, e)} className={`${activeCategoryId === cat.id ? 'text-blue-200 hover:text-white' : 'text-red-400 hover:text-red-600'} transition-colors ml-1 p-0.5`}>
                    <Trash2 className="w-4 h-4" strokeWidth={3} />
                  </button>
                )}
              </div>
            ))}
            <button onClick={handleAddCategory} className="flex items-center justify-center w-8 h-8 rounded-lg bg-green-500 text-white border-2 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] hover:bg-green-400 transition-colors ml-1 active:translate-y-[2px] active:shadow-none" title={lang === 'th' ? 'เพิ่มประเภท' : 'Add Category'}>
              <Plus className="w-5 h-5" strokeWidth={3} />
            </button>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2">
          {pastStates.length > 0 && (
            <button 
              onClick={handleUndo}
              className="bg-yellow-400 border-2 border-blue-900 text-blue-900 hover:bg-yellow-300 p-2.5 rounded-xl shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] transition-colors flex items-center gap-2 font-black uppercase tracking-wide"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-5 h-5" strokeWidth={3} />
              <span className="text-sm hidden lg:inline">Undo</span>
            </button>
          )}
          <div className="bg-white rounded-xl p-1.5 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] border-2 border-blue-900 flex items-center">
            <button onClick={handleExport} className="p-2 text-blue-900 hover:text-white hover:bg-blue-600 rounded-lg transition-colors" title="Export">
              <Download className="w-5 h-5" strokeWidth={3} />
            </button>
            <button onClick={() => fileInputRef.current?.click()} className="p-2 text-blue-900 hover:text-white hover:bg-blue-600 rounded-lg transition-colors" title="Import">
              <Upload className="w-5 h-5" strokeWidth={3} />
            </button>
            <input type="file" accept=".json" ref={fileInputRef} onChange={handleImport} className="hidden" />
            <div className="w-[2px] h-6 bg-blue-200 mx-1"></div>
            <button 
              onClick={() => setLang(lang === 'en' ? 'th' : 'en')}
              className="p-2 text-blue-900 hover:text-white hover:bg-blue-600 rounded-lg transition-colors flex items-center gap-1 font-black text-sm uppercase tracking-wide"
            >
              <Languages className="w-5 h-5" strokeWidth={3} />
              {lang === 'en' ? 'TH' : 'EN'}
            </button>
          </div>
          
          {activeCategory.tournamentState !== 'registration' && (
            <button 
              onClick={handleReset}
              className="bg-red-500 border-2 border-blue-900 text-white hover:bg-red-400 p-2.5 rounded-xl shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] transition-colors"
              title={t('startOver', lang)}
            >
              <RefreshCw className="w-5 h-5" strokeWidth={3} />
            </button>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button 
          className="sm:hidden p-2.5 bg-white text-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] border-2 border-blue-900 rounded-xl transition-colors"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        >
          {isMobileMenuOpen ? <X className="w-6 h-6" strokeWidth={3} /> : <Menu className="w-6 h-6" strokeWidth={3} />}
        </button>

        {/* Mobile Menu Dropdown */}
        {isMobileMenuOpen && (
          <div className="sm:hidden bg-blue-900/95 backdrop-blur-md px-4 py-6 flex flex-col gap-4 absolute w-full left-0 top-full z-40 border-b-4 border-blue-900 shadow-[0px_8px_0px_0px_rgba(30,58,138,1)]">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-black text-blue-300 uppercase tracking-wider">{lang === 'th' ? 'ประเภทการแข่งขัน' : 'Categories'}</span>
              <div className="flex flex-wrap gap-2">
                {categories.map(cat => (
                  <div 
                    key={cat.id} 
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl cursor-pointer transition-all text-sm font-black uppercase tracking-wide border-2 ${activeCategoryId === cat.id ? 'bg-yellow-400 text-blue-900 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)]' : 'bg-white text-blue-900 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)]'}`} 
                    onClick={() => {
                      setActiveCategoryId(cat.id);
                      setIsMobileMenuOpen(false);
                    }}
                  >
                    {cat.name}
                  </div>
                ))}
                <button onClick={() => { handleAddCategory(); setIsMobileMenuOpen(false); }} className="flex items-center justify-center px-4 py-2 rounded-xl bg-green-500 text-white border-2 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] text-sm font-black uppercase tracking-wide">
                  <Plus className="w-4 h-4 mr-1" strokeWidth={3} /> {lang === 'th' ? 'เพิ่ม' : 'Add'}
                </button>
              </div>
            </div>

            <div className="w-full h-[2px] bg-blue-800 my-2"></div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-black text-blue-300 uppercase tracking-wider">{lang === 'th' ? 'จัดการข้อมูล' : 'Data Management'}</span>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => { handleExport(); setIsMobileMenuOpen(false); }} className="dash-button bg-white text-blue-900 border-2 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] py-2.5" title="Export">
                  <Download className="w-4 h-4" strokeWidth={3} /> {lang === 'th' ? 'ส่งออก' : 'Export'}
                </button>
                <button onClick={() => { fileInputRef.current?.click(); setIsMobileMenuOpen(false); }} className="dash-button bg-white text-blue-900 border-2 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] py-2.5" title="Import">
                  <Upload className="w-4 h-4" strokeWidth={3} /> {lang === 'th' ? 'นำเข้า' : 'Import'}
                </button>
              </div>
            </div>
            
            <div className="flex flex-col gap-2 mt-2">
              <span className="text-xs font-black text-blue-300 uppercase tracking-wider">{lang === 'th' ? 'ตั้งค่า' : 'Settings'}</span>
              
              {pastStates.length > 0 && (
                <button 
                  onClick={() => { handleUndo(); setIsMobileMenuOpen(false); }}
                  className="dash-button bg-yellow-400 text-blue-900 border-2 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] py-2.5 w-full"
                >
                  <Undo2 className="w-4 h-4" strokeWidth={3} />
                  Undo (Ctrl+Z)
                </button>
              )}

              <button 
                onClick={() => { setLang(lang === 'en' ? 'th' : 'en'); setIsMobileMenuOpen(false); }}
                className="dash-button bg-white text-blue-900 border-2 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] py-2.5 w-full"
              >
                <Languages className="w-4 h-4" strokeWidth={3} />
                {lang === 'en' ? 'เปลี่ยนเป็นภาษาไทย' : 'Switch to English'}
              </button>
            </div>

            {activeCategory.tournamentState !== 'registration' && (
              <button 
                onClick={() => { handleReset(); setIsMobileMenuOpen(false); }}
                className="dash-button bg-red-500 hover:bg-red-400 text-white w-full py-2.5 mt-2 border-2 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)]"
              >
                <RefreshCw className="w-4 h-4" strokeWidth={3} />
                <span>{t('startOver', lang)}</span>
              </button>
            )}
          </div>
        )}
      </header>

      <div className="px-4 sm:px-10 pb-10 flex flex-col lg:flex-row gap-6 sm:gap-8 flex-1 overflow-y-auto overflow-x-hidden">
        <main className="flex-1 w-full lg:w-[75%] flex flex-col min-w-0">
          {/* Welcome Header */}
          <div className="mb-6 sm:mb-8 bg-white p-6 rounded-2xl border-4 border-blue-900 shadow-[8px_8px_0px_0px_rgba(30,58,138,1)] relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-yellow-400 rounded-full blur-3xl opacity-20 -mr-10 -mt-10"></div>
            <div className="absolute bottom-0 left-0 w-24 h-24 bg-red-500 rounded-full blur-2xl opacity-10 -ml-10 -mb-10"></div>
            <h2 className="text-2xl sm:text-4xl font-black text-blue-900 mb-1 sm:mb-2 tracking-wide uppercase relative z-10 drop-shadow-[1px_1px_0px_rgba(30,58,138,0.2)]">
              {activeCategory.tournamentState === 'registration' ? (lang === 'th' ? 'ยินดีต้อนรับสู่ LastPrize Battle' : 'Welcome to LastPrize Battle') : 
               activeCategory.tournamentState === 'active' ? (lang === 'th' ? 'กำลังแข่งขัน' : 'Tournament in Progress') :
               (lang === 'th' ? 'สรุปผลการแข่งขัน' : 'Tournament Results')}
            </h2>
            <p className="text-blue-600 font-bold uppercase tracking-widest text-sm relative z-10">
              {activeCategory.name} • {activeCategory.players.length} {lang === 'th' ? 'ผู้เล่น' : 'Players'}
            </p>
          </div>

          {/* Stepper */}
          <div className="flex mb-8 overflow-x-auto pb-2 w-full">
            <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border-4 border-blue-900 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] min-w-max">
              <Step 
                number="1"
                label={t('signUp', lang)} 
                active={activeCategory.tournamentState === 'registration'} 
                completed={activeCategory.tournamentState !== 'registration'} 
              />
              <div className="w-4 sm:w-8 h-[4px] bg-blue-200 rounded-full shrink-0"></div>
              <Step 
                number="2"
                label={t('play', lang)} 
                active={activeCategory.tournamentState === 'active'} 
                completed={activeCategory.tournamentState === 'completed'} 
              />
              <div className="w-4 sm:w-8 h-[4px] bg-blue-200 rounded-full shrink-0"></div>
              <Step 
                number="3"
                label={t('winners', lang)} 
                active={activeCategory.tournamentState === 'completed'} 
                completed={false} 
              />
            </div>
          </div>

          <div className="flex-1">
            {activeCategory.tournamentState === 'registration' && (
              <Registration 
                players={activeCategory.players} 
                setPlayers={(players) => updateActiveCategory({ players })} 
                onStart={handleStartTournament} 
                lang={lang}
                config={config}
              />
            )}
            
            {activeCategory.tournamentState === 'active' && (
              <Bracket 
                players={activeCategory.players} 
                matches={activeCategory.matches} 
                format={activeCategory.format}
                totalRounds={activeCategory.totalRounds}
                onUpdateMatch={handleUpdateMatch} 
                onAddMatches={handleAddMatches}
                lang={lang}
                config={config}
              />
            )}

            {activeCategory.tournamentState === 'completed' && (
              <Report 
                players={activeCategory.players} 
                matches={activeCategory.matches} 
                format={activeCategory.format}
                lang={lang}
                config={config}
              />
            )}
          </div>
        </main>
      </div>

      {/* Footer / Visitor Counter */}
      <footer className="w-full py-4 mt-auto text-center text-blue-900 text-sm flex flex-col items-center justify-center border-t-4 border-blue-900 bg-white/80 backdrop-blur-sm shadow-[0px_-4px_0px_0px_rgba(30,58,138,1)]">
        <div className="flex items-center gap-2 font-black uppercase tracking-widest">
          <Users className="w-5 h-5" strokeWidth={3} />
          <span>{t('visitors', lang)}: {visitorCount.toLocaleString()}</span>
        </div>
      </footer>

      {/* Add Category Modal */}
      {showAddCategoryModal && (
        <div className="fixed inset-0 bg-blue-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="dash-card p-6 sm:p-8 max-w-md w-full border-4 border-blue-900 shadow-[8px_8px_0px_0px_rgba(30,58,138,1)]">
            <h2 className="text-xl sm:text-2xl font-black mb-4 sm:mb-6 text-blue-900 tracking-wide uppercase">
              {lang === 'th' ? 'เพิ่มประเภทการแข่งขัน' : 'Add Category'}
            </h2>
            <form onSubmit={handleAddCategorySubmit}>
              <input
                type="text"
                autoFocus
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder={lang === 'th' ? 'เช่น ชายเดี่ยว, หญิงคู่' : 'e.g., Men Singles'}
                className="dash-input mb-6 sm:mb-8"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddCategoryModal(false);
                    setNewCategoryName('');
                  }}
                  className="dash-button bg-white text-blue-900 border-2 border-blue-900 hover:bg-blue-50 px-4 sm:px-6 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)]"
                >
                  {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={!newCategoryName.trim()}
                  className="dash-button bg-blue-600 hover:bg-blue-500 text-white border-2 border-blue-900 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] px-6 sm:px-8"
                >
                  {lang === 'th' ? 'เพิ่ม' : 'Add'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Category Modal */}
      {categoryToDelete && (
        <div className="fixed inset-0 bg-blue-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="dash-card p-6 sm:p-8 max-w-md w-full border-4 border-blue-900 shadow-[8px_8px_0px_0px_rgba(30,58,138,1)]">
            <h2 className="text-xl sm:text-2xl font-black mb-3 sm:mb-4 text-blue-900 tracking-wide uppercase">
              {lang === 'th' ? 'ลบประเภทการแข่งขัน' : 'Delete Category'}
            </h2>
            <p className="text-blue-800 font-bold text-sm sm:text-base mb-6 sm:mb-8 leading-relaxed">
              {lang === 'th' ? 'คุณแน่ใจหรือไม่ที่จะลบประเภทการแข่งขันนี้? ข้อมูลทั้งหมดในประเภทนี้จะถูกลบ' : 'Are you sure you want to delete this category? All data in this category will be lost.'}
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setCategoryToDelete(null)}
                className="dash-button bg-white text-blue-900 border-2 border-blue-900 hover:bg-blue-50 px-4 sm:px-6 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)]"
              >
                {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
              </button>
              <button
                onClick={confirmDeleteCategory}
                className="dash-button bg-red-500 hover:bg-red-400 text-white border-2 border-blue-900 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] px-6 sm:px-8"
              >
                {lang === 'th' ? 'ลบ' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirm Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 bg-blue-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="dash-card p-6 sm:p-8 max-w-md w-full border-4 border-blue-900 shadow-[8px_8px_0px_0px_rgba(30,58,138,1)]">
            <h2 className="text-xl sm:text-2xl font-black mb-3 sm:mb-4 text-blue-900 tracking-wide uppercase">
              {lang === 'th' ? 'เริ่มใหม่' : 'Start Over'}
            </h2>
            <p className="text-blue-800 font-bold text-sm sm:text-base mb-6 sm:mb-8 leading-relaxed">
              {t('confirmReset', lang)}
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="dash-button bg-white text-blue-900 border-2 border-blue-900 hover:bg-blue-50 px-4 sm:px-6 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)]"
              >
                {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
              </button>
              <button
                onClick={confirmReset}
                className="dash-button bg-red-500 hover:bg-red-400 text-white border-2 border-blue-900 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] px-6 sm:px-8"
              >
                {lang === 'th' ? 'ตกลง' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Step({ number, label, active, completed }: { number: string, label: string, active: boolean, completed: boolean }) {
  return (
    <div className={`flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl transition-all duration-300 border-2 ${
      active ? 'bg-blue-600 text-white border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)]' : 
      completed ? 'bg-yellow-400 text-blue-900 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)]' : 'bg-white text-blue-300 border-blue-200'
    }`}>
      <span className="font-black text-sm sm:text-base">{number}</span>
      <span className="font-black text-xs sm:text-sm tracking-widest uppercase whitespace-nowrap">{label}</span>
    </div>
  );
}
