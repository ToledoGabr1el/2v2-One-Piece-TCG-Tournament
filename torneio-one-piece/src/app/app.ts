import { ChangeDetectionStrategy, Component, computed, effect, signal } from '@angular/core';

type Step = 'register' | 'confirm' | 'tournament';
type ActiveTab = 'matches' | 'standings';

interface Team {
  id: string;
  name: string;
  players?: string;
}

interface Match {
  id: string;
  teamAId: string;
  teamBId: string;
  scoreA: string;
  scoreB: string;
  confirmed: boolean;
  editing: boolean;
  priorityWinnerId: string | null;
}

interface Round {
  number: number;
  priority: 1 | 2;
  byeTeamId: string | null;
  matches: Match[];
}

interface TournamentState {
  step: Step;
  activeTab: ActiveTab;
  teams: Team[];
  rounds: Round[];
}

interface TeamStanding {
  id: string;
  name: string;
  players?: string;
  totalPoints: number;
  wins: number;
  losses: number;
  draws: number;
  matchesPlayed: number;
  byeCount: number;
  priorityWins: number;
  winPct: number;
  lossPct: number;
  oppWinPct: number;
  roundScores: Record<number, string>;
}

interface ToastMessage {
  id: number;
  text: string;
  type: 'success' | 'error' | 'info';
}

