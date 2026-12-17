import { Component, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import html2canvas from 'html2canvas';

export interface Team {
  id: string;
  name: string;
  player1: string;
  player2: string;
}

export interface Match {
  id: string;
  roundNumber: number;
  teamAId: string | null; // null se for BYE
  teamBId: string | null;
  // Entradas V/D ou 1/0 para cada confronto individual
  p1TeamAInput: string;
  p1TeamBInput: string;
  p2TeamAInput: string;
  p2TeamBInput: string;
  // Pontos calculados
  scoreA: number;
  scoreB: number;
  confirmed: boolean;
}

export interface Round {
  number: number;
  priorityPlayer: 1 | 2;
  matches: Match[];
}

export interface TeamStanding {
  team: Team;
  points: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  priorityWins: number;
  oppWinRate: number; // % de vitória das equipes derrotadas
  roundScores: { round: number; score: number; isBye: boolean; pending: boolean }[];
}

export interface PlayerStanding {
  name: string;
  teamName: string;
  role: 1 | 2;
  points: number;
  wins: number;
  losses: number;
  winRate: number;
  priorityWins: number;
}

type TournamentPhase = 'setup' | 'confirm' | 'active';
type ActiveTab = 'matches' | 'standings_teams' | 'standings_p1' | 'standings_p2';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  private readonly STORAGE_KEY = 'one_piece_tcg_doubles_v2';

  phase = signal<TournamentPhase>('setup');
  activeTab = signal<ActiveTab>('matches');

  teams = signal<Team[]>([]);
  rounds = signal<Round[]>([]);
  isSharingImage = signal(false);


  // Campos do formulário de cadastro
  newTeamName = signal('');
  newPlayer1 = signal('');
  newPlayer2 = signal('');
  errorMessage = signal('');
  copySuccess = signal(false);

  // Rodadas ordenadas: pendentes primeiro, finalizadas lá embaixo
  sortedRounds = computed(() => {
    const all = this.rounds();
    const pending = all.filter(r => !this.isRoundCompleted(r));
    const completed = all.filter(r => this.isRoundCompleted(r));
    return [...pending, ...completed];
  });

  // Número da rodada em destaque (primeira que ainda não terminou)
  currentRoundNumber = computed(() => {
    const pending = this.rounds().find(r => !this.isRoundCompleted(r));
    return pending ? pending.number : null;
  });

  // Classificação Geral das Duplas
  teamStandings = computed<TeamStanding[]>(() => {
    const teamList = this.teams();
    const roundList = this.rounds();

    const stats = new Map<string, {
      points: number;
      wins: number;
      draws: number;
      losses: number;
      priorityWins: number;
      defeatedOpponents: string[];
      roundScores: { round: number; score: number; isBye: boolean; pending: boolean }[];
    }>();

    teamList.forEach(t => {
      stats.set(t.id, {
        points: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        priorityWins: 0,
        defeatedOpponents: [],
        roundScores: []
      });
    });

    roundList.forEach(round => {
      const pSlot = round.priorityPlayer;
      round.matches.forEach(m => {
        if (!m.confirmed) {
          if (m.teamAId) stats.get(m.teamAId)?.roundScores.push({ round: round.number, score: 0, isBye: false, pending: true });
          if (m.teamBId) stats.get(m.teamBId)?.roundScores.push({ round: round.number, score: 0, isBye: false, pending: true });
          return;
        }

        // BYE
        if (m.teamAId && !m.teamBId) {
          const st = stats.get(m.teamAId)!;
          st.points += 5;
          st.wins += 1;
          st.priorityWins += 1;
          st.roundScores.push({ round: round.number, score: 5, isBye: true, pending: false });
          return;
        }

        if (!m.teamAId || !m.teamBId) return;

        const stA = stats.get(m.teamAId)!;
        const stB = stats.get(m.teamBId)!;

        stA.points += m.scoreA;
        stB.points += m.scoreB;

        stA.roundScores.push({ round: round.number, score: m.scoreA, isBye: false, pending: false });
        stB.roundScores.push({ round: round.number, score: m.scoreB, isBye: false, pending: false });

        if (m.scoreA > m.scoreB) {
          stA.wins += 1;
          stB.losses += 1;
          stA.defeatedOpponents.push(m.teamBId);
        } else if (m.scoreB > m.scoreA) {
          stB.wins += 1;
          stA.losses += 1;
          stB.defeatedOpponents.push(m.teamAId);
        } else {
          stA.draws += 1;
          stB.draws += 1;
        }

        // Vitórias no jogo da prioridade
        if (pSlot === 1) {
          if (this.isWin(m.p1TeamAInput)) stA.priorityWins += 1;
          if (this.isWin(m.p1TeamBInput)) stB.priorityWins += 1;
        } else {
          if (this.isWin(m.p2TeamAInput)) stA.priorityWins += 1;
          if (this.isWin(m.p2TeamBInput)) stB.priorityWins += 1;
        }
      });
    });

    // Primeiro passe para calcular Win Rate base
    const winRateMap = new Map<string, number>();
    teamList.forEach(t => {
      const s = stats.get(t.id)!;
      const totalGames = s.wins + s.draws + s.losses;
      winRateMap.set(t.id, totalGames > 0 ? (s.wins / totalGames) * 100 : 0);
    });

    // Monta classificação final com desempate
    const result: TeamStanding[] = teamList.map(t => {
      const s = stats.get(t.id)!;
      const totalGames = s.wins + s.draws + s.losses;
      const winRate = totalGames > 0 ? (s.wins / totalGames) * 100 : 0;

      let oppWinRate = 0;
      if (s.defeatedOpponents.length > 0) {
        const sumOpp = s.defeatedOpponents.reduce((acc, oppId) => acc + (winRateMap.get(oppId) ?? 0), 0);
        oppWinRate = sumOpp / s.defeatedOpponents.length;
      }

      return {
        team: t,
        points: s.points,
        wins: s.wins,
        draws: s.draws,
        losses: s.losses,
        winRate,
        priorityWins: s.priorityWins,
        oppWinRate,
        roundScores: s.roundScores.sort((a, b) => a.round - b.round)
      };
    });

    return result.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.priorityWins !== a.priorityWins) return b.priorityWins - a.priorityWins;
      return b.oppWinRate - a.oppWinRate;
    });
  });

  // Classificação Individual - Jogadores 1
  player1Standings = computed<PlayerStanding[]>(() => this.computePlayerStandings(1));

  // Classificação Individual - Jogadores 2
  player2Standings = computed<PlayerStanding[]>(() => this.computePlayerStandings(2));

  constructor() {
    this.loadState();
    effect(() => {
      const state = {
        phase: this.phase(),
        activeTab: this.activeTab(),
        teams: this.teams(),
        rounds: this.rounds()
      };
      try {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(state));
      } catch {}
    });
  }

  private computePlayerStandings(role: 1 | 2): PlayerStanding[] {
    const teamList = this.teams();
    const roundList = this.rounds();

    const map = new Map<string, PlayerStanding>();
    teamList.forEach(t => {
      map.set(t.id, {
        name: role === 1 ? t.player1 : t.player2,
        teamName: t.name,
        role,
        points: 0,
        wins: 0,
        losses: 0,
        winRate: 0,
        priorityWins: 0
      });
    });

    roundList.forEach(round => {
      const isPriority = round.priorityPlayer === role;
      const winPts = isPriority ? 3 : 2;

      round.matches.forEach(m => {
        if (!m.confirmed) return;
        if (m.teamAId && !m.teamBId) return; // BYE conta apenas para a dupla
        if (!m.teamAId || !m.teamBId) return;

        const stA = map.get(m.teamAId)!;
        const stB = map.get(m.teamBId)!;
        const inputA = role === 1 ? m.p1TeamAInput : m.p2TeamAInput;
        const inputB = role === 1 ? m.p1TeamBInput : m.p2TeamBInput;

        if (this.isWin(inputA)) {
          stA.wins += 1;
          stA.points += winPts;
          if (isPriority) stA.priorityWins += 1;
        } else if (this.isLoss(inputA)) {
          stA.losses += 1;
        }

        if (this.isWin(inputB)) {
          stB.wins += 1;
          stB.points += winPts;
          if (isPriority) stB.priorityWins += 1;
        } else if (this.isLoss(inputB)) {
          stB.losses += 1;
        }
      });
    });

    const list = Array.from(map.values()).map(p => {
      const total = p.wins + p.losses;
      return { ...p, winRate: total > 0 ? (p.wins / total) * 100 : 0 };
    });

    return list.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.priorityWins !== a.priorityWins) return b.priorityWins - a.priorityWins;
      return b.winRate - a.winRate;
    });
  }

  addTeam() {
    const name = this.newTeamName().trim();
    const p1 = this.newPlayer1().trim();
    const p2 = this.newPlayer2().trim();

    if (!name || !p1 || !p2) {
      this.errorMessage.set('Preencha o nome da dupla, do Jogador 1 e do Jogador 2.');
      return;
    }

    const exists = this.teams().some(t => t.name.toLowerCase() === name.toLowerCase());
    if (exists) {
      this.errorMessage.set('Já existe uma dupla com esse nome.');
      return;
    }

    this.teams.update(list => [
      ...list,
      { id: crypto.randomUUID(), name, player1: p1, player2: p2 }
    ]);

    this.newTeamName.set('');
    this.newPlayer1.set('');
    this.newPlayer2.set('');
    this.errorMessage.set('');
  }

  removeTeam(id: string) {
    this.teams.update(list => list.filter(t => t.id !== id));
  }

  goToConfirm() {
    if (this.teams().length < 2) {
      this.errorMessage.set('Cadastre pelo menos 2 duplas para iniciar o torneio.');
      return;
    }
    this.errorMessage.set('');
    this.phase.set('confirm');
  }

  backToSetup() {
    this.phase.set('setup');
  }

  startTournament() {
    const shuffled = [...this.teams()].sort(() => Math.random() - 0.5);
    const hasBye = shuffled.length % 2 !== 0;
    const ids: (string | null)[] = shuffled.map(t => t.id);
    if (hasBye) ids.push(null);

    const n = ids.length;
    const totalRounds = n - 1;
    const generatedRounds: Round[] = [];

    for (let r = 0; r < totalRounds; r++) {
      const priorityPlayer: 1 | 2 = r % 2 === 0 ? 1 : 2;
      const matches: Match[] = [];

      for (let i = 0; i < n / 2; i++) {
        const home = ids[i];
        const away = ids[n - 1 - i];

        if (home === null && away === null) continue;

        const isByeMatch = home === null || away === null;
        const realTeam = home ?? away;

        matches.push({
          id: crypto.randomUUID(),
          roundNumber: r + 1,
          teamAId: isByeMatch ? realTeam : home,
          teamBId: isByeMatch ? null : away,
          p1TeamAInput: '',
          p1TeamBInput: '',
          p2TeamAInput: '',
          p2TeamBInput: '',
          scoreA: isByeMatch ? 5 : 0,
          scoreB: 0,
          confirmed: isByeMatch
        });
      }

      generatedRounds.push({ number: r + 1, priorityPlayer, matches });

      // Método do Círculo (Round-Robin)
      const fixed = ids[0];
      const rest = ids.slice(1);
      rest.unshift(rest.pop()!);
      ids.splice(0, ids.length, fixed, ...rest);
    }

    this.rounds.set(generatedRounds);
    this.phase.set('active');
    this.activeTab.set('matches');
  }

  // Converte V/D ou 1/0 para pontos conforme prioridade da rodada
  calcPlayerPoints(raw: string, isPriority: boolean): number {
    if (this.isWin(raw)) return isPriority ? 3 : 2;
    return 0;
  }

  isWin(val: string): boolean {
    const v = (val || '').trim().toUpperCase();
    return v === 'V' || v === '1';
  }

  isLoss(val: string): boolean {
    const v = (val || '').trim().toUpperCase();
    return v === 'D' || v === '0';
  }

  isValidInput(val: string): boolean {
    return this.isWin(val) || this.isLoss(val);
  }

  // Ao digitar no Jogador A, opcionalmente preenche o oposto no Jogador B para agilizar
  onResultChange(roundNumber: number, matchId: string, field: 'p1A' | 'p1B' | 'p2A' | 'p2B', value: string) {
    const clean = value.trim().toUpperCase().slice(0, 1);
    const opposite = this.isWin(clean) ? 'D' : this.isLoss(clean) ? 'V' : '';

    this.rounds.update(rounds =>
      rounds.map(r => {
        if (r.number !== roundNumber) return r;
        return {
          ...r,
          matches: r.matches.map(m => {
            if (m.id !== matchId) return m;
            const updated = { ...m };
            if (field === 'p1A') { updated.p1TeamAInput = clean; if (opposite) updated.p1TeamBInput = opposite; }
            if (field === 'p1B') { updated.p1TeamBInput = clean; if (opposite) updated.p1TeamAInput = opposite; }
            if (field === 'p2A') { updated.p2TeamAInput = clean; if (opposite) updated.p2TeamBInput = opposite; }
            if (field === 'p2B') { updated.p2TeamBInput = clean; if (opposite) updated.p2TeamAInput = opposite; }
            return updated;
          })
        };
      })
    );
  }

  confirmMatch(round: Round, match: Match) {
    if (
      !this.isValidInput(match.p1TeamAInput) ||
      !this.isValidInput(match.p1TeamBInput) ||
      !this.isValidInput(match.p2TeamAInput) ||
      !this.isValidInput(match.p2TeamBInput)
    ) {
      alert('Preencha todos os resultados com V/D ou 1/0 antes de confirmar.');
      return;
    }

    const p1Priority = round.priorityPlayer === 1;
    const p2Priority = round.priorityPlayer === 2;

    const scoreA =
      this.calcPlayerPoints(match.p1TeamAInput, p1Priority) +
      this.calcPlayerPoints(match.p2TeamAInput, p2Priority);

    const scoreB =
      this.calcPlayerPoints(match.p1TeamBInput, p1Priority) +
      this.calcPlayerPoints(match.p2TeamBInput, p2Priority);

    this.rounds.update(rounds =>
      rounds.map(r => {
        if (r.number !== round.number) return r;
        return {
          ...r,
          matches: r.matches.map(m =>
            m.id === match.id ? { ...m, scoreA, scoreB, confirmed: true } : m
          )
        };
      })
    );
  }

  editMatch(roundNumber: number, matchId: string) {
    this.rounds.update(rounds =>
      rounds.map(r => {
        if (r.number !== roundNumber) return r;
        return {
          ...r,
          matches: r.matches.map(m =>
            m.id === matchId ? { ...m, confirmed: false } : m
          )
        };
      })
    );
  }

  isRoundCompleted(round: Round): boolean {
    return round.matches.length > 0 && round.matches.every(m => m.confirmed);
  }

  getTeam(id: string | null): Team | undefined {
    if (!id) return undefined;
    return this.teams().find(t => t.id === id);
  }

  resetTournament() {
    if (!confirm('Tem certeza que deseja zerar todo o torneio e cadastrar novas duplas?')) return;
    localStorage.removeItem(this.STORAGE_KEY);
    this.teams.set([]);
    this.rounds.set([]);
    this.phase.set('setup');
    this.activeTab.set('matches');
  }

  copyStandingsForWhatsApp() {
    const lines = [
      '🏴‍☠️ *CLASSIFICAÇÃO - TORNEIO DE DUPLAS ONE PIECE TCG*',
      ''
    ];
    this.teamStandings().forEach((s, i) => {
      lines.push(`${i + 1}º *${s.team.name}* (${s.team.player1} & ${s.team.player2}) — *${s.points} pts* (${s.wins}V/${s.draws}E/${s.losses}D | Prio: ${s.priorityWins})`);
    });
    navigator.clipboard.writeText(lines.join('\n')).then(() => {
      this.copySuccess.set(true);
      setTimeout(() => this.copySuccess.set(false), 2500);
    });
  }

  private loadState() {
    try {
      const saved = localStorage.getItem(this.STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (parsed.teams) this.teams.set(parsed.teams);
      if (parsed.rounds) this.rounds.set(parsed.rounds);
      if (parsed.phase) this.phase.set(parsed.phase);
      if (parsed.activeTab) this.activeTab.set(parsed.activeTab);
    } catch {}
  }

  async shareStandingsImage() {
    const el = document.getElementById('standings-capture');
    if (!el || this.isSharingImage()) return;

    this.isSharingImage.set(true);
    try {
      // Gera o print em alta resolução da tabela de classificação
      const canvas = await html2canvas(el, {
        scale: 2,
        backgroundColor: '#fffbeb',
        useCORS: true
      });

      const blob = await new Promise<Blob | null>(resolve =>
        canvas.toBlob(resolve, 'image/png')
      );
      if (!blob) return;

      const file = new File([blob], 'classificacao-one-piece-tcg.png', {
        type: 'image/png'
      });

      // 1. No celular (Android/iOS): abre o compartilhamento nativo para escolher o WhatsApp
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Classificação - Torneio de Duplas One Piece TCG'
        });
        return;
      }

      // 2. No computador: copia a imagem para a área de transferência e abre o WhatsApp Web
      if (navigator.clipboard && 'ClipboardItem' in window) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob })
        ]);
        this.copySuccess.set(true);
        setTimeout(() => this.copySuccess.set(false), 3000);
        window.open('https://web.whatsapp.com/', '_blank');
        return;
      }

      // 3. Fallback: baixa a imagem se o navegador bloquear o clipboard
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = 'classificacao-one-piece-tcg.png';
      link.click();
    } catch (err) {
      console.error('Erro ao gerar imagem da classificação:', err);
    } finally {
      this.isSharingImage.set(false);
    }
  }
}