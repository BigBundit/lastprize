import React, { useState } from 'react';
import { Participant, Match, TournamentFormat, TournamentConfig } from '../types';
import { Check, Edit2, X, Search, Zap, Download, Info, Trophy } from 'lucide-react';
import { toPng } from 'html-to-image';
import { Language, t } from '../i18n';

interface Props {
  players: Participant[];
  matches: Match[];
  format: TournamentFormat;
  totalRounds: number;
  onUpdateMatch: (match: Match) => void;
  onAddMatches: (matches: Match[]) => void;
  lang: Language;
  config: TournamentConfig;
}

export default function Bracket({ players, matches, format, totalRounds, onUpdateMatch, onAddMatches, lang, config }: Props) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showRulesPopup, setShowRulesPopup] = useState(false);
  const [editingRoundTime, setEditingRoundTime] = useState<number | null>(null);
  const [tempRoundTime, setTempRoundTime] = useState<string>('');

  const currentMaxRound = Math.max(...matches.map(m => m.round));
  const rounds = Array.from({ length: currentMaxRound }, (_, i) => i + 1);
  const [activeRound, setActiveRound] = useState<number>(currentMaxRound);

  const getPlayerName = (id: string | null) => {
    if (!id) return 'TBD';
    return players.find(p => p.id === id)?.name || 'Unknown';
  };

  // Update active round when a new round is added
  React.useEffect(() => {
    setActiveRound(currentMaxRound);
  }, [currentMaxRound]);

  // Standings calculation for Round Robin / Swiss
  const calculateStandings = () => {
    const standings = players.map(p => ({
      ...p,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      winRate: 0,
      points: 0
    }));

    matches.forEach(m => {
      if (m.isBye && m.player1Id) {
        const p1 = standings.find(s => s.id === m.player1Id);
        if (p1) {
          p1.played++;
          p1.won++;
          p1.points += 3;
        }
      } else if (m.score1 !== '' && m.score2 !== '') {
        const p1 = standings.find(s => s.id === m.player1Id);
        const p2 = standings.find(s => s.id === m.player2Id);
        
        if (p1 && p2) {
          p1.played++;
          p2.played++;
          
          if (m.score1 > m.score2) {
            p1.won++;
            p1.points += 3;
            p2.lost++;
          } else if (m.score1 < m.score2) {
            p2.won++;
            p2.points += 3;
            p1.lost++;
          } else {
            p1.drawn++;
            p2.drawn++;
            p1.points += 1;
            p2.points += 1;
          }
        }
      }
    });

    standings.forEach(s => {
      s.winRate = s.played > 0 ? (s.won / s.played) * 100 : 0;
    });
    
    // Sort by points, then winRate, then won
    return standings.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.winRate !== a.winRate) return b.winRate - a.winRate;
      return b.won - a.won;
    });
  };

  const handleGenerateNextRound = () => {
    const standings = calculateStandings();
    const newMatches: Match[] = [];
    const availablePlayers = [...standings];
    let matchCounter = 0;

    // Handle odd players: give BYE to lowest player who hasn't had a BYE
    if (availablePlayers.length % 2 !== 0) {
      let byePlayerIndex = availablePlayers.length - 1;
      for (let i = availablePlayers.length - 1; i >= 0; i--) {
        const hasHadBye = matches.some(m => m.isBye && m.player1Id === availablePlayers[i].id);
        if (!hasHadBye) {
          byePlayerIndex = i;
          break;
        }
      }
      const byePlayer = availablePlayers.splice(byePlayerIndex, 1)[0];
      newMatches.push({
        id: `rr-r${currentMaxRound + 1}-m${matchCounter++}`,
        round: currentMaxRound + 1,
        matchOrder: matchCounter,
        player1Id: byePlayer.id,
        player2Id: null,
        score1: '', score2: '', winnerId: byePlayer.id, nextMatchId: null, isBye: true
      });
    }

    // Pair remaining players 1v2, 3v4, etc.
    for (let i = 0; i < availablePlayers.length; i += 2) {
      const p1 = availablePlayers[i];
      const p2 = availablePlayers[i+1];
      newMatches.push({
        id: `rr-r${currentMaxRound + 1}-m${matchCounter++}`,
        round: currentMaxRound + 1,
        matchOrder: matchCounter,
        player1Id: p1.id,
        player2Id: p2.id,
        score1: '', score2: '', winnerId: null, nextMatchId: null, isBye: false
      });
    }

    onAddMatches(newMatches);
  };

  const handleExportRound = async (round: number) => {
    const element = document.getElementById(`round-${round}`);
    if (!element) return;
    
    try {
      const dataUrl = await toPng(element, {
        backgroundColor: '#f8fafc', // slate-50
        pixelRatio: 2,
        filter: (node) => {
          if (node instanceof HTMLElement && node.getAttribute('data-html2canvas-ignore') === 'true') {
            return false;
          }
          return true;
        }
      });
      
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `tournament-round-${round}.png`;
      link.click();
    } catch (err) {
      console.error('Failed to export image', err);
      alert('Failed to export image. Please try again.');
    }
  };

  const handleExportLeaderboard = async () => {
    const element = document.getElementById('leaderboard');
    if (!element) return;
    
    try {
      const dataUrl = await toPng(element, {
        backgroundColor: '#f8fafc', // slate-50
        pixelRatio: 2,
        filter: (node) => {
          if (node instanceof HTMLElement && node.getAttribute('data-html2canvas-ignore') === 'true') {
            return false;
          }
          return true;
        }
      });
      
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `tournament-leaderboard.png`;
      link.click();
    } catch (err) {
      console.error('Failed to export image', err);
      alert('Failed to export image. Please try again.');
    }
  };

  const filteredMatches = matches.filter(m => {
    if (!searchTerm) return true;
    const p1Name = getPlayerName(m.player1Id).toLowerCase();
    const p2Name = m.isBye ? 'bye' : getPlayerName(m.player2Id).toLowerCase();
    const term = searchTerm.toLowerCase();
    return p1Name.includes(term) || p2Name.includes(term);
  });

  const currentRoundMatches = matches.filter(m => m.round === currentMaxRound);
  const isCurrentRoundFinished = currentRoundMatches.every(m => m.isBye || (m.score1 !== '' && m.score2 !== ''));

  return (
    <div className="space-y-8 sm:space-y-12 w-full overflow-x-hidden">
      {format === 'round_robin' && (
        <div id="leaderboard" className="dash-card p-4 sm:p-8 overflow-x-auto relative w-full border-4 border-[#1e3a8a] shadow-[6px_8px_0px_#1e3a8a]">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-black text-xl sm:text-2xl text-[#1e3a8a] uppercase tracking-wide mx-auto flex items-center gap-2">
              <Trophy className="w-8 h-8 text-[#ffde00] drop-shadow-[2px_2px_0px_#1e3a8a]" /> {t('standings', lang)}
            </h3>
            <button 
              onClick={handleExportLeaderboard}
              data-html2canvas-ignore="true"
              className="absolute right-4 top-4 sm:right-8 sm:top-8 p-2 bg-[#ffde00] border-3 border-[#1e3a8a] rounded-full shadow-[2px_2px_0px_#1e3a8a] text-[#1e3a8a] hover:bg-[#ffed4a] transition-all active:translate-y-[2px] active:shadow-none"
              title={t('exportImage', lang)}
            >
              <Download className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2.5} />
            </button>
          </div>
          <div className="border-3 border-[#1e3a8a] rounded-2xl overflow-x-auto shadow-[4px_4px_0px_#1e3a8a]">
            <table className="w-full text-left text-xs sm:text-sm font-bold min-w-[600px]">
              <thead className="bg-[#3b4cca] text-white border-b-3 border-[#1e3a8a] uppercase tracking-wider">
                <tr>
                  <th className="py-3 sm:py-4 pl-4 sm:pl-6 font-black">#</th>
                  <th className="py-3 sm:py-4 font-black">{t('player', lang)}</th>
                  <th className="py-3 sm:py-4 text-center font-black">{t('played', lang)}</th>
                  <th className="py-3 sm:py-4 text-center text-[#ffde00] font-black">{t('won', lang)}</th>
                  <th className="py-3 sm:py-4 text-center text-blue-200 font-black">
                    <div className="flex items-center justify-center gap-1 cursor-pointer hover:text-white" onClick={() => setShowRulesPopup(true)}>
                      D <Info className="w-4 h-4 text-blue-200" />
                    </div>
                  </th>
                  <th className="py-3 sm:py-4 text-center text-[#ffde00] font-black">{t('lost', lang)}</th>
                  <th className="py-3 sm:py-4 text-center font-black">
                    <div className="flex items-center justify-center gap-1 cursor-pointer hover:text-white" onClick={() => setShowRulesPopup(true)}>
                      {t('winRate', lang)} <Info className="w-4 h-4 text-blue-200" />
                    </div>
                  </th>
                  <th className="py-3 sm:py-4 text-center text-[#ffde00] font-black text-sm sm:text-base" style={{ textShadow: '1px 1px 0 #1e3a8a' }}>{t('points', lang)}</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y-2 divide-[#1e3a8a]">
                {calculateStandings().map((s, idx) => (
                  <tr key={s.id} className="hover:bg-yellow-50 transition-colors">
                    <td className="py-3 sm:py-4 pl-4 sm:pl-6 text-[#1e3a8a] font-black">{idx + 1}</td>
                    <td className="py-3 sm:py-4 text-[#1e3a8a] font-black text-sm sm:text-base">{s.name}</td>
                    <td className="py-3 sm:py-4 text-center text-[#1e3a8a]">{s.played}</td>
                    <td className="py-3 sm:py-4 text-center text-[#3b4cca] font-black">{s.won}</td>
                    <td className="py-3 sm:py-4 text-center text-blue-600 font-bold">{s.drawn}</td>
                    <td className="py-3 sm:py-4 text-center text-[#cc0000] font-bold">{s.lost}</td>
                    <td className="py-3 sm:py-4 text-center text-[#1e3a8a] font-bold">{s.winRate.toFixed(1)}%</td>
                    <td className="py-3 sm:py-4 text-center text-[#cc0000] font-black text-base sm:text-lg">{s.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="dash-card p-4 sm:p-8 w-full overflow-hidden border-4 border-[#1e3a8a] shadow-[6px_8px_0px_#1e3a8a]">
        <div className="mb-6 sm:mb-8 w-full max-w-md mx-auto flex items-center bg-white border-3 border-[#1e3a8a] rounded-full overflow-hidden px-4 focus-within:border-[#cc0000] focus-within:ring-4 focus-within:ring-[#cc0000]/20 transition-all shadow-[inset_0_2px_4px_rgba(0,0,0,0.1)]">
          <Search className="text-[#1e3a8a] w-6 h-6 flex-shrink-0" strokeWidth={2.5} />
          <input 
            type="text" 
            placeholder={lang === 'th' ? 'ค้นหาผู้เล่น...' : 'Search player...'}
            className="w-full py-3 px-3 outline-none text-[#1e3a8a] font-bold bg-transparent placeholder-blue-300 min-w-0"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Round Tabs */}
        {rounds.length > 0 && !searchTerm && (
          <div className="flex overflow-x-auto gap-2 mb-8 pb-2 scrollbar-hide">
            {rounds.map(r => (
              <button
                key={r}
                onClick={() => setActiveRound(r)}
                className={`whitespace-nowrap px-6 py-3 rounded-xl font-black uppercase tracking-wide border-3 transition-all ${
                  activeRound === r 
                    ? 'bg-[#cc0000] text-white border-[#1e3a8a] shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] translate-y-[-2px]' 
                    : 'bg-white text-[#1e3a8a] border-[#1e3a8a] hover:bg-blue-50 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)]'
                }`}
              >
                {format === 'knockout' ? (
                  r === currentMaxRound ? `🏆 ${t('final', lang)}` : 
                  r === currentMaxRound - 1 ? `🔥 Semi-Finals` : 
                  `${t('round', lang)} ${r}`
                ) : (
                  `${t('round', lang)} ${r}`
                )}
              </button>
            ))}
          </div>
        )}

        <div className="pb-8 w-full">
          <div className="flex flex-col items-center gap-8 w-full">
            {rounds.filter(r => searchTerm ? true : r === activeRound).map(round => {
              const roundMatches = filteredMatches.filter(m => m.round === round).sort((a, b) => a.matchOrder - b.matchOrder);
              if (roundMatches.length === 0) return null;
              
              return (
                <div key={round} id={`round-${round}`} className="flex flex-col justify-start gap-4 sm:gap-6 w-full max-w-7xl p-4 sm:p-6 bg-blue-50 rounded-3xl border-3 border-[#1e3a8a] relative shadow-[4px_4px_0px_#1e3a8a]">
                  <div className="text-center flex flex-col items-center gap-3 mb-2">
                    <span className="inline-block bg-[#cc0000] text-white font-black px-6 py-2 rounded-full text-lg shadow-[2px_2px_0px_#1e3a8a] border-2 border-[#1e3a8a] uppercase tracking-wider">
                      {format === 'knockout' ? (
                        round === currentMaxRound ? `🏆 ${t('final', lang)}` : 
                        round === currentMaxRound - 1 ? `🔥 Semi-Finals` : 
                        `${t('round', lang)} ${round}`
                      ) : (
                        `${t('round', lang)} ${round}`
                      )}
                    </span>
                    
                    {/* Round Time (Editable) */}
                    {editingRoundTime === round ? (
                      <input
                        type="text"
                        autoFocus
                        value={tempRoundTime}
                        onChange={(e) => setTempRoundTime(e.target.value)}
                        onBlur={() => {
                          onUpdateMatch({
                            ...roundMatches[0],
                            customTime: tempRoundTime
                          });
                          setEditingRoundTime(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            onUpdateMatch({
                              ...roundMatches[0],
                              customTime: tempRoundTime
                            });
                            setEditingRoundTime(null);
                          } else if (e.key === 'Escape') {
                            setEditingRoundTime(null);
                          }
                        }}
                        className="text-sm font-bold text-[#1e3a8a] bg-white border-2 border-[#cc0000] px-3 py-1 rounded-full shadow-sm w-24 text-center outline-none focus:ring-2 focus:ring-[#cc0000]/20"
                        placeholder="10:00"
                      />
                    ) : (
                      <div 
                        className="text-sm font-bold text-[#1e3a8a] bg-[#ffde00] border-2 border-[#1e3a8a] px-4 py-1.5 rounded-full shadow-[2px_2px_0px_#1e3a8a] cursor-pointer hover:bg-[#ffed4a] transition-colors flex items-center gap-2"
                        onClick={() => {
                          setTempRoundTime(roundMatches[0]?.customTime || '');
                          setEditingRoundTime(round);
                        }}
                        title={lang === 'th' ? 'คลิกเพื่อแก้ไขเวลา' : 'Click to edit time'}
                      >
                        <span className="text-sm">🕒</span> {roundMatches[0]?.customTime || (lang === 'th' ? 'ตั้งเวลา' : 'Set Time')}
                      </div>
                    )}

                    <button 
                      onClick={() => handleExportRound(round)}
                      data-html2canvas-ignore="true"
                      className="absolute right-4 top-4 p-3 bg-white border-2 border-[#1e3a8a] rounded-full shadow-[2px_2px_0px_#1e3a8a] text-[#1e3a8a] hover:bg-blue-50 transition-all active:translate-y-[2px] active:shadow-none"
                      title={t('exportImage', lang)}
                    >
                      <Download className="w-5 h-5" strokeWidth={2.5} />
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 w-full">
                    {roundMatches.map((match, idx) => {
                      const courtNumber = (idx % config.numberOfCourts) + 1;
                      const timeSlot = Math.floor(idx / config.numberOfCourts);
                      const startTime = timeSlot * config.matchDuration;
                      
                      return (
                        <MatchCard 
                          key={match.id} 
                          match={match} 
                          getPlayerName={getPlayerName} 
                          onUpdateMatch={onUpdateMatch} 
                          format={format}
                          lang={lang}
                          courtNumber={courtNumber}
                          startTime={startTime}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {format === 'round_robin' && isCurrentRoundFinished && currentMaxRound < totalRounds && !searchTerm && (
          <div className="mt-8 flex justify-center">
            <button 
              onClick={handleGenerateNextRound}
              className="dash-button bg-yellow-400 hover:bg-yellow-300 text-blue-900 border-2 border-blue-900 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] text-base px-8 py-3 w-full sm:w-auto flex items-center justify-center gap-2 font-black uppercase tracking-wide"
            >
              <Zap className="w-6 h-6" fill="currentColor" strokeWidth={2} />
              {t('generateNextRound', lang)}
            </button>
          </div>
        )}
      </div>

      {/* Rules Popup */}
      {showRulesPopup && (
        <div className="fixed inset-0 bg-blue-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="dash-card p-6 max-w-md w-full border-4 border-blue-900 shadow-[8px_8px_0px_0px_rgba(30,58,138,1)]">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-black text-blue-900 uppercase tracking-wide">
                {lang === 'th' ? 'คำอธิบายตารางคะแนน' : 'Score Table Legend'}
              </h2>
              <button onClick={() => setShowRulesPopup(false)} className="text-blue-900 hover:text-red-500 p-1 rounded-full hover:bg-blue-50 transition-colors">
                <X className="w-6 h-6" strokeWidth={3} />
              </button>
            </div>
            <div className="space-y-4 text-blue-900 font-bold text-sm">
              <div className="flex gap-3 items-center">
                <span className="font-black text-yellow-500 w-10 text-center bg-yellow-50 border-2 border-yellow-500 rounded-lg py-1 shadow-[2px_2px_0px_0px_rgba(234,179,8,1)]">D</span>
                <span>{lang === 'th' ? 'Draw (เสมอ)' : 'Draw'}</span>
              </div>
              <div className="flex gap-3 items-center">
                <span className="font-black text-green-600 w-10 text-center bg-green-50 border-2 border-green-600 rounded-lg py-1 shadow-[2px_2px_0px_0px_rgba(22,163,74,1)]">WR</span>
                <span>{lang === 'th' ? 'Win Rate (เปอร์เซ็นต์ชนะ)' : 'Win Rate'}</span>
              </div>
            </div>
            <div className="mt-8 flex justify-end">
              <button
                onClick={() => setShowRulesPopup(false)}
                className="dash-button bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-wide border-2 border-blue-900 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)]"
              >
                {lang === 'th' ? 'เข้าใจแล้ว' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const MatchCard: React.FC<{ 
  match: Match; 
  getPlayerName: (id: string | null) => string;
  onUpdateMatch: (match: Match) => void;
  format: TournamentFormat;
  lang: Language;
  courtNumber: number;
  startTime: number;
}> = ({ 
  match, 
  getPlayerName, 
  onUpdateMatch,
  format,
  lang,
  courtNumber,
  startTime
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [score1, setScore1] = useState<number | ''>(match.score1);
  const [score2, setScore2] = useState<number | ''>(match.score2);

  const isPlayable = match.player1Id && match.player2Id && !match.isBye;
  const isCompleted = format === 'knockout' ? match.winnerId !== null : (match.score1 !== '' && match.score2 !== '');

  const handleSave = () => {
    if (score1 === '' || score2 === '') {
      alert('Please enter scores for both players! 📝');
      return;
    }
    
    if (format === 'knockout' && score1 === score2) {
      alert('No ties allowed in Knockout! Someone has to win! 🥊');
      return;
    }

    let winnerId = null;
    if (score1 > score2) winnerId = match.player1Id;
    else if (score2 > score1) winnerId = match.player2Id;
    
    onUpdateMatch({
      ...match,
      score1,
      score2,
      winnerId
    });
    setIsEditing(false);
  };

  const handleWinByBye = (winnerId: string | null) => {
    if (!winnerId) return;
    
    // Set score to 0-0 but assign a winner
    onUpdateMatch({
      ...match,
      score1: winnerId === match.player1Id ? 1 : 0,
      score2: winnerId === match.player2Id ? 1 : 0,
      winnerId
    });
    setIsEditing(false);
  };

  if (match.isBye) {
    return (
      <div className="bg-blue-50 border-2 border-dashed border-blue-300 rounded-xl p-4 opacity-70 flex flex-col items-center justify-center min-h-[100px]">
        <div className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-1">{t('bye', lang)}</div>
        <div className="font-bold text-blue-900 text-sm text-center">{getPlayerName(match.player1Id)}</div>
      </div>
    );
  }

  return (
    <div className={`relative bg-white border-2 border-blue-900 rounded-xl transition-all duration-200 ${
      isCompleted ? 'shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] opacity-90' : 
      isPlayable ? 'shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(30,58,138,1)]' : 'opacity-50 border-dashed'
    }`}>
      {/* Court Info */}
      <div className="absolute -top-3 -right-2 bg-red-500 text-white px-3 py-0.5 rounded-full font-black text-[10px] border-2 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] z-10 tracking-wide uppercase">
        {t('court', lang)} {courtNumber}
      </div>

      {isEditing ? (
        <div className="p-3 sm:p-4 pt-4 sm:pt-5 space-y-3 sm:space-y-4">
          <div className="flex flex-col gap-3">
            <div className={`grid ${format === 'knockout' ? 'grid-cols-2' : 'grid-cols-3'} gap-2`}>
              <button 
                onClick={() => { setScore1(1); setScore2(0); }}
                className={`flex flex-col items-center justify-center text-[10px] sm:text-xs font-black py-2 px-1 rounded-lg border-2 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] active:translate-y-[2px] active:shadow-none transition-all ${score1 === 1 && score2 === 0 ? 'bg-green-500 text-white' : 'bg-white text-blue-900 hover:bg-green-50'}`}
              >
                <span className="truncate w-full text-center mb-1">{getPlayerName(match.player1Id)}</span>
                <span className="text-[10px] opacity-80 uppercase">{lang === 'th' ? 'ชนะ' : 'Win'}</span>
              </button>
              {format !== 'knockout' && (
                <button 
                  onClick={() => { setScore1(0); setScore2(0); }}
                  className={`flex flex-col items-center justify-center text-[10px] sm:text-xs font-black py-2 px-1 rounded-lg border-2 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] active:translate-y-[2px] active:shadow-none transition-all ${score1 === 0 && score2 === 0 && score1 !== '' ? 'bg-yellow-400 text-blue-900' : 'bg-white text-blue-900 hover:bg-yellow-50'}`}
                >
                  <span className="truncate w-full text-center mb-1 uppercase">{lang === 'th' ? 'เสมอ' : 'Draw'}</span>
                  <span className="text-[10px] opacity-80">-</span>
                </button>
              )}
              <button 
                onClick={() => { setScore1(0); setScore2(1); }}
                className={`flex flex-col items-center justify-center text-[10px] sm:text-xs font-black py-2 px-1 rounded-lg border-2 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] active:translate-y-[2px] active:shadow-none transition-all ${score1 === 0 && score2 === 1 ? 'bg-green-500 text-white' : 'bg-white text-blue-900 hover:bg-green-50'}`}
              >
                <span className="truncate w-full text-center mb-1">{getPlayerName(match.player2Id)}</span>
                <span className="text-[10px] opacity-80 uppercase">{lang === 'th' ? 'ชนะ' : 'Win'}</span>
              </button>
            </div>
          </div>
          <div className="flex gap-2 mt-4 pt-4 border-t-2 border-blue-100">
            <button onClick={handleSave} className="flex-1 dash-button bg-blue-600 hover:bg-blue-500 text-white py-2 flex justify-center items-center">
              <Check className="w-5 h-5" strokeWidth={3} />
            </button>
            <button onClick={() => setIsEditing(false)} className="flex-1 dash-button bg-red-500 hover:bg-red-400 text-white py-2 flex justify-center items-center">
              <X className="w-5 h-5" strokeWidth={3} />
            </button>
          </div>
        </div>
      ) : (
        <div 
          className={`p-3 sm:p-4 pt-4 sm:pt-5 cursor-pointer group ${!isPlayable ? 'cursor-not-allowed' : ''}`}
          onClick={() => {
            if (isPlayable) {
              setScore1(match.score1);
              setScore2(match.score2);
              setIsEditing(true);
            }
          }}
        >
          <div className={`flex justify-between items-center py-1.5 ${match.winnerId === match.player1Id ? 'text-green-600' : 'text-blue-900'}`}>
            <span className={`text-xs sm:text-sm font-bold truncate pr-2 ${match.winnerId === match.player1Id ? 'text-green-600' : ''}`}>{getPlayerName(match.player1Id)}</span>
            <span className={`text-sm sm:text-base font-black min-w-[2rem] sm:min-w-[2.5rem] px-1.5 py-0.5 text-center rounded-lg border-2 ${match.score1 !== '' ? (match.score1 > match.score2 ? 'bg-green-500 border-blue-900 text-white shadow-[2px_2px_0px_0px_rgba(30,58,138,1)]' : match.score1 === match.score2 ? 'bg-yellow-400 border-blue-900 text-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)]' : 'bg-red-500 border-blue-900 text-white shadow-[2px_2px_0px_0px_rgba(30,58,138,1)]') : 'border-transparent text-blue-300'}`}>
              {match.score1 !== '' ? (match.score1 > match.score2 ? 'W' : match.score1 === match.score2 ? 'D' : 'L') : '-'}
            </span>
          </div>
          <div className="flex items-center justify-center my-2 relative">
            <div className="absolute inset-x-0 h-[2px] bg-blue-100"></div>
            <span className="relative bg-white px-2 text-[10px] font-black text-blue-300 uppercase tracking-widest">{t('vs', lang)}</span>
          </div>
          <div className={`flex justify-between items-center py-1.5 ${match.winnerId === match.player2Id ? 'text-green-600' : 'text-blue-900'}`}>
            <span className={`text-xs sm:text-sm font-bold truncate pr-2 ${match.winnerId === match.player2Id ? 'text-green-600' : ''}`}>{getPlayerName(match.player2Id)}</span>
            <span className={`text-sm sm:text-base font-black min-w-[2rem] sm:min-w-[2.5rem] px-1.5 py-0.5 text-center rounded-lg border-2 ${match.score2 !== '' ? (match.score2 > match.score1 ? 'bg-green-500 border-blue-900 text-white shadow-[2px_2px_0px_0px_rgba(30,58,138,1)]' : match.score2 === match.score1 ? 'bg-yellow-400 border-blue-900 text-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)]' : 'bg-red-500 border-blue-900 text-white shadow-[2px_2px_0px_0px_rgba(30,58,138,1)]') : 'border-transparent text-blue-300'}`}>
              {match.score2 !== '' ? (match.score2 > match.score1 ? 'W' : match.score2 === match.score1 ? 'D' : 'L') : '-'}
            </span>
          </div>
          
          {isPlayable && !isCompleted && (
            <div className="absolute inset-0 bg-white/80 backdrop-blur-[2px] rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              <span className="bg-blue-600 text-white font-black px-4 py-2 rounded-xl text-sm border-2 border-blue-900 shadow-[2px_2px_0px_0px_rgba(30,58,138,1)] flex items-center gap-2 uppercase tracking-wide">
                <Edit2 className="w-4 h-4" strokeWidth={3} /> {t('edit', lang)}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
