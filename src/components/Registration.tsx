import React, { useState } from 'react';
import { Participant, Match, TournamentFormat, TournamentConfig } from '../types';
import { Trash2, Play, Trophy, RefreshCw, UserPlus, Settings } from 'lucide-react';
import { Language, t } from '../i18n';

interface Props {
  players: Participant[];
  setPlayers: (players: Participant[]) => void;
  onStart: (matches: Match[], format: TournamentFormat, rounds: number, config: TournamentConfig) => void;
  lang: Language;
  config: TournamentConfig;
}

export default function Registration({ players, setPlayers, onStart, lang, config: initialConfig }: Props) {
  const [name, setName] = useState('');
  const [format, setFormat] = useState<TournamentFormat>('round_robin');
  const [rounds, setRounds] = useState<number>(3);
  const [config, setConfig] = useState<TournamentConfig>(initialConfig);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    
    const newNames = name
      .split(/\r?\n|\t|,/) // Split by newline, tab, or comma
      .map(n => n.trim())
      .filter(n => n.length > 0);

    if (newNames.length === 0) return;

    const newPlayers: Participant[] = newNames.map((n, index) => ({
      id: `p_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`,
      name: n
    }));
    
    setPlayers([...players, ...newPlayers]);
    setName('');
  };

  const handleRemove = (id: string) => {
    setPlayers(players.filter(p => p.id !== id));
  };

  const generateKnockout = () => {
    const shuffled = [...players].sort(() => Math.random() - 0.5);
    const bracketSize = Math.pow(2, Math.ceil(Math.log2(shuffled.length)));
    const numByes = bracketSize - shuffled.length;
    
    const newMatches: Match[] = [];
    const totalRounds = Math.log2(bracketSize);
    
    for (let r = 1; r <= totalRounds; r++) {
      const matchesInRound = bracketSize / Math.pow(2, r);
      for (let m = 0; m < matchesInRound; m++) {
        newMatches.push({
          id: `r${r}-m${m}`,
          round: r,
          matchOrder: m,
          player1Id: null,
          player2Id: null,
          score1: '',
          score2: '',
          winnerId: null,
          nextMatchId: r < totalRounds ? `r${r+1}-m${Math.floor(m/2)}` : null,
          nextMatchSlot: r < totalRounds ? (m % 2 === 0 ? 1 : 2) : undefined,
          isBye: false,
        });
      }
    }
    
    // Distribute byes evenly across the bracket
    const round1Matches = newMatches.filter(m => m.round === 1);
    const byeIndices = new Set<number>();
    if (numByes > 0) {
      const step = round1Matches.length / numByes;
      for (let i = 0; i < numByes; i++) {
        byeIndices.add(Math.floor(i * step));
      }
    }

    let playerIndex = 0;
    for (let i = 0; i < round1Matches.length; i++) {
      const match = round1Matches[i];
      match.player1Id = shuffled[playerIndex++].id;
      
      if (byeIndices.has(i)) {
        match.isBye = true;
        match.winnerId = match.player1Id;
      } else {
        match.player2Id = shuffled[playerIndex++].id;
      }
    }
    
    newMatches.forEach(match => {
      if (match.winnerId && match.nextMatchId) {
        const nextMatch = newMatches.find(m => m.id === match.nextMatchId);
        if (nextMatch) {
          if (match.nextMatchSlot === 1) {
            nextMatch.player1Id = match.winnerId;
          } else {
            nextMatch.player2Id = match.winnerId;
          }
        }
      }
    });

    return newMatches;
  };

  const generateSwissRound1 = () => {
    const newMatches: Match[] = [];
    const ps = [...players].sort(() => Math.random() - 0.5); // Randomize initial positions
    
    let matchCounter = 0;
    
    // Handle odd number of players
    if (ps.length % 2 !== 0) {
      const byePlayer = ps.pop()!;
      newMatches.push({
        id: `rr-r1-m${matchCounter++}`,
        round: 1,
        matchOrder: matchCounter,
        player1Id: byePlayer.id,
        player2Id: null,
        score1: '',
        score2: '',
        winnerId: byePlayer.id,
        nextMatchId: null,
        isBye: true
      });
    }

    // Pair remaining players
    for (let i = 0; i < ps.length; i += 2) {
      const p1 = ps[i];
      const p2 = ps[i + 1];
      
      newMatches.push({
        id: `rr-r1-m${matchCounter++}`,
        round: 1,
        matchOrder: matchCounter,
        player1Id: p1.id,
        player2Id: p2.id,
        score1: '',
        score2: '',
        winnerId: null,
        nextMatchId: null,
        isBye: false
      });
    }
    
    return newMatches;
  };

  const handleGenerate = () => {
    if (players.length < 2) {
      alert(t('needMorePlayers', lang));
      return;
    }

    const newMatches = format === 'knockout' ? generateKnockout() : generateSwissRound1();
    onStart(newMatches, format, format === 'knockout' ? 1 : rounds, config);
  };

  return (
    <div className="max-w-2xl mx-auto dash-card w-full overflow-hidden">
      <div className="p-6 sm:p-8 border-b-4 border-[#1e3a8a] bg-[#cc0000] rounded-t-[1.5rem] text-center relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full opacity-20" style={{ backgroundImage: 'radial-gradient(#fff 2px, transparent 2px)', backgroundSize: '16px 16px' }}></div>
        <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight relative z-10" style={{ textShadow: '2px 2px 0 #1e3a8a' }}>{t('whosPlaying', lang)}</h2>
        <p className="text-yellow-200 font-bold mt-1 sm:mt-2 relative z-10 text-sm sm:text-base">{t('addFriends', lang)}</p>
      </div>

      <div className="p-4 sm:p-8 bg-white rounded-b-[2rem]">
        {/* Tournament Settings */}
        <div className="mb-8 sm:mb-10 p-4 sm:p-6 bg-blue-50 border-3 border-[#1e3a8a] rounded-2xl shadow-[4px_4px_0px_#1e3a8a]">
          <div className="flex items-center gap-2 mb-4">
            <Settings className="w-6 h-6 text-[#1e3a8a]" strokeWidth={2.5} />
            <h3 className="font-black text-lg text-[#1e3a8a] uppercase tracking-wide">Tournament Settings</h3>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="block font-black text-sm text-blue-900 mb-1.5 uppercase tracking-wide">{t('tournamentName', lang)}</label>
              <input
                type="text"
                value={config.name}
                onChange={(e) => setConfig({ ...config, name: e.target.value })}
                className="dash-input"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-black text-sm text-blue-900 mb-1.5 uppercase tracking-wide">{t('numberOfCourts', lang)}</label>
                <input
                  type="number"
                  min="1"
                  value={config.numberOfCourts}
                  onChange={(e) => setConfig({ ...config, numberOfCourts: parseInt(e.target.value) || 1 })}
                  className="dash-input"
                />
              </div>
              <div>
                <label className="block font-black text-sm text-blue-900 mb-1.5 uppercase tracking-wide">{t('matchDuration', lang)}</label>
                <input
                  type="number"
                  min="1"
                  value={config.matchDuration}
                  onChange={(e) => setConfig({ ...config, matchDuration: parseInt(e.target.value) || 30 })}
                  className="dash-input"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Format Selection */}
        <div className="mb-10">
          <h3 className="font-black text-xl mb-4 text-center text-[#1e3a8a] uppercase tracking-wide">{t('chooseGameMode', lang)}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              onClick={() => setFormat('round_robin')}
              className={`p-5 rounded-2xl border-3 flex flex-col items-center gap-3 transition-all duration-200 ${
                format === 'round_robin' 
                  ? 'bg-[#3b4cca] text-white border-[#1e3a8a] shadow-[4px_4px_0px_#1e3a8a] translate-y-[-2px]' 
                  : 'bg-white text-[#1e3a8a] border-[#1e3a8a] hover:bg-blue-50 shadow-[2px_2px_0px_#1e3a8a]'
              }`}
            >
              <RefreshCw className="w-8 h-8" strokeWidth={2.5} />
              <div className="text-center">
                <span className="block font-black text-lg uppercase">{t('roundRobin', lang)}</span>
                <span className={`block text-xs font-bold mt-1 ${format === 'round_robin' ? 'text-blue-200' : 'text-blue-600'}`}>{t('pairByPoints', lang)}</span>
              </div>
            </button>
            <button
              onClick={() => setFormat('knockout')}
              className={`p-5 rounded-2xl border-3 flex flex-col items-center gap-3 transition-all duration-200 ${
                format === 'knockout' 
                  ? 'bg-[#cc0000] text-white border-[#1e3a8a] shadow-[4px_4px_0px_#1e3a8a] translate-y-[-2px]' 
                  : 'bg-white text-[#1e3a8a] border-[#1e3a8a] hover:bg-red-50 shadow-[2px_2px_0px_#1e3a8a]'
              }`}
            >
              <Trophy className="w-8 h-8" strokeWidth={2.5} />
              <div className="text-center">
                <span className="block font-black text-lg uppercase">{t('knockout', lang)}</span>
                <span className={`block text-xs font-bold mt-1 ${format === 'knockout' ? 'text-red-200' : 'text-red-600'}`}>{t('singleElimination', lang)}</span>
              </div>
            </button>
          </div>
          
          {format === 'round_robin' && (
            <div className="mt-6 p-4 bg-yellow-50 border-3 border-[#1e3a8a] rounded-2xl flex items-center justify-between shadow-[4px_4px_0px_#1e3a8a]">
              <label className="font-black text-[#1e3a8a] uppercase">{t('numberOfRounds', lang)}</label>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setRounds(Math.max(1, rounds - 1))}
                  className="w-10 h-10 rounded-full bg-white border-3 border-[#1e3a8a] text-[#1e3a8a] font-black text-xl flex items-center justify-center hover:bg-yellow-100 transition-colors shadow-[2px_2px_0px_#1e3a8a] active:translate-y-[2px] active:shadow-none"
                >-</button>
                <span className="font-black text-2xl w-10 text-center text-[#1e3a8a]">{rounds}</span>
                <button 
                  onClick={() => setRounds(rounds + 1)}
                  className="w-10 h-10 rounded-full bg-[#ffde00] border-3 border-[#1e3a8a] text-[#1e3a8a] font-black text-xl flex items-center justify-center hover:bg-[#ffed4a] transition-colors shadow-[2px_2px_0px_#1e3a8a] active:translate-y-[2px] active:shadow-none"
                >+</button>
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-10 items-start">
          <textarea
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleAdd(e);
              }
            }}
            placeholder={t('playerNamePlaceholder', lang)}
            className="flex-1 dash-input min-h-[50px] resize-y py-3"
            rows={2}
          />
          <button 
            type="submit"
            disabled={!name.trim()}
            className="dash-button w-full sm:w-auto h-[50px] px-6"
          >
            <UserPlus className="w-5 h-5" strokeWidth={2.5} />
            {t('add', lang)}
          </button>
        </form>

        <div className="space-y-4 mb-10">
          <div className="flex justify-between items-center mb-4 border-b-3 border-[#1e3a8a] pb-3">
            <h3 className="font-black text-xl text-[#1e3a8a] uppercase tracking-wide">{t('playerList', lang)}</h3>
            <span className="bg-[#cc0000] text-white font-black px-3 py-1 rounded-full text-sm border-2 border-[#1e3a8a] shadow-[2px_2px_0px_#1e3a8a]">{players.length}</span>
          </div>
          
          {players.length === 0 ? (
            <div className="text-center py-12 bg-blue-50 rounded-2xl border-3 border-dashed border-blue-300 font-bold text-blue-400 uppercase tracking-wider">
              {t('noPlayers', lang)}
            </div>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {players.map((player, index) => (
                <li key={player.id} className="flex items-center justify-between p-3.5 bg-white border-3 border-[#1e3a8a] rounded-xl shadow-[2px_2px_0px_#1e3a8a] hover:shadow-[4px_4px_0px_#1e3a8a] hover:-translate-y-1 transition-all group">
                  <span className="font-bold text-[#1e3a8a] flex items-center gap-3 text-lg">
                    <span className="bg-[#ffde00] text-[#1e3a8a] w-8 h-8 rounded-full flex items-center justify-center text-sm font-black border-2 border-[#1e3a8a]">
                      {index + 1}
                    </span>
                    {player.name}
                  </span>
                  <button
                    onClick={() => handleRemove(player.id)}
                    className="text-[#cc0000] hover:text-white transition-colors bg-red-50 hover:bg-[#cc0000] p-2 rounded-full border-2 border-transparent hover:border-[#1e3a8a]"
                    title="Remove"
                  >
                    <Trash2 className="w-5 h-5" strokeWidth={2.5} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-center pt-4">
          <button
            onClick={handleGenerate}
            disabled={players.length < 2}
            className="dash-button bg-[#3b4cca] text-white hover:bg-[#4b5dfa] text-lg px-12 py-4 w-full sm:w-auto"
          >
            <Play className="w-6 h-6" fill="currentColor" strokeWidth={2.5} />
            {t('letsGo', lang)}
          </button>
        </div>
      </div>
    </div>
  );
}
