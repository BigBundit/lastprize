import React, { useState } from 'react';
import { Participant, Match, TournamentFormat, TournamentConfig } from '../types';
import { Trophy, Medal, Award, History, Download, FileText } from 'lucide-react';
import { toPng } from 'html-to-image';
import { Language, t } from '../i18n';

interface Props {
  players: Participant[];
  matches: Match[];
  format: TournamentFormat;
  lang: Language;
  config: TournamentConfig;
}

export default function Report({ players, matches, format, lang, config }: Props) {
  const getPlayerName = (id: string | null) => {
    if (!id) return 'Unknown';
    return players.find(p => p.id === id)?.name || 'Unknown';
  };

  const calculateStandings = () => {
    const standings = players.map(p => ({
      ...p,
      played: 0, won: 0, drawn: 0, lost: 0, winRate: 0, points: 0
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
          p1.played++; p2.played++;

          if (m.score1 > m.score2) { p1.won++; p1.points += 3; p2.lost++; }
          else if (m.score1 < m.score2) { p2.won++; p2.points += 3; p1.lost++; }
          else { p1.drawn++; p2.drawn++; p1.points += 1; p2.points += 1; }
        }
      }
    });

    standings.forEach(s => {
      s.winRate = s.played > 0 ? (s.won / s.played) * 100 : 0;
    });

    return standings.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.winRate !== a.winRate) return b.winRate - a.winRate;
      return b.won - a.won;
    });
  };

  let championId: string | null = null;
  let runnerUpId: string | null = null;
  let thirdPlaceCandidates: string[] = [];

  if (format === 'knockout') {
    const finalMatch = matches.find(m => m.nextMatchId === null);
    championId = finalMatch?.winnerId || null;
    runnerUpId = finalMatch?.winnerId === finalMatch?.player1Id ? finalMatch?.player2Id : finalMatch?.player1Id;

    const totalRounds = Math.max(...matches.map(m => m.round));
    const semiFinalMatches = matches.filter(m => m.round === totalRounds - 1);
    thirdPlaceCandidates = semiFinalMatches.map(m => 
      m.winnerId === m.player1Id ? m.player2Id : m.player1Id
    ).filter(Boolean) as string[];
  } else {
    const standings = calculateStandings();
    if (standings.length > 0) championId = standings[0].id;
    if (standings.length > 1) runnerUpId = standings[1].id;
    if (standings.length > 2) thirdPlaceCandidates = [standings[2].id];
  }

  const playedMatches = matches.filter(m => !m.isBye && m.score1 !== '' && m.score2 !== '');
  const totalRounds = Math.max(...matches.map(m => m.round));
  const uniqueRounds = Array.from(new Set(playedMatches.map(m => m.round))).sort((a, b) => b - a);

  const handleExportResults = async () => {
    const element = document.getElementById('tournament-results');
    if (!element) return;
    
    try {
      const dataUrl = await toPng(element, {
        backgroundColor: '#f8fafc', // slate-50
        pixelRatio: 2,
      });
      
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `tournament-results.png`;
      link.click();
    } catch (err) {
      console.error('Failed to export image', err);
      alert('Failed to export image. Please try again.');
    }
  };

  const handleExportHistory = async () => {
    const element = document.getElementById('tournament-history');
    if (!element) return;
    
    try {
      const dataUrl = await toPng(element, {
        backgroundColor: '#f8fafc', // slate-50
        pixelRatio: 2,
      });
      
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `tournament-history.png`;
      link.click();
    } catch (err) {
      console.error('Failed to export image', err);
      alert('Failed to export image. Please try again.');
    }
  };

  const downloadCsv = (content: string, filename: string) => {
    const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportResultsCsv = () => {
    const standings = calculateStandings();
    const headers = ['Rank', 'Player', 'Played', 'Won', 'Drawn', 'Lost', 'Win Rate (%)', 'Points'];
    const rows = standings.map((s, idx) => [
      idx + 1,
      `"${s.name}"`,
      s.played,
      s.won,
      s.drawn,
      s.lost,
      s.winRate.toFixed(1),
      s.points
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    downloadCsv(csvContent, 'tournament-standings.csv');
  };

  const handleExportHistoryCsv = () => {
    const headers = ['Round', 'Player 1', 'Score 1', 'Score 2', 'Player 2'];
    const rows = playedMatches.sort((a, b) => b.round - a.round).map(m => [
      m.round,
      `"${getPlayerName(m.player1Id)}"`,
      m.score1,
      m.score2,
      `"${getPlayerName(m.player2Id)}"`
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    downloadCsv(csvContent, 'tournament-history.csv');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-12">
      {/* Results Section */}
      <div className="relative">
        <div className="flex flex-col sm:flex-row justify-end gap-2 mb-4">
          <button 
            onClick={handleExportResultsCsv}
            className="dash-button bg-emerald-600 hover:bg-emerald-500 text-white font-black uppercase tracking-wide border-2 border-emerald-900 shadow-[4px_4px_0px_0px_rgba(6,78,59,1)] flex items-center justify-center gap-2 px-6 py-3 w-full sm:w-auto"
          >
            <FileText className="w-5 h-5" strokeWidth={3} />
            {t('exportCsv', lang)}
          </button>
          <button 
            onClick={handleExportResults}
            className="dash-button bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-wide border-2 border-blue-900 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] flex items-center justify-center gap-2 px-6 py-3 w-full sm:w-auto"
          >
            <Download className="w-5 h-5" strokeWidth={3} />
            {t('exportResults', lang)}
          </button>
        </div>
        
        <div id="tournament-results" className="space-y-6 sm:space-y-12 p-3 sm:p-8 bg-white rounded-3xl border-4 border-blue-900 shadow-[8px_8px_0px_0px_rgba(30,58,138,1)] w-full overflow-hidden">
          <div className="dash-card p-6 sm:p-12 text-center bg-gradient-to-br from-red-500 to-red-600 relative overflow-hidden border-b-4 border-blue-900 rounded-none -mx-3 -mt-3 sm:-mx-8 sm:-mt-8">
          <div className="absolute top-0 left-0 w-full h-full opacity-10" style={{ backgroundImage: 'radial-gradient(#fff 2px, transparent 2px)', backgroundSize: '24px 24px' }}></div>
          
          <div className="relative z-10">
            <div className="inline-flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 bg-white rounded-full border-4 border-blue-900 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] mb-6 transform -rotate-3">
              <Trophy className="w-10 h-10 sm:w-12 sm:h-12 text-yellow-400" strokeWidth={3} />
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white uppercase tracking-wide mb-2 drop-shadow-[2px_2px_0px_rgba(30,58,138,1)]">{config.name} {t('winners', lang)}!</h2>
            <p className="text-white font-bold mb-8 sm:mb-12 text-lg drop-shadow-[1px_1px_0px_rgba(30,58,138,1)]">{t('tournamentCompleted', lang)}</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
              {/* Runner Up */}
              <div className="order-2 md:order-1 flex flex-col items-center p-4 sm:p-6 bg-white/95 backdrop-blur-sm rounded-2xl border-4 border-blue-900 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] transform md:rotate-2">
                <Medal className="w-8 h-8 sm:w-10 sm:h-10 text-neutral-400 mb-3" strokeWidth={3} />
                <div className="text-xs sm:text-sm font-black text-blue-900 uppercase tracking-widest mb-2">{t('runnerUp', lang)}</div>
                <div className="text-lg sm:text-xl font-bold text-blue-900">{getPlayerName(runnerUpId)}</div>
              </div>

              {/* Champion */}
              <div className="order-1 md:order-2 flex flex-col items-center p-6 sm:p-8 bg-white rounded-2xl border-4 border-yellow-400 shadow-[8px_8px_0px_0px_rgba(250,204,21,1)] transform md:-translate-y-4 md:scale-105 z-10">
                <Trophy className="w-12 h-12 sm:w-14 sm:h-14 text-yellow-400 mb-3" strokeWidth={3} />
                <div className="text-xs sm:text-sm font-black text-yellow-500 uppercase tracking-widest mb-2">{t('champion', lang)}</div>
                <div className="text-2xl sm:text-3xl font-black text-blue-900">{getPlayerName(championId)}</div>
              </div>

              {/* Third Place */}
              <div className="order-3 flex flex-col items-center p-4 sm:p-6 bg-white/95 backdrop-blur-sm rounded-2xl border-4 border-blue-900 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] transform md:-rotate-2">
                <Award className="w-8 h-8 sm:w-10 sm:h-10 text-amber-600 mb-3" strokeWidth={3} />
                <div className="text-xs sm:text-sm font-black text-amber-600 uppercase tracking-widest mb-2">{t('thirdPlace', lang)}</div>
                <div className="text-lg sm:text-xl font-bold text-blue-900">{thirdPlaceCandidates.length > 0 ? thirdPlaceCandidates.map(id => getPlayerName(id)).join(' & ') : 'N/A'}</div>
              </div>
            </div>
          </div>
        </div>

      {format !== 'knockout' && (
        <div className="dash-card p-4 sm:p-8 bg-white border-none shadow-none">
          <div className="flex items-center gap-3 mb-6 sm:mb-8 border-b-4 border-blue-900 pb-4">
            <Trophy className="w-6 h-6 sm:w-8 sm:h-8 text-blue-900" strokeWidth={3} />
            <h3 className="font-black text-xl sm:text-2xl text-blue-900 uppercase tracking-wide">{t('standings', lang)}</h3>
          </div>
          <div className="border-3 border-[#1e3a8a] rounded-2xl overflow-x-auto shadow-[4px_4px_0px_#1e3a8a]">
            <table className="w-full text-left text-xs sm:text-sm font-bold min-w-[600px]">
              <thead className="bg-[#3b4cca] text-white border-b-3 border-[#1e3a8a] uppercase tracking-wider">
                <tr>
                  <th className="py-3 sm:py-4 pl-4 sm:pl-6 font-black">#</th>
                  <th className="py-3 sm:py-4 font-black">{t('player', lang)}</th>
                  <th className="py-3 sm:py-4 text-center font-black">{t('played', lang)}</th>
                  <th className="py-3 sm:py-4 text-center text-[#ffde00] font-black">{t('won', lang)}</th>
                  <th className="py-3 sm:py-4 text-center text-blue-200 font-black">D</th>
                  <th className="py-3 sm:py-4 text-center text-[#ffde00] font-black">{t('lost', lang)}</th>
                  <th className="py-3 sm:py-4 text-center font-black">{t('winRate', lang)}</th>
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
        </div>
      </div>

      {/* History Section */}
      <div className="relative">
        <div className="flex flex-col sm:flex-row justify-end gap-2 mb-4">
          <button 
            onClick={handleExportHistoryCsv}
            className="dash-button bg-emerald-600 hover:bg-emerald-500 text-white font-black uppercase tracking-wide border-2 border-emerald-900 shadow-[4px_4px_0px_0px_rgba(6,78,59,1)] flex items-center justify-center gap-2 px-6 py-3 w-full sm:w-auto"
          >
            <FileText className="w-5 h-5" strokeWidth={3} />
            {t('exportCsv', lang)}
          </button>
          <button 
            onClick={handleExportHistory}
            className="dash-button bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-wide border-2 border-blue-900 shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] flex items-center justify-center gap-2 px-6 py-3 w-full sm:w-auto"
          >
            <Download className="w-5 h-5" strokeWidth={3} />
            {t('exportHistory', lang)}
          </button>
        </div>
        
        <div id="tournament-history" className="space-y-6 sm:space-y-12 p-3 sm:p-8 bg-white rounded-3xl border-4 border-blue-900 shadow-[8px_8px_0px_0px_rgba(30,58,138,1)] w-full overflow-hidden">
          <div className="dash-card p-4 sm:p-8 bg-white border-none shadow-none">
            <div className="flex items-center gap-3 mb-6 sm:mb-8 border-b-4 border-blue-900 pb-4">
              <History className="w-6 h-6 sm:w-8 sm:h-8 text-blue-900" strokeWidth={3} />
              <h3 className="font-black text-xl sm:text-2xl text-blue-900 uppercase tracking-wide">Match History</h3>
            </div>

            <div className="space-y-8">
          {playedMatches.length === 0 ? (
            <p className="text-blue-400 font-bold text-center py-12 bg-blue-50 rounded-2xl border-4 border-dashed border-blue-200 uppercase tracking-wide">No matches played yet!</p>
          ) : (
            uniqueRounds.map((round) => {
              const roundMatches = playedMatches.filter(m => m.round === round);
              if (roundMatches.length === 0) return null;
              
              return (
                <div key={round} className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="h-1 flex-1 bg-blue-100 rounded-full"></div>
                    <span className="font-black text-blue-900 uppercase tracking-widest px-4 py-1 bg-blue-50 border-2 border-blue-200 rounded-full text-sm">
                      {t('round', lang)} {round}
                    </span>
                    <div className="h-1 flex-1 bg-blue-100 rounded-full"></div>
                  </div>
                  
                  <div className="space-y-4">
                    {roundMatches.map(match => {
                      const isP1Winner = match.score1 > match.score2;
                      const isP2Winner = match.score2 > match.score1;

                      return (
                        <div key={match.id} className="flex flex-col sm:flex-row items-center justify-between p-4 sm:p-5 bg-white border-2 border-blue-900 rounded-2xl shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(30,58,138,1)] transition-all gap-4 sm:gap-0">
                          <div className="w-full sm:flex-1 text-center sm:text-right">
                            <span className={`font-bold text-base sm:text-lg ${isP1Winner ? 'text-green-600' : 'text-blue-900'}`}>
                              {getPlayerName(match.player1Id)}
                            </span>
                          </div>
                          
                          <div className="px-4 sm:px-8 flex items-center justify-center gap-3 sm:gap-4 w-full sm:w-auto">
                            <span className={`text-lg sm:text-xl font-black min-w-[3rem] px-3 py-1.5 text-center rounded-xl border-2 ${isP1Winner ? 'bg-green-50 border-green-600 text-green-600 shadow-[2px_2px_0px_0px_rgba(22,163,74,1)]' : match.score1 === match.score2 ? 'bg-yellow-50 border-yellow-500 text-yellow-600 shadow-[2px_2px_0px_0px_rgba(234,179,8,1)]' : 'bg-red-50 border-red-600 text-red-600 shadow-[2px_2px_0px_0px_rgba(220,38,38,1)]'}`}>
                              {isP1Winner ? 'W' : match.score1 === match.score2 ? 'D' : 'L'}
                            </span>
                            <span className="text-yellow-500 font-black text-xs sm:text-sm uppercase tracking-widest drop-shadow-[1px_1px_0px_rgba(30,58,138,1)]">{t('vs', lang)}</span>
                            <span className={`text-lg sm:text-xl font-black min-w-[3rem] px-3 py-1.5 text-center rounded-xl border-2 ${isP2Winner ? 'bg-green-50 border-green-600 text-green-600 shadow-[2px_2px_0px_0px_rgba(22,163,74,1)]' : match.score1 === match.score2 ? 'bg-yellow-50 border-yellow-500 text-yellow-600 shadow-[2px_2px_0px_0px_rgba(234,179,8,1)]' : 'bg-red-50 border-red-600 text-red-600 shadow-[2px_2px_0px_0px_rgba(220,38,38,1)]'}`}>
                              {isP2Winner ? 'W' : match.score1 === match.score2 ? 'D' : 'L'}
                            </span>
                          </div>

                          <div className="w-full sm:flex-1 text-center sm:text-left">
                            <span className={`font-bold text-base sm:text-lg ${isP2Winner ? 'text-green-600' : 'text-blue-900'}`}>
                              {getPlayerName(match.player2Id)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
      </div>
    </div>
    </div>
  );
}