const STORAGE_KEY = 'op_tcg_doubles_angular_v1';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex flex-col bg-[#060d1f] text-slate-100 font-sans selection:bg-amber-400 selection:text-[#060d1f]">
      <!-- Fundo decorativo -->
      <div class="fixed inset-0 pointer-events-none opacity-40"
           style="background-image: radial-gradient(circle at 12% 15%, rgba(217,38,56,0.22) 0%, transparent 38%), radial-gradient(circle at 88% 18%, rgba(245,184,46,0.16) 0%, transparent 38%), radial-gradient(circle at 50% 92%, rgba(14,165,233,0.14) 0%, transparent 42%);">
      </div>

      <!-- Cabeçalho -->
      <header class="sticky top-0 z-30 border-b border-[#1e3568]/80 bg-[#060d1f]/90 backdrop-blur-md">
        <div class="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-red-600 to-red-800 border border-amber-400/70 flex items-center justify-center shadow-lg shadow-red-900/40 shrink-0">
              <svg class="w-6 h-6 text-amber-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="7" />
                <circle cx="12" cy="12" r="2" />
                <line x1="12" y1="1" x2="12" y2="5" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="1" y1="12" x2="5" y2="12" />
                <line x1="19" y1="12" x2="23" y2="12" />
              </svg>
            </div>
            <div class="min-w-0">
              <h1 class="text-base sm:text-xl font-black tracking-wide text-amber-300 leading-tight truncate">
                ONE PIECE TCG
              </h1>
              <p class="text-xs sm:text-sm text-slate-300 font-medium truncate">
                Torneio de Duplas • Todos contra Todos
              </p>
            </div>
          </div>

          @if (teams().length > 0 || step() === 'tournament') {
            <button
              type="button"
              (click)="showResetModal.set(true)"
              class="text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl border border-red-500/60 text-red-300 hover:bg-red-600 hover:text-white transition-colors flex items-center gap-1.5 shrink-0"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
              </svg>
              <span class="hidden sm:inline">Novo Torneio / Resetar</span>
              <span class="sm:hidden">Resetar</span>
            </button>
          }
        </div>
      </header>

      <!-- Conteúdo Principal -->
      <main class="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 py-6 sm:py-8">
        <!-- ETAPA 1: CADASTRO -->
        @if (step() === 'register') {
          <section class="max-w-3xl mx-auto">
            <div class="mb-6 text-center">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-red-500/15 text-red-300 border border-red-500/40 mb-3">
                Etapa 1 de 3 • Inscrições
              </span>
              <h2 class="text-2xl sm:text-3xl font-black text-white">Cadastro de Duplas</h2>
              <p class="text-sm text-slate-300 mt-1">
                Cadastre cada dupla participante (o nome dos jogadores é opcional).
              </p>
            </div>

            <!-- Formulário -->
            <div class="bg-[#0b1633]/90 border border-[#1e3568] rounded-2xl p-4 sm:p-6 shadow-xl mb-6">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <div>
                  <label for="teamName" class="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-1.5">
                    Nome da Dupla *
                  </label>
                  <input
                    id="teamName"
                    type="text"
                    [value]="newTeamName()"
                    (input)="onTeamNameInput($event)"
                    (keydown.enter)="addTeam()"
                    placeholder="Ex: Chapéus de Palha"
                    class="w-full bg-[#060d1f] border border-[#1e3568] focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 rounded-xl px-4 py-3 text-white placeholder-slate-500 outline-none transition-all text-sm sm:text-base"
                  />
                </div>
                <div>
                  <label for="teamPlayers" class="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                    Jogadores (opcional)
                  </label>
                  <input
                    id="teamPlayers"
                    type="text"
                    [value]="newTeamPlayers()"
                    (input)="onTeamPlayersInput($event)"
                    (keydown.enter)="addTeam()"
                    placeholder="Ex: João & Maria"
                    class="w-full bg-[#060d1f] border border-[#1e3568] focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 rounded-xl px-4 py-3 text-white placeholder-slate-500 outline-none transition-all text-sm sm:text-base"
                  />
                </div>
              </div>

              <button
                type="button"
                (click)="addTeam()"
                class="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-red-600 to-red-700 hover:brightness-110 text-white font-bold text-sm sm:text-base shadow-lg shadow-red-900/30 transition-all flex items-center justify-center gap-2"
              >
                <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/>
                </svg>
                Adicionar Dupla
              </button>
            </div>

            <!-- Lista de Duplas -->
            <div class="bg-[#0b1633]/80 border border-[#1e3568] rounded-2xl p-4 sm:p-6 shadow-lg">
              <div class="flex items-center justify-between gap-2 mb-4">
                <h3 class="font-bold text-white flex items-center gap-2">
                  Duplas Cadastradas
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-400/20 text-amber-300 border border-amber-400/40">
                    {{ teams().length }}
                  </span>
                </h3>
                @if (teams().length > 0 && isOddTeams()) {
                  <span class="text-xs font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-lg">
                    Ímpar (terá BYE +5 pts)
                  </span>
                }
              </div>

              @if (teams().length === 0) {
                <div class="text-center py-10 px-4 border border-dashed border-[#1e3568] rounded-2xl bg-[#060d1f]/40">
                  <div class="text-3xl mb-2">⚓</div>
                  <p class="text-slate-300 font-medium">Nenhuma dupla cadastrada ainda.</p>
                  <p class="text-xs text-slate-400 mt-1">Preencha o formulário acima para adicionar as duplas.</p>
                </div>
              } @else {
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  @for (team of teams(); track team.id; let i = $index) {
                    <div class="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#102046] border border-[#1e3568] hover:border-amber-400/40 transition-colors">
                      <div class="flex items-center gap-3 min-w-0">
                        <span class="w-7 h-7 rounded-lg bg-[#060d1f] border border-amber-400/40 text-amber-300 text-xs font-black flex items-center justify-center shrink-0">
                          {{ i + 1 }}
                        </span>
                        <div class="min-w-0">
                          <div class="font-bold text-white truncate">{{ team.name }}</div>
                          @if (team.players) {
                            <div class="text-xs text-slate-400 truncate">{{ team.players }}</div>
                          }
                        </div>
                      </div>
                      <button
                        type="button"
                        (click)="removeTeam(team.id)"
                        title="Remover dupla"
                        class="p-2 rounded-lg text-slate-300 hover:text-red-400 hover:bg-[#060d1f] transition-colors shrink-0"
                      >
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                        </svg>
                      </button>
                    </div>
                  }
                </div>
              }

              <div class="mt-6 pt-5 border-t border-[#1e3568] flex flex-col sm:flex-row items-center justify-between gap-3">
                <p class="text-xs text-slate-400">
                  @if (teams().length >= 2) {
                    Pronto! Revise as duplas antes de iniciar o sorteio.
                  } @else {
                    Cadastre pelo menos 2 duplas para continuar.
                  }
                </p>
                <button
                  type="button"
                  (click)="goToConfirm()"
                  [disabled]="teams().length < 2"
                  class="w-full sm:w-auto px-8 py-3.5 rounded-xl font-black text-sm sm:text-base uppercase tracking-wide transition-all flex items-center justify-center gap-2"
                  [class]="teams().length >= 2
                    ? 'bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-[#060d1f] shadow-lg shadow-amber-900/30 cursor-pointer'
                    : 'bg-[#102046] text-slate-500 border border-[#1e3568] cursor-not-allowed'"
                >
                  Duplas Confirmadas
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6"/>
                  </svg>
                </button>
              </div>
            </div>
          </section>
        }

        <!-- ETAPA 2: CONFIRMAÇÃO -->
        @if (step() === 'confirm') {
          <section class="max-w-3xl mx-auto">
            <div class="mb-6 text-center">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/40 mb-3">
                Etapa 2 de 3 • Revisão
              </span>
              <h2 class="text-2xl sm:text-3xl font-black text-white">Confirmação das Duplas</h2>
              <p class="text-sm text-slate-300 mt-1">
                Confira a lista antes de gerar as rodadas aleatórias.
              </p>
            </div>

            <div class="grid grid-cols-3 gap-3 sm:gap-4 mb-6">
              <div class="bg-[#0b1633] border border-[#1e3568] rounded-2xl p-4 text-center">
                <div class="text-2xl sm:text-3xl font-black text-amber-300">{{ teams().length }}</div>
                <div class="text-xs sm:text-sm text-slate-300 font-medium">Duplas</div>
              </div>
              <div class="bg-[#0b1633] border border-[#1e3568] rounded-2xl p-4 text-center">
                <div class="text-2xl sm:text-3xl font-black text-white">{{ plannedRoundsCount() }}</div>
                <div class="text-xs sm:text-sm text-slate-300 font-medium">Rodadas</div>
              </div>
              <div class="bg-[#0b1633] border border-[#1e3568] rounded-2xl p-4 text-center">
                <div class="text-2xl sm:text-3xl font-black text-sky-400">{{ plannedMatchesCount() }}</div>
                <div class="text-xs sm:text-sm text-slate-300 font-medium">Confrontos</div>
              </div>
            </div>

            @if (isOddTeams()) {
              <div class="mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-400/50 flex items-start gap-3">
                <span class="text-xl shrink-0">⚠️</span>
                <div class="text-xs sm:text-sm text-amber-100/90 leading-relaxed">
                  <strong class="text-amber-300 block mb-0.5">Número ímpar de duplas ({{ teams().length }}) — Regra de BYE ativa</strong>
                  Serão geradas <strong>{{ plannedRoundsCount() }} rodadas</strong>. Em cada rodada, uma dupla diferente ficará de <strong>BYE</strong> e ganhará automaticamente <strong>+5 pontos</strong>.
                </div>
              </div>
            } @else {
              <div class="mb-6 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/40 flex items-start gap-3">
                <span class="text-xl shrink-0">✅</span>
                <div class="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
                  <strong class="text-emerald-300 block mb-0.5">Número par de duplas ({{ teams().length }}) — Sem BYE</strong>
                  Todas as duplas jogam em todas as <strong>{{ plannedRoundsCount() }} rodadas</strong>, enfrentando cada oponente exatamente 1 vez.
                </div>
              </div>
            }

            <div class="bg-[#0b1633]/90 border border-[#1e3568] rounded-2xl p-4 sm:p-6 shadow-xl mb-6">
              <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Duplas Confirmadas</h3>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                @for (team of teams(); track team.id; let i = $index) {
                  <div class="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#102046] border border-[#1e3568]">
                    <span class="w-6 h-6 rounded-md bg-[#060d1f] text-amber-300 text-xs font-black flex items-center justify-center shrink-0">
                      {{ i + 1 }}
                    </span>
                    <div class="min-w-0">
                      <div class="font-semibold text-white truncate">{{ team.name }}</div>
                      @if (team.players) {
                        <div class="text-[11px] text-slate-400 truncate">{{ team.players }}</div>
                      }
                    </div>
                  </div>
                }
              </div>
            </div>

            <div class="flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                (click)="backToRegister()"
                class="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#102046] border border-[#1e3568] hover:border-amber-400/50 text-slate-200 font-bold text-sm transition-colors"
              >
                ← Voltar para cadastrar mais
              </button>
              <button
                type="button"
                (click)="startTournament()"
                class="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-red-600 to-red-700 hover:brightness-110 text-white font-black text-sm sm:text-base uppercase tracking-wide shadow-lg shadow-red-900/30 transition-all"
              >
                ⚔️ Iniciar Torneio
              </button>
            </div>
          </section>
        }

        <!-- ETAPA 3: TORNEIO -->
        @if (step() === 'tournament') {
          <section>
            <!-- Navegação de Abas + Progresso -->
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div class="inline-flex p-1.5 rounded-2xl bg-[#0b1633] border border-[#1e3568] w-full md:w-auto">
                <button
                  type="button"
                  (click)="activeTab.set('matches')"
                  class="flex-1 md:flex-none px-5 py-2.5 rounded-xl text-sm font-bold transition-all"
                  [class]="activeTab() === 'matches'
                    ? 'bg-gradient-to-r from-red-600 to-red-700 text-white shadow-md shadow-red-900/30'
                    : 'text-slate-300 hover:text-white'"
                >
                  ⚔️ Rodadas e Confrontos
                </button>
                <button
                  type="button"
                  (click)="activeTab.set('standings')"
                  class="flex-1 md:flex-none px-5 py-2.5 rounded-xl text-sm font-bold transition-all"
                  [class]="activeTab() === 'standings'
                    ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-[#060d1f] shadow-md shadow-amber-900/30'
                    : 'text-slate-300 hover:text-white'"
                >
                  🏆 Classificação Geral
                </button>
              </div>

              <div class="bg-[#0b1633] border border-[#1e3568] rounded-xl px-4 py-2.5 flex items-center gap-3">
                <span class="text-xs font-semibold text-slate-300 whitespace-nowrap">
                  Progresso: <strong class="text-amber-300">{{ progress().done }}/{{ progress().total }}</strong>
                </span>
                <div class="w-28 sm:w-36 h-2.5 rounded-full bg-[#060d1f] overflow-hidden border border-[#1e3568]">
                  <div class="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                       [style.width.%]="progress().pct">
                  </div>
                </div>
                <span class="text-xs font-black text-white w-9 text-right">{{ progress().pct }}%</span>
              </div>
            </div>

            <!-- ABA: RODADAS -->
            @if (activeTab() === 'matches') {
              <div class="space-y-8">
                @for (round of rounds(); track round.number; let rIdx = $index) {
                  <div>
                    @if (rIdx > 0) {
                      <div class="relative flex items-center justify-center mb-8">
                        <div class="w-full border-t border-[#1e3568]"></div>
                        <span class="absolute bg-[#060d1f] px-4 text-xs font-bold uppercase tracking-widest text-slate-500">
                          Divisor de Rodada
                        </span>
                      </div>
                    }

                    <!-- Cabeçalho da Rodada -->
                    <div class="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-amber-400/30">
                      <div class="flex flex-wrap items-center gap-2.5">
                        <h3 class="text-xl sm:text-2xl font-black text-amber-300">
                          Rodada {{ round.number }} — Prioridade: Jogador {{ round.priority }}
                        </h3>
                        @if (rIdx === 0) {
                          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-red-500/20 text-red-300 border border-red-500/40">
                            Destaque
                          </span>
                        }
                      </div>
                      @if (isRoundComplete(round)) {
                        <span class="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
                          ✓ Rodada Concluída
                        </span>
                      }
                    </div>

                    <!-- Card BYE -->
                    @if (round.byeTeamId) {
                      <div class="mb-3 p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 to-[#0b1633] border border-amber-400/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div class="flex items-center gap-3">
                          <span class="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-black text-xs uppercase border border-amber-400/40">
                            BYE
                          </span>
                          <span class="font-bold text-white">{{ getTeamName(round.byeTeamId) }}</span>
                        </div>
                        <span class="text-xs sm:text-sm font-bold text-amber-300">+5 pontos automáticos</span>
                      </div>
                    }

                    <!-- Partidas -->
                    <div class="space-y-3">
                      @for (match of round.matches; track match.id) {
                        <div
                          class="rounded-2xl p-4 sm:p-5 border transition-all shadow-lg"
                          [class]="match.confirmed && !match.editing
                            ? 'bg-[#0b1633] border-amber-400/60'
                            : 'bg-[#102046] border-[#1e3568]'"
                        >
                          @if (match.confirmed && !match.editing) {
                            <!-- Resultado Confirmado -->
                            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                              <div class="flex-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
                                <div class="text-right min-w-0">
                                  <div class="font-bold text-sm sm:text-base truncate"
                                       [class]="isWinner(match, 'A') ? 'text-amber-300' : 'text-slate-300'">
                                    @if (isWinner(match, 'A')) { 👑 } {{ getTeamName(match.teamAId) }}
                                  </div>
                                  @if (match.priorityWinnerId === match.teamAId) {
                                    <div class="text-[11px] font-bold text-sky-300">★ Vitória de Prioridade</div>
                                  }
                                </div>

                                <div class="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#060d1f] border border-[#1e3568]">
                                  <span class="font-black text-lg w-7 text-center"
                                        [class]="isWinner(match, 'A') ? 'text-amber-300' : 'text-white'">
                                    {{ match.scoreA }}
                                  </span>
                                  <span class="text-xs font-black text-slate-500">X</span>
                                  <span class="font-black text-lg w-7 text-center"
                                        [class]="isWinner(match, 'B') ? 'text-amber-300' : 'text-white'">
                                    {{ match.scoreB }}
                                  </span>
                                </div>

                                <div class="text-left min-w-0">
                                  <div class="font-bold text-sm sm:text-base truncate"
                                       [class]="isWinner(match, 'B') ? 'text-amber-300' : 'text-slate-300'">
                                    {{ getTeamName(match.teamBId) }} @if (isWinner(match, 'B')) { 👑 }
                                  </div>
                                  @if (match.priorityWinnerId === match.teamBId) {
                                    <div class="text-[11px] font-bold text-sky-300">★ Vitória de Prioridade</div>
                                  }
                                </div>
                              </div>

                              <div class="flex items-center justify-center lg:justify-end gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-[#1e3568]">
                                <span class="px-3 py-1 rounded-full text-xs font-bold border"
                                      [class]="isDraw(match)
                                        ? 'bg-sky-500/15 border-sky-400/50 text-sky-300'
                                        : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'">
                                  {{ isDraw(match) ? 'Empate' : '✓ Confirmada' }}
                                </span>
                                <button
                                  type="button"
                                  (click)="editMatch(round.number, match.id)"
                                  class="px-3 py-1.5 rounded-lg bg-[#102046] border border-[#1e3568] hover:border-amber-400 text-xs font-bold text-slate-200 hover:text-amber-300 transition-colors"
                                >
                                  Editar
                                </button>
                              </div>
                            </div>
                          } @else {
                            <!-- Edição / Lançamento -->
                            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                              <div class="flex-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
                                <div class="text-right min-w-0 font-bold text-sm sm:text-base text-white truncate">
                                  {{ getTeamName(match.teamAId) }}
                                </div>

                                <div class="flex items-center gap-2">
                                  <input
                                    type="number"
                                    min="0"
                                    inputmode="numeric"
                                    placeholder="0"
                                    [value]="match.scoreA"
                                    (input)="updateDraftScore(round.number, match.id, 'A', $event)"
                                    (keydown.enter)="confirmMatch(round.number, match.id)"
                                    class="w-12 sm:w-14 h-11 text-center font-black text-lg rounded-xl bg-[#060d1f] border border-[#1e3568] focus:border-amber-400 text-white outline-none"
                                  />
                                  <span class="text-xs sm:text-sm font-black text-red-500">X</span>
                                  <input
                                    type="number"
                                    min="0"
                                    inputmode="numeric"
                                    placeholder="0"
                                    [value]="match.scoreB"
                                    (input)="updateDraftScore(round.number, match.id, 'B', $event)"
                                    (keydown.enter)="confirmMatch(round.number, match.id)"
                                    class="w-12 sm:w-14 h-11 text-center font-black text-lg rounded-xl bg-[#060d1f] border border-[#1e3568] focus:border-amber-400 text-white outline-none"
                                  />
                                </div>

                                <div class="text-left min-w-0 font-bold text-sm sm:text-base text-white truncate">
                                  {{ getTeamName(match.teamBId) }}
                                </div>
                              </div>

                              <div class="flex items-center justify-center lg:justify-end gap-2">
                                @if (match.confirmed) {
                                  <button
                                    type="button"
                                    (click)="cancelEditMatch(round.number, match.id)"
                                    class="px-3.5 py-2.5 rounded-xl bg-[#060d1f] border border-[#1e3568] text-xs font-bold text-slate-300 hover:text-white transition-colors"
                                  >
                                    Cancelar
                                  </button>
                                }
                                <button
                                  type="button"
                                  (click)="confirmMatch(round.number, match.id)"
                                  class="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:brightness-110 text-white font-bold text-xs sm:text-sm shadow-md shadow-emerald-950/40 transition-all whitespace-nowrap"
                                >
                                  Confirmar Resultado
                                </button>
                              </div>
                            </div>
                          }
                        </div>
                      }
                    </div>
                  </div>
                }
              </div>
            }

            <!-- ABA: CLASSIFICAÇÃO GERAL -->
            @if (activeTab() === 'standings') {
              <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 class="text-2xl font-black text-amber-300">Classificação Geral</h2>
                    <p class="text-xs sm:text-sm text-slate-300 mt-0.5">
                      Desempate: 1º Vitórias em Prioridade • 2º % de Vitória média dos oponentes vencidos.
                    </p>
                  </div>
                  <button
                    type="button"
                    (click)="copyStandings()"
                    class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-950/40 transition-colors flex items-center justify-center gap-2 shrink-0"
                  >
                    📋 Copiar para WhatsApp
                  </button>
                </div>

                <!-- Tabela Responsiva -->
                <div class="bg-[#0b1633] border border-[#1e3568] rounded-2xl shadow-xl overflow-hidden">
                  <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                      <thead>
                        <tr class="bg-[#060d1f] border-b border-[#1e3568] text-[11px] uppercase tracking-wider text-slate-400">
                          <th class="py-3.5 px-3 text-center w-14">Pos</th>
                          <th class="py-3.5 px-3 min-w-[180px]">Dupla</th>
                          <th class="py-3.5 px-3 text-center text-amber-300 font-black">PTS</th>
                          <th class="py-3.5 px-3 text-center whitespace-nowrap">V-D-E</th>
                          <th class="py-3.5 px-3 text-center whitespace-nowrap">%V / %D</th>
                          <th class="py-3.5 px-3 text-center whitespace-nowrap text-sky-300" title="1º Critério de Desempate: Vitórias em partidas de prioridade">
                            Vit. Pri.
                          </th>
                          <th class="py-3.5 px-3 text-center whitespace-nowrap text-purple-300" title="2º Critério de Desempate: Média de % de vitória das duplas derrotadas">
                            % Op. Venc.
                          </th>
                          @for (r of rounds(); track r.number) {
                            <th class="py-3.5 px-2.5 text-center whitespace-nowrap">R{{ r.number }}</th>
                          }
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-[#1e3568]/60 text-sm">
                        @for (row of standings(); track row.id; let idx = $index) {
                          <tr class="hover:bg-[#102046]/70 transition-colors"
                              [class]="idx === 0 ? 'bg-amber-400/5' : ''">
                            <td class="py-3.5 px-3 text-center font-black">
                              @if (idx === 0) {
                                <span class="text-lg">🥇</span>
                              } @else if (idx === 1) {
                                <span class="text-lg">🥈</span>
                              } @else if (idx === 2) {
                                <span class="text-lg">🥉</span>
                              } @else {
                                <span class="text-slate-400">{{ idx + 1 }}º</span>
                              }
                            </td>
                            <td class="py-3.5 px-3">
                              <div class="font-bold text-white">{{ row.name }}</div>
                              @if (row.players) {
                                <div class="text-[11px] text-slate-400">{{ row.players }}</div>
                              }
                            </td>
                            <td class="py-3.5 px-3 text-center font-black text-base text-amber-300">
                              {{ row.totalPoints }}
                            </td>
                            <td class="py-3.5 px-3 text-center font-semibold text-slate-200 whitespace-nowrap">
                              {{ row.wins }}-{{ row.losses }}-{{ row.draws }}
                            </td>
                            <td class="py-3.5 px-3 text-center whitespace-nowrap text-xs">
                              <span class="font-bold text-emerald-400">{{ row.winPct.toFixed(0) }}%</span>
                              <span class="text-slate-500 mx-0.5">/</span>
                              <span class="font-semibold text-red-400">{{ row.lossPct.toFixed(0) }}%</span>
                            </td>
                            <td class="py-3.5 px-3 text-center font-bold text-sky-300">
                              {{ row.priorityWins }}
                            </td>
                            <td class="py-3.5 px-3 text-center font-bold text-purple-300">
                              {{ row.oppWinPct.toFixed(1) }}%
                            </td>
                            @for (r of rounds(); track r.number) {
                              <td class="py-3.5 px-2.5 text-center text-xs font-semibold whitespace-nowrap"
                                  [class]="row.roundScores[r.number] === '5 (BYE)' ? 'text-amber-300' : 'text-slate-300'">
                                {{ row.roundScores[r.number] || '-' }}
                              </td>
                            }
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>

                <!-- Legenda dos Critérios -->
                <div class="p-4 rounded-2xl bg-[#0b1633]/80 border border-[#1e3568] text-xs text-slate-300 space-y-1">
                  <div class="font-bold text-amber-300 uppercase tracking-wider mb-1">Critérios de Desempate</div>
                  <p><strong class="text-white">1º Total de Pontos (PTS):</strong> Soma dos pontos confirmados nas rodadas + 5 pontos automáticos por BYE.</p>
                  <p><strong class="text-sky-300">2º Vitórias em Prioridade (Vit. Pri.):</strong> Número de partidas vencidas nas rodadas normais com prioridade ativa (exclui BYE).</p>
                  <p><strong class="text-purple-300">3º % dos Oponentes Vencidos (% Op. Venc.):</strong> Média da porcentagem de vitória (%V) de todas as duplas que esta equipe derrotou (0% se ainda não venceu nenhuma).</p>
                </div>
              </div>
            }
          </section>
        }
      </main>

      <!-- Rodapé -->
      <footer class="relative z-10 border-t border-[#1e3568]/60 py-4 text-center text-xs text-slate-400">
        Estado salvo automaticamente no navegador (localStorage) • Angular Round-Robin
      </footer>

      <!-- Modal de Reset -->
      @if (showResetModal()) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div class="bg-[#0b1633] border border-red-500/60 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h3 class="text-lg font-black text-white mb-2">Novo Torneio / Resetar?</h3>
            <p class="text-sm text-slate-300 mb-6">
              Isso vai apagar todas as duplas, rodadas e pontuações salvas neste navegador. Deseja continuar?
            </p>
            <div class="flex items-center justify-end gap-3">
              <button
                type="button"
                (click)="showResetModal.set(false)"
                class="px-4 py-2.5 rounded-xl bg-[#102046] border border-[#1e3568] text-slate-200 font-semibold text-sm hover:bg-[#1e3568] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                (click)="resetTournament()"
                class="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition-colors"
              >
                Sim, Resetar Tudo
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Toasts -->
      <div class="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        @for (toast of toasts(); track toast.id) {
          <div class="pointer-events-auto border px-4 py-3 rounded-xl shadow-xl text-sm font-semibold"
               [class]="toast.type === 'success'
                 ? 'bg-emerald-950/95 border-emerald-500/70 text-emerald-100'
                 : toast.type === 'error'
                   ? 'bg-red-950/95 border-red-500/70 text-red-100'
                   : 'bg-[#102046]/95 border-amber-400/70 text-amber-200'">
            {{ toast.text }}
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
    }
    input[type=number]::-webkit-inner-spin-button,
    input[type=number]::-webkit-outer-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
    input[type=number] {
      -moz-appearance: textfield;
    }
  `]
})
export class App {
  private readonly initialState = this.loadState();

  readonly step = signal<Step>(this.initialState.step);
  readonly activeTab = signal<ActiveTab>(this.initialState.activeTab);
  readonly teams = signal<Team[]>(this.initialState.teams);
  readonly rounds = signal<Round[]>(this.initialState.rounds);

  readonly newTeamName = signal<string>('');
  readonly newTeamPlayers = signal<string>('');
  readonly showResetModal = signal<boolean>(false);
  readonly toasts = signal<ToastMessage[]>([]);

  readonly isOddTeams = computed(() => this.teams().length % 2 !== 0);

  readonly plannedRoundsCount = computed(() => {
    const n = this.teams().length;
    if (n < 2) return 0;
    return n % 2 === 0 ? n - 1 : n;
  });

  readonly plannedMatchesCount = computed(() => {
    const n = this.teams().length;
    if (n < 2) return 0;
    return (n * (n - 1)) / 2;
  });

  readonly progress = computed(() => {
    const allRounds = this.rounds();
    const total = allRounds.reduce((acc, r) => acc + r.matches.length, 0);
    const done = allRounds.reduce((acc, r) => acc + r.matches.filter(m => m.confirmed).length, 0);
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  });

  readonly standings = computed<TeamStanding[]>(() => {
    const map = new Map<string, TeamStanding & { defeatedIds: string[] }>();

    for (const team of this.teams()) {
      map.set(team.id, {
        id: team.id,
        name: team.name,
        players: team.players,
        totalPoints: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        matchesPlayed: 0,
        byeCount: 0,
        priorityWins: 0,
        winPct: 0,
        lossPct: 0,
        oppWinPct: 0,
        roundScores: {},
        defeatedIds: []
      });
    }

    for (const round of this.rounds()) {
      if (round.byeTeamId) {
        const byeTeam = map.get(round.byeTeamId);
        if (byeTeam) {
          byeTeam.totalPoints += 5;
          byeTeam.byeCount += 1;
          byeTeam.roundScores[round.number] = '5 (BYE)';
        }
      }

      for (const match of round.matches) {
        const a = map.get(match.teamAId);
        const b = map.get(match.teamBId);
        if (!a || !b) continue;

        if (!match.confirmed) {
          a.roundScores[round.number] = '-';
          b.roundScores[round.number] = '-';
          continue;
        }

        const scoreA = Number(match.scoreA) || 0;
        const scoreB = Number(match.scoreB) || 0;

        a.totalPoints += scoreA;
        b.totalPoints += scoreB;
        a.matchesPlayed += 1;
        b.matchesPlayed += 1;

        a.roundScores[round.number] = String(scoreA);
        b.roundScores[round.number] = String(scoreB);

        if (scoreA > scoreB) {
          a.wins += 1;
          a.priorityWins += 1;
          a.defeatedIds.push(b.id);
          b.losses += 1;
        } else if (scoreB > scoreA) {
          b.wins += 1;
          b.priorityWins += 1;
          b.defeatedIds.push(a.id);
          a.losses += 1;
        } else {
          a.draws += 1;
          b.draws += 1;
        }
      }
    }

    for (const item of map.values()) {
      if (item.matchesPlayed > 0) {
        item.winPct = (item.wins / item.matchesPlayed) * 100;
        item.lossPct = (item.losses / item.matchesPlayed) * 100;
      }
    }

    for (const item of map.values()) {
      if (item.defeatedIds.length > 0) {
        const sum = item.defeatedIds.reduce((acc, oppId) => acc + (map.get(oppId)?.winPct ?? 0), 0);
        item.oppWinPct = sum / item.defeatedIds.length;
      }
    }

    return Array.from(map.values()).sort((x, y) => {
      if (y.totalPoints !== x.totalPoints) return y.totalPoints - x.totalPoints;
      if (y.priorityWins !== x.priorityWins) return y.priorityWins - x.priorityWins;
      if (y.oppWinPct !== x.oppWinPct) return y.oppWinPct - x.oppWinPct;
      if (y.winPct !== x.winPct) return y.winPct - x.winPct;
      return x.name.localeCompare(y.name, 'pt-BR');
    });
  });

  constructor() {
    effect(() => {
      const payload: TournamentState = {
        step: this.step(),
        activeTab: this.activeTab(),
        teams: this.teams(),
        rounds: this.rounds()
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (err) {
        console.error('Erro ao salvar no localStorage:', err);
      }
    });
  }

  private loadState(): TournamentState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<TournamentState>;
        return {
          step: parsed.step ?? 'register',
          activeTab: parsed.activeTab ?? 'matches',
          teams: Array.isArray(parsed.teams) ? parsed.teams : [],
          rounds: Array.isArray(parsed.rounds) ? parsed.rounds : []
        };
      }
    } catch (err) {
      console.error('Erro ao ler localStorage:', err);
    }
    return {
      step: 'register',
      activeTab: 'matches',
      teams: [],
      rounds: []
    };
  }

  private notify(text: string, type: ToastMessage['type'] = 'success'): void {
    const id = Date.now() + Math.random();
    this.toasts.update(list => [...list, { id, text, type }]);
    setTimeout(() => {
      this.toasts.update(list => list.filter(t => t.id !== id));
    }, 2800);
  }

  onTeamNameInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.newTeamName.set(target.value);
  }

  onTeamPlayersInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.newTeamPlayers.set(target.value);
  }

  addTeam(): void {
    const name = this.newTeamName().trim();
    const players = this.newTeamPlayers().trim();
    if (!name) {
      this.notify('Informe o nome da dupla.', 'error');
      return;
    }
    if (this.teams().some(t => t.name.toLowerCase() === name.toLowerCase())) {
      this.notify('Essa dupla já está cadastrada!', 'error');
      return;
    }
    const newTeam: Team = {
      id: 't_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      name,
      players: players || undefined
    };
    this.teams.update(list => [...list, newTeam]);
    this.newTeamName.set('');
    this.newTeamPlayers.set('');
    this.notify(`Dupla "${name}" cadastrada!`);
  }

  removeTeam(teamId: string): void {
    this.teams.update(list => list.filter(t => t.id !== teamId));
    this.notify('Dupla removida.', 'info');
  }

  goToConfirm(): void {
    if (this.teams().length < 2) {
      this.notify('Cadastre pelo menos 2 duplas.', 'error');
      return;
    }
    this.step.set('confirm');
  }

  backToRegister(): void {
    this.step.set('register');
  }

  startTournament(): void {
    if (this.teams().length < 2) return;
    const generated = this.generateRoundRobin(this.teams());
    this.rounds.set(generated);
    this.step.set('tournament');
    this.activeTab.set('matches');
    this.notify('Torneio iniciado! Rodadas sorteadas.');
  }

  private generateRoundRobin(teams: Team[]): Round[] {
    const ids = teams.map(t => t.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }

    if (ids.length % 2 !== 0) {
      ids.push('__BYE__');
    }

    const n = ids.length;
    const numRounds = n - 1;
    const half = n / 2;
    const rotation = [...ids];
    const result: Round[] = [];

    for (let r = 0; r < numRounds; r++) {
      const matches: Match[] = [];
      let byeTeamId: string | null = null;

      for (let i = 0; i < half; i++) {
        const a = rotation[i];
        const b = rotation[n - 1 - i];
        if (a === '__BYE__') {
          byeTeamId = b;
        } else if (b === '__BYE__') {
          byeTeamId = a;
        } else {
          const flip = (r + i) % 2 === 1;
          matches.push({
            id: `r${r + 1}_m${i + 1}`,
            teamAId: flip ? b : a,
            teamBId: flip ? a : b,
            scoreA: '',
            scoreB: '',
            confirmed: false,
            editing: false,
            priorityWinnerId: null
          });
        }
      }

      result.push({
        number: r + 1,
        priority: r % 2 === 0 ? 1 : 2,
        byeTeamId,
        matches
      });

      const fixed = rotation[0];
      const rest = rotation.slice(1);
      const last = rest.pop();
      if (last !== undefined) rest.unshift(last);
      rotation.splice(0, rotation.length, fixed, ...rest);
    }

    return result;
  }

  getTeamName(teamId: string): string {
    return this.teams().find(t => t.id === teamId)?.name ?? 'Dupla';
  }

  isRoundComplete(round: Round): boolean {
    return round.matches.length > 0 && round.matches.every(m => m.confirmed);
  }

  isWinner(match: Match, side: 'A' | 'B'): boolean {
    if (!match.confirmed) return false;
    const a = Number(match.scoreA);
    const b = Number(match.scoreB);
    return side === 'A' ? a > b : b > a;
  }

  isDraw(match: Match): boolean {
    if (!match.confirmed) return false;
    return Number(match.scoreA) === Number(match.scoreB);
  }

  updateDraftScore(roundNumber: number, matchId: string, side: 'A' | 'B', event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.rounds.update(all =>
      all.map(r => {
        if (r.number !== roundNumber) return r;
        return {
          ...r,
          matches: r.matches.map(m => {
            if (m.id !== matchId) return m;
            return side === 'A' ? { ...m, scoreA: val } : { ...m, scoreB: val };
          })
        };
      })
    );
  }

  confirmMatch(roundNumber: number, matchId: string): void {
    const round = this.rounds().find(r => r.number === roundNumber);
    const match = round?.matches.find(m => m.id === matchId);
    if (!match) return;

    if (match.scoreA.trim() === '' || match.scoreB.trim() === '') {
      this.notify('Preencha os pontos das duas duplas!', 'error');
      return;
    }

    const numA = parseInt(match.scoreA, 10);
    const numB = parseInt(match.scoreB, 10);
    if (isNaN(numA) || isNaN(numB) || numA < 0 || numB < 0) {
      this.notify('Informe números válidos (0 ou mais).', 'error');
      return;
    }

    const priorityWinnerId = numA > numB ? match.teamAId : numB > numA ? match.teamBId : null;

    this.rounds.update(all =>
      all.map(r => {
        if (r.number !== roundNumber) return r;
        return {
          ...r,
          matches: r.matches.map(m =>
            m.id === matchId
              ? {
                  ...m,
                  scoreA: String(numA),
                  scoreB: String(numB),
                  confirmed: true,
                  editing: false,
                  priorityWinnerId
                }
              : m
          )
        };
      })
    );

    this.notify('Resultado confirmado!');
  }

  editMatch(roundNumber: number, matchId: string): void {
    this.rounds.update(all =>
      all.map(r => {
        if (r.number !== roundNumber) return r;
        return {
          ...r,
          matches: r.matches.map(m => (m.id === matchId ? { ...m, editing: true } : m))
        };
      })
    );
  }

  cancelEditMatch(roundNumber: number, matchId: string): void {
    this.rounds.update(all =>
      all.map(r => {
        if (r.number !== roundNumber) return r;
        return {
          ...r,
          matches: r.matches.map(m => (m.id === matchId ? { ...m, editing: false } : m))
        };
      })
    );
  }

  copyStandings(): void {
    const list = this.standings();
    let text = `🏴‍☠️ *CLASSIFICAÇÃO — TORNEIO DE DUPLAS ONE PIECE TCG*\n\n`;
    list.forEach((s, idx) => {
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}º`;
      text += `${medal} *${s.name}* — ${s.totalPoints} pts (${s.wins}V-${s.losses}D-${s.draws}E | %V: ${s.winPct.toFixed(0)}% | Pri: ${s.priorityWins} | Op.Venc: ${s.oppWinPct.toFixed(1)}%)\n`;
    });
    const p = this.progress();
    text += `\n📊 Progresso: ${p.done}/${p.total} partidas finalizadas.`;

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => this.notify('Classificação copiada para o WhatsApp!'),
        () => this.notify('Não foi possível copiar.', 'error')
      );
    } else {
      this.notify('Clipboard indisponível neste navegador.', 'error');
    }
  }

  resetTournament(): void {
    this.step.set('register');
    this.activeTab.set('matches');
    this.teams.set([]);
    this.rounds.set([]);
    this.newTeamName.set('');
    this.newTeamPlayers.set('');
    this.showResetModal.set(false);
    this.notify('Torneio resetado!', 'info');
  }
}