"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  BrainCircuit,
  CircleHelp,
  Copy,
  Eye,
  Gamepad2,
  Languages,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Moon,
  Pencil,
  Percent,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Star,
  Sun,
  Tags,
  TreePine,
  Trash2,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Locale } from "@/lib/messages";
import { messages } from "@/lib/messages";
import { shuffleAnswers } from "@/lib/game-rules";
import { includedQuestionLanguages } from "@/lib/question-input";
import type { GeneratedQuestionDraft } from "@/lib/question-generation";
import type { AppSnapshot, GameRecord, LeaderboardEntry } from "@/lib/types";

type WorkspaceProps = {
  locale: Locale;
  snapshot: AppSnapshot;
  view: string;
  setView: (view: string) => void;
  gameId: string | null;
  setGameId: (id: string | null) => void;
  onMutation: (payload: Record<string, unknown>) => Promise<{ result: { id?: string }; data: AppSnapshot }>;
  onGenerateQuestions: (payload: Record<string, unknown>) => Promise<GeneratedQuestionDraft[]>;
  onTranslate: (payload: Record<string, unknown>) => Promise<{ text: string; answers: string[] }>;
  onAnswer: (game: GameRecord, questionId: string, playerId: string, optionId: string) => Promise<boolean | null>;
  onLogout: () => Promise<void>;
  onLocaleChange: (locale: Locale) => void;
  onThemeChange: (theme: string) => void;
  online: boolean;
  pendingCount: number;
};

type Dialog =
  | { kind: "game"; game: GameRecord | null }
  | { kind: "duplicate"; game: GameRecord }
  | { kind: "question"; question: AppSnapshot["questions"][number] | null }
  | { kind: "topic"; topic: AppSnapshot["topics"][number] | null }
  | { kind: "player"; player: AppSnapshot["users"][number] }
  | { kind: "generate-questions" }
  | null;

const navIcons: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  games: Gamepad2,
  questions: CircleHelp,
  topics: Tags,
  players: Users,
  leaderboard: Trophy,
  options: Settings,
};

function Avatar({ username, url }: { username: string; url?: string | null }) {
  return (
    <span
      className="avatar"
      aria-label={username}
      style={url ? { backgroundImage: `url(${url})`, backgroundPosition: "center", backgroundSize: "cover" } : undefined}
    >
      {!url && username.slice(0, 1).toUpperCase()}
    </span>
  );
}

function StatusPill({ status, label }: { status: GameRecord["status"]; label: string }) {
  return <span className={`status-pill ${status}`}>{label}</span>;
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="empty-state"><strong>{title}</strong>{description}</div>;
}

function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>
      {action && <div className="heading-actions">{action}</div>}
    </div>
  );
}

function LeaderPreview({ entries, onView, title }: { entries: LeaderboardEntry[]; onView: () => void; title: string }) {
  return (
    <section className="panel">
      <div className="panel-heading"><div><h2>{title}</h2><p>Top players · all completed games</p></div><button className="quiet-button" type="button" onClick={onView}>View all <Trophy size={14} /></button></div>
      <div className="panel-body">
        {entries.length ? <div className="leader-list">{entries.slice(0, 5).map((entry) => (
          <div className="leader-row" key={entry.id}>
            <span className="rank-number">{String(entry.rank).padStart(2, "0")}</span>
            <span className="leader-name"><strong>{entry.username}</strong><span>{entry.wins} wins</span></span>
            <span className="leader-points">{entry.points} pts</span>
          </div>
        ))}</div> : <EmptyState title="No scores yet" description="Finish a game to appear here." />}
      </div>
    </section>
  );
}

function GameListRow({
  game,
  locale,
  canManage,
  currentUserId,
  onView,
  onPlay,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  game: GameRecord;
  locale: Locale;
  canManage: boolean;
  currentUserId: string;
  onView: () => void;
  onPlay: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const t = messages[locale];
  const canPlay = game.status !== "completed" && (game.creator.id === currentUserId || game.players.some((player) => player.id === currentUserId));
  return (
    <div className="game-row">
      <div className="game-title"><strong>{game.name}</strong><span>{game.creator.username} · {game.players.length} {t.playersLabel.toLowerCase()}</span></div>
      <div className="game-meta"><span>{game.questions.length} {t.questionsLabel.toLowerCase()}</span><StatusPill status={game.status} label={t[game.status === "in_progress" ? "inProgress" : game.status]} /></div>
      <div className="table-actions">
        <button className="quiet-button" type="button" onClick={onView} title={t.inspect}><Eye size={14} /><span className="desktop-action">{t.inspect}</span></button>
        {canPlay && <button className="quiet-button" type="button" onClick={onPlay} title={t.play}><Play size={14} /><span className="desktop-action">{t.play}</span></button>}
        <button className="quiet-button" type="button" onClick={onDuplicate} title={t.duplicate}><Copy size={14} /></button>
        {canManage && game.status === "draft" && <button className="quiet-button" type="button" onClick={onEdit} title={t.edit}><Pencil size={14} /></button>}
        {canManage && <button className="quiet-button" type="button" onClick={onDelete} title={t.delete}><Trash2 size={14} /></button>}
      </div>
    </div>
  );
}

export function AppWorkspace(props: WorkspaceProps) {
  const {
    locale, snapshot, view, setView, gameId, setGameId, onMutation, onGenerateQuestions, onAnswer,
    onLogout, onLocaleChange, onThemeChange, onTranslate, online, pendingCount,
  } = props;
  const t = messages[locale];
  const { user } = snapshot;
  const canManageContent = user.role === "admin" || user.role === "editor";
  const isAdmin = user.role === "admin";
  const [dialog, setDialog] = useState<Dialog>(null);
  const [filterText, setFilterText] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterLanguage, setFilterLanguage] = useState("all");
  const [filterTopic, setFilterTopic] = useState("all");
  const [filterDifficulty, setFilterDifficulty] = useState("all");
  const [filterRole, setFilterRole] = useState("all");
  const [notice, setNotice] = useState("");

  async function submitMutation(payload: Record<string, unknown>) {
    setNotice("");
    try {
      const response = await onMutation(payload);
      setDialog(null);
      setNotice(locale === "it" ? "Modifiche salvate." : "Changes saved.");
      return response;
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : t.networkError);
      return null;
    }
  }

  function showGame(game: GameRecord) {
    setGameId(game.id);
    setView("game");
  }

  const navigation = [
    { key: "dashboard", label: t.dashboard },
    { key: "games", label: t.games },
    ...(canManageContent ? [{ key: "questions", label: t.questions }, { key: "topics", label: t.topics }] : []),
    ...(isAdmin ? [{ key: "players", label: t.players }] : []),
    { key: "leaderboard", label: t.leaderboard },
    { key: "options", label: t.options },
  ];

  const visibleGames = snapshot.games.filter((game) => {
    const matchesText = game.name.toLowerCase().includes(filterText.toLowerCase());
    const matchesStatus = filterStatus === "all" || game.status === filterStatus;
    const matchesLanguage = filterLanguage === "all" || game.language === filterLanguage;
    return matchesText && matchesStatus && matchesLanguage;
  });
  const visibleQuestions = snapshot.questions.filter((question) => {
    const matchesText = question.variants.some((variant) => variant.text.toLowerCase().includes(filterText.toLowerCase()));
    const matchesTopic = filterTopic === "all" || question.topicId === filterTopic;
    const matchesDifficulty = filterDifficulty === "all" || String(question.difficulty) === filterDifficulty;
    const matchesLanguage = filterLanguage === "all" || question.variants.some((variant) => variant.language === filterLanguage);
    return matchesText && matchesTopic && matchesDifficulty && matchesLanguage;
  });
  const visiblePlayers = snapshot.users.filter((player) =>
    player.username.toLowerCase().includes(filterText.toLowerCase()) &&
    (filterRole === "all" || player.role === filterRole),
  );
  const dashboardGames = snapshot.games.filter((game) => snapshot.manageableGameIds.includes(game.id));

  async function deleteItem(action: string, id: string) {
    if (window.confirm(t.confirmDelete)) await submitMutation({ action, id });
  }

  async function changeTheme(theme: "light" | "dark" | "christmas") {
    onThemeChange(theme);
    await submitMutation({ action: "settings.update", locale, theme, defaultLanguage: user.defaultLanguage });
  }

  async function changeLanguage(nextLocale: Locale) {
    if (nextLocale === locale) return;
    const result = await submitMutation({
      action: "settings.update",
      locale: nextLocale,
      theme: user.theme,
      defaultLanguage: user.defaultLanguage,
    });
    if (result) onLocaleChange(nextLocale);
  }

  async function changeDefaultLanguage(language: Locale) {
    await submitMutation({ action: "settings.update", locale, theme: user.theme, defaultLanguage: language });
  }

  async function saveLlmSettings(llmModel: string, llmToken?: string, clearLlmToken = false) {
    return submitMutation({
      action: "settings.update",
      locale,
      theme: user.theme,
      defaultLanguage: user.defaultLanguage,
      llmModel,
      ...(llmToken ? { llmToken } : {}),
      ...(clearLlmToken ? { clearLlmToken: true } : {}),
    });
  }

  let page: ReactNode;
  if (view === "game" && gameId) {
    const game = snapshot.games.find((entry) => entry.id === gameId);
    page = game ? (
      <GamePlayView
        key={game.id}
        game={game}
        locale={locale}
        userId={user.id}
        online={online}
        pendingCount={pendingCount}
        onBack={() => { setGameId(null); setView("games"); }}
        onStart={() => submitMutation({ action: "game.start", id: game.id })}
        onUseHelper={(questionId, playerId, helper) =>
          submitMutation({
            action: "game.useHelper",
            gameId: game.id,
            gameQuestionId: questionId,
            playerId,
            helper,
          })
        }
        onAnswer={onAnswer}
      />
    ) : <EmptyState title={t.noGames} description={t.noGamesDescription} />;
  } else if (view === "dashboard") {
    page = (
      <>
        <SectionHeading eyebrow={t.dashboard} title={`${t.dashboardTitle}, ${user.username}`} description={t.dashboardDescription} />
        <div className="stats-grid">
          <StatCard label={t.points} value={snapshot.stats.points} icon={Trophy} suffix="pts" />
          <StatCard label={t.wins} value={snapshot.stats.wins} icon={Gamepad2} />
          <StatCard label={t.gamesPlayed} value={snapshot.stats.gamesPlayed} icon={CircleHelp} />
          <StatCard label={t.againstOthers} value={snapshot.stats.gamesAgainstOthers} icon={Users} />
        </div>
        <div className="dashboard-grid">
          <section className="panel">
            <div className="panel-heading"><div><h2>{t.recentGames}</h2><p>{dashboardGames.length} games in your workspace</p></div><button className="quiet-button" type="button" onClick={() => setView("games")}>{t.seeAll}</button></div>
            {dashboardGames.length ? <div className="game-list">{dashboardGames.slice(0, 5).map((game) => (
              <GameListRow key={game.id} game={game} locale={locale} canManage={canManageContent} currentUserId={user.id} onView={() => showGame(game)} onPlay={() => showGame(game)} onEdit={() => setDialog({ kind: "game", game })} onDuplicate={() => setDialog({ kind: "duplicate", game })} onDelete={() => void deleteItem("game.delete", game.id)} />
            ))}</div> : <EmptyState title={t.noGames} description={t.noGamesDescription} />}
          </section>
          <LeaderPreview entries={snapshot.leaderboard} title={t.globalLeaders} onView={() => setView("leaderboard")} />
        </div>
      </>
    );
  } else if (view === "games") {
    page = (
      <>
        <SectionHeading eyebrow={t.workspace} title={t.gamesTitle} description={t.gamesDescription} action={canManageContent ? <button className="primary-button" type="button" onClick={() => setDialog({ kind: "game", game: null })}><Plus size={16} />{t.newGame}</button> : undefined} />
        <div className="toolbar">
          <SearchBox value={filterText} onChange={setFilterText} placeholder={t.searchGames} />
          <select className="filter-select" value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)}><option value="all">{t.allStatuses}</option><option value="draft">{t.draft}</option><option value="in_progress">{t.inProgress}</option><option value="completed">{t.completed}</option></select>
          <select className="filter-select" value={filterLanguage} onChange={(event) => setFilterLanguage(event.target.value)}><option value="all">{t.allLanguages}</option><option value="en">{t.english}</option><option value="it">{t.italian}</option></select>
        </div>
        <section className="panel"><div className="game-list">
          {visibleGames.length ? visibleGames.map((game) => <GameListRow key={game.id} game={game} locale={locale} canManage={canManageContent} currentUserId={user.id} onView={() => showGame(game)} onPlay={() => showGame(game)} onEdit={() => setDialog({ kind: "game", game })} onDuplicate={() => setDialog({ kind: "duplicate", game })} onDelete={() => void deleteItem("game.delete", game.id)} />) : <EmptyState title={t.noGames} description={t.noGamesDescription} />}
        </div></section>
      </>
    );
  } else if (view === "questions" && canManageContent) {
    page = (
      <>
        <SectionHeading eyebrow={t.workspace} title={t.questionsTitle} description={t.questionsDescription} action={<><button className="secondary-button" type="button" onClick={() => setDialog({ kind: "generate-questions" })}><Sparkles size={16} />{t.generateWithAi}</button><button className="primary-button" type="button" onClick={() => setDialog({ kind: "question", question: null })}><Plus size={16} />{t.newQuestion}</button></>} />
        <div className="toolbar">
          <SearchBox value={filterText} onChange={setFilterText} placeholder={t.searchQuestions} />
          <select className="filter-select" value={filterTopic} onChange={(event) => setFilterTopic(event.target.value)}><option value="all">{t.allTopics}</option>{snapshot.topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.text}</option>)}</select>
          <select className="filter-select" value={filterDifficulty} onChange={(event) => setFilterDifficulty(event.target.value)}><option value="all">{t.allDifficulties}</option>{[1, 2, 3, 4, 5].map((level) => <option key={level} value={level}>{level}</option>)}</select>
          <select className="filter-select" value={filterLanguage} onChange={(event) => setFilterLanguage(event.target.value)}><option value="all">{t.allLanguages}</option><option value="en">{t.english}</option><option value="it">{t.italian}</option></select>
        </div>
        <section className="panel table-wrap"><table className="data-table"><thead><tr><th>{t.questionText}</th><th>{t.topics}</th><th>{t.difficulty}</th><th>{t.language}</th><th>{t.actions}</th></tr></thead><tbody>
          {visibleQuestions.map((question) => <tr key={question.id}><td><strong>{question.variants.find((variant) => variant.language === locale)?.text ?? question.variants[0]?.text}</strong></td><td>{question.topic.text}</td><td><DifficultyStars difficulty={question.difficulty} /></td><td>{question.variants.map((variant) => variant.language.toUpperCase()).join(" · ")}</td><td><div className="table-actions"><button className="quiet-button" type="button" onClick={() => setDialog({ kind: "question", question })} title={t.edit}><Pencil size={14} /></button><button className="quiet-button" type="button" onClick={() => void deleteItem("question.delete", question.id)} title={t.delete}><Trash2 size={14} /></button></div></td></tr>)}
        </tbody></table>{!visibleQuestions.length && <EmptyState title={t.noQuestions} description={t.questionsDescription} />}</section>
      </>
    );
  } else if (view === "topics" && canManageContent) {
    page = (
      <>
        <SectionHeading eyebrow={t.workspace} title={t.topicsTitle} description={t.topicsDescription} action={<button className="primary-button" type="button" onClick={() => setDialog({ kind: "topic", topic: null })}><Plus size={16} />{t.newTopic}</button>} />
        <section className="panel table-wrap"><table className="data-table"><thead><tr><th>{t.topicName}</th><th>{t.questionsTitle}</th><th>{t.actions}</th></tr></thead><tbody>
          {snapshot.topics.map((topic) => <tr key={topic.id}><td><div className="topic-cell"><div className="topic-thumb" style={topic.image ? { backgroundImage: `url(${topic.image})`, backgroundPosition: "center", backgroundSize: "cover" } : undefined} /><strong>{topic.text}</strong></div></td><td>{snapshot.questions.filter((question) => question.topicId === topic.id).length}</td><td><div className="table-actions"><button className="quiet-button" type="button" onClick={() => setDialog({ kind: "topic", topic })} title={t.edit}><Pencil size={14} /></button></div></td></tr>)}
        </tbody></table>{!snapshot.topics.length && <EmptyState title={t.noTopics} description={t.topicsDescription} />}</section>
      </>
    );
  } else if (view === "players" && isAdmin) {
    page = (
      <>
        <SectionHeading eyebrow={t.workspace} title={t.playersTitle} description={t.playersDescription} />
        <div className="toolbar"><SearchBox value={filterText} onChange={setFilterText} placeholder={t.searchPlayers} /><select className="filter-select" value={filterRole} onChange={(event) => setFilterRole(event.target.value)}><option value="all">{t.allRoles}</option><option value="admin">{t.admin}</option><option value="editor">{t.editor}</option><option value="player">{t.player}</option></select></div>
        <section className="panel table-wrap"><table className="data-table"><thead><tr><th>{t.username}</th><th>{t.role}</th><th>{t.gamesPlayed}</th><th>{t.actions}</th></tr></thead><tbody>
          {visiblePlayers.map((player) => <tr key={player.id}><td><div className="topic-cell"><Avatar username={player.username} url={player.avatar} /><strong>{player.username}</strong></div></td><td>{t[player.role]}</td><td>{snapshot.games.filter((game) => game.players.some((entry) => entry.id === player.id) && game.status !== "draft").length}</td><td><div className="table-actions"><button className="quiet-button" type="button" onClick={() => setDialog({ kind: "player", player })} title={t.edit}><Pencil size={14} /></button><button className="quiet-button" type="button" disabled={player.id === user.id} onClick={() => void deleteItem("player.delete", player.id)} title={t.delete}><Trash2 size={14} /></button></div></td></tr>)}
        </tbody></table>{!visiblePlayers.length && <EmptyState title={t.noPlayers} description={t.playersDescription} />}</section>
      </>
    );
  } else if (view === "leaderboard") {
    page = <LeaderboardPage locale={locale} entries={snapshot.leaderboard} />;
  } else if (view === "options") {
    page = <OptionsPage locale={locale} user={user} onTheme={changeTheme} onLanguage={changeLanguage} onDefaultLanguage={changeDefaultLanguage} onSaveLlm={saveLlmSettings} />;
  } else {
    page = <SectionHeading eyebrow={t.workspace} title={t.dashboard} description={t.dashboardDescription} />;
  }

  return (
    <div className="app-shell">
      {user.theme === "christmas" && <ChristmasEffects />}
      <aside className="sidebar">
        <div className="brand-lockup"><span className="brand-mark"><BrainCircuit size={20} /></span><span>SynaptiQuiz</span></div>
        <div className="sidebar-label">{t.workspace}</div>
        <nav className="nav-list" aria-label={t.workspace}>{navigation.map((item) => {
          const Icon = navIcons[item.key];
          return <button className={`nav-item ${view === item.key ? "active" : ""}`} type="button" key={item.key} onClick={() => { setGameId(null); setView(item.key); }}><Icon size={17} />{item.label}{item.key === "games" && <span className="nav-count">{snapshot.games.length}</span>}</button>;
        })}</nav>
        <div className="sidebar-bottom"><div className="profile-chip"><Avatar username={user.username} url={user.avatar} /><span className="profile-meta"><strong>{user.username}</strong><span>{t[user.role]}</span></span><button className="icon-button" type="button" title={t.signOut} onClick={() => void onLogout()}><LogOut size={15} /></button></div></div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <span className="breadcrumb">{t.workspace} <span aria-hidden="true">/</span> {view === "game" ? t.games : t[view as keyof typeof t] ?? t.dashboard}</span>
          <div className="topbar-actions">
            <select className="language-select" aria-label={t.interfaceLanguage} value={locale} onChange={(event) => void changeLanguage(event.target.value as Locale)}><option value="en">EN</option><option value="it">IT</option></select>
            <button className="icon-button" type="button" aria-label={user.theme === "dark" ? t.light : t.dark} title={user.theme === "dark" ? t.light : t.dark} onClick={() => void changeTheme(user.theme === "dark" ? "light" : "dark")}>{user.theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}</button>
          </div>
        </header>
        <main className="content">
          {!online && <div className="offline-banner"><span aria-hidden="true">●</span>{t.offline}</div>}
          {pendingCount > 0 && <div className="offline-banner">{pendingCount} {t.pendingSync}</div>}
          {page}
          {notice && <div className="toast" role="status">{notice}</div>}
        </main>
      </div>
      {dialog?.kind === "game" && <GameEditorDialog locale={locale} snapshot={snapshot} game={dialog.game} onClose={() => setDialog(null)} onSubmit={submitMutation} />}
      {dialog?.kind === "duplicate" && <DuplicateDialog locale={locale} snapshot={snapshot} game={dialog.game} onClose={() => setDialog(null)} onSubmit={submitMutation} />}
      {dialog?.kind === "question" && <QuestionEditorDialog locale={locale} question={dialog.question} topics={snapshot.topics} onClose={() => setDialog(null)} onSubmit={submitMutation} onTranslate={onTranslate} user={user} />}
      {dialog?.kind === "generate-questions" && <QuestionGenerationDialog locale={locale} topics={snapshot.topics} user={user} onClose={() => setDialog(null)} onGenerate={onGenerateQuestions} onSave={onMutation} />}
      {dialog?.kind === "topic" && <TopicEditorDialog locale={locale} topic={dialog.topic} onClose={() => setDialog(null)} onSubmit={submitMutation} />}
      {dialog?.kind === "player" && <PlayerEditorDialog locale={locale} player={dialog.player} onClose={() => setDialog(null)} onSubmit={submitMutation} />}
    </div>
  );
}

function StatCard({ label, value, icon: Icon, suffix }: { label: string; value: number; icon: LucideIcon; suffix?: string }) {
  return <div className="stat-card"><div className="stat-topline"><span>{label}</span><span className="stat-icon"><Icon size={16} /></span></div><div className="stat-value">{value.toLocaleString()} {suffix && <small>{suffix}</small>}</div></div>;
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return <div className="search-wrap"><Search size={15} /><input className="search-input" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></div>;
}

function LeaderboardPage({ locale, entries }: { locale: Locale; entries: LeaderboardEntry[] }) {
  const t = messages[locale];
  return <><SectionHeading eyebrow={t.games} title={t.leaderboardTitle} description={t.leaderboardDescription} />{entries.length ? <section className="panel table-wrap"><table className="data-table"><thead><tr><th>{t.rank}</th><th>{t.players}</th><th>{t.score}</th><th>{t.gameWins}</th><th>{t.gamesPlayed}</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id}><td><strong>{String(entry.rank).padStart(2, "0")}</strong></td><td><div className="topic-cell"><Avatar username={entry.username} url={entry.avatar} /><strong>{entry.username}</strong></div></td><td>{entry.points} {t.pointsShort}</td><td>{entry.wins}</td><td>{entry.games}</td></tr>)}</tbody></table></section> : <section className="panel"><EmptyState title={t.noScores} description={t.leaderboardDescription} /></section>}</>;
}

function OptionsPage({
  locale,
  user,
  onTheme,
  onLanguage,
  onDefaultLanguage,
  onSaveLlm,
}: {
  locale: Locale;
  user: AppSnapshot["user"];
  onTheme: (theme: "light" | "dark" | "christmas") => void;
  onLanguage: (locale: Locale) => void;
  onDefaultLanguage: (locale: Locale) => void;
  onSaveLlm: (model: string, token?: string, clearToken?: boolean) => Promise<unknown>;
}) {
  const t = messages[locale];
  const [llmModel, setLlmModel] = useState(user.llmModel ?? "");
  const [llmToken, setLlmToken] = useState("");
  const [savingLlm, setSavingLlm] = useState(false);

  async function saveLlm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingLlm(true);
    const saved = await onSaveLlm(llmModel, llmToken || undefined);
    if (saved) setLlmToken("");
    setSavingLlm(false);
  }

  async function clearLlmToken() {
    setSavingLlm(true);
    await onSaveLlm(llmModel, undefined, true);
    setLlmToken("");
    setSavingLlm(false);
  }

  return <><SectionHeading eyebrow={t.workspace} title={t.optionsTitle} description={t.optionsDescription} /><section className="panel"><div className="panel-heading"><h2>{t.optionsTitle}</h2><span className="muted-copy">{t.savedAutomatically}</span></div><div className="panel-body">
    <SettingsGroup title={t.appearance} description={t.appearanceDescription}><div className="segmented-control"><button type="button" className={user.theme === "light" ? "active" : ""} onClick={() => onTheme("light")}><Sun size={14} />{t.light}</button><button type="button" className={user.theme === "dark" ? "active" : ""} onClick={() => onTheme("dark")}><Moon size={14} />{t.dark}</button></div></SettingsGroup>
    <SettingsGroup title={t.specialThemes} description={t.specialThemesDescription}><button className={`christmas-theme-button ${user.theme === "christmas" ? "active" : ""}`} type="button" aria-pressed={user.theme === "christmas"} onClick={() => onTheme("christmas")}><TreePine size={16} />{t.christmasTheme}</button></SettingsGroup>
    <SettingsGroup title={t.interfaceLanguage} description={t.interfaceLanguageDescription}><div className="segmented-control"><button type="button" className={locale === "en" ? "active" : ""} onClick={() => onLanguage("en")}>EN · {t.english}</button><button type="button" className={locale === "it" ? "active" : ""} onClick={() => onLanguage("it")}>IT · {t.italian}</button></div></SettingsGroup>
    <SettingsGroup title={t.defaultGameLanguage} description={t.defaultGameLanguageDescription}><div className="segmented-control"><button type="button" className={user.defaultLanguage === "en" ? "active" : ""} onClick={() => onDefaultLanguage("en")}>{t.english}</button><button type="button" className={user.defaultLanguage === "it" ? "active" : ""} onClick={() => onDefaultLanguage("it")}>{t.italian}</button></div></SettingsGroup>
    <SettingsGroup title={t.llmSettings} description={t.llmSettingsDescription}><form className="llm-settings-form" onSubmit={(event) => void saveLlm(event)}>
      <label className="field"><span>{t.llmModel}</span><input value={llmModel} onChange={(event) => setLlmModel(event.target.value)} maxLength={160} placeholder="openai/gpt-4o" /></label>
      <label className="field"><span>{t.llmToken}</span><input type="password" autoComplete="new-password" value={llmToken} onChange={(event) => setLlmToken(event.target.value)} maxLength={8192} placeholder={user.hasLlmToken ? t.llmTokenConfigured : t.llmTokenEmpty} /></label>
      <div className="llm-settings-actions"><button className="primary-button" type="submit" disabled={savingLlm}>{savingLlm ? t.saving : t.save}</button>{user.hasLlmToken && <button className="quiet-button" type="button" onClick={() => void clearLlmToken()} disabled={savingLlm}>{t.removeLlmToken}</button>}</div>
    </form></SettingsGroup>
  </div></section></>;
}

function SettingsGroup({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <div className="settings-group"><div className="settings-copy"><strong>{title}</strong><span>{description}</span></div>{children}</div>;
}

function ChristmasEffects() {
  return <div className="christmas-effects" aria-hidden="true">
    {Array.from({ length: 28 }, (_, index) => <span className="christmas-snowflake" key={index} style={{ left: `${(index * 37) % 100}%`, animationDelay: `${(index % 12) * -0.8}s`, animationDuration: `${9 + (index % 8)}s`, opacity: 0.35 + (index % 5) * 0.1 }} />)}
    <span className="christmas-sleigh">🦌 🦌 🛷 🎅</span>
  </div>;
}

function GamePlayView({
  game,
  locale,
  userId,
  online,
  pendingCount,
  onBack,
  onStart,
  onUseHelper,
  onAnswer,
}: {
  game: GameRecord;
  locale: Locale;
  userId: string;
  online: boolean;
  pendingCount: number;
  onBack: () => void;
  onStart: () => Promise<unknown>;
  onUseHelper: (questionId: string, playerId: string, helper: "external" | "fifty_fifty" | "switch") => Promise<unknown>;
  onAnswer: (game: GameRecord, questionId: string, playerId: string, optionId: string) => Promise<boolean | null>;
}) {
  const t = messages[locale];
  const [answering, setAnswering] = useState(false);
  const [usingHelper, setUsingHelper] = useState(false);
  const [answerFeedback, setAnswerFeedback] = useState<"correct" | "incorrect" | null>(null);
  const [feedbackSequence, setFeedbackSequence] = useState(0);
  const answeredCount = game.questions.filter((question) => question.answer).length;
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [answeredResult, setAnsweredResult] = useState<{
    questionId: string;
    optionId: string;
    correct: boolean;
    playerId: string;
  } | null>(null);
  useEffect(() => {
    if (!answeredResult) return;
    const timer = window.setTimeout(() => {
      setAnsweredResult(null);
      setSelectedQuestionId(null);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [answeredResult]);
  const availableQuestions = game.questions.filter((question) => !question.answer);
  const currentQuestion = selectedQuestionId
    ? game.questions.find((question) => question.id === selectedQuestionId && (!question.answer || answeredResult?.questionId === question.id))
    : undefined;
  const currentOptions = currentQuestion
    ? (() => {
        let seed = 2166136261;
        const key = `${currentQuestion.id}:${currentQuestion.questionId}`;
        for (let i = 0; i < key.length; i += 1) {
          seed ^= key.charCodeAt(i);
          seed = Math.imul(seed, 16777619);
        }
        return shuffleAnswers(currentQuestion.options, () => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          return seed / 4294967296;
        });
      })()
    : [];
  const currentPlayer = game.players.length ? game.players[answeredCount % game.players.length] : undefined;
  const displayPlayer = answeredResult
    ? game.players.find((player) => player.id === answeredResult.playerId) ?? currentPlayer
    : currentPlayer;
  const canStart = game.creator.id === userId || game.players.some((player) => player.id === userId);
  const finishedLocally = answeredCount === game.questions.length;
  const externalRemaining = Math.max(0, game.helpers.external.total - game.helpers.external.used);
  const fiftyFiftyRemaining = Math.max(0, game.helpers.fiftyFifty.total - game.helpers.fiftyFifty.used);
  const switchRemaining = Math.max(0, game.helpers.switch.total - game.helpers.switch.used);
  const hasAnyHelpers =
    game.helpers.external.total > 0 ||
    game.helpers.fiftyFifty.total > 0 ||
    game.helpers.switch.total > 0;
  const fiftyFiftyUsedOnQuestion = currentOptions.some((option) => option.eliminated);
  const scores = game.players.map((player) => ({
    player,
    points: game.questions.reduce((total, question) => total + (question.answer?.player.id === player.id ? question.answer.points ?? 0 : 0), 0),
  })).sort((left, right) => right.points - left.points);
  const tied = scores.length > 1 && scores[0].points === scores[1].points;
  const isAnsweringQuestion = game.status === "in_progress" && Boolean(currentQuestion && displayPlayer) && (Boolean(answeredResult) || !finishedLocally);

  async function triggerHelper(helper: "external" | "fifty_fifty" | "switch") {
    if (!currentQuestion || !currentPlayer) return;
    setUsingHelper(true);
    try {
      const result = await onUseHelper(currentQuestion.id, currentPlayer.id, helper);
      if (result && helper === "switch") {
        setSelectedQuestionId(null);
      }
    } finally {
      setUsingHelper(false);
    }
  }

  return <div className="question-play">
    {answerFeedback && <AnswerFeedback key={feedbackSequence} kind={answerFeedback} label={answerFeedback === "correct" ? t.answerCorrectFeedback : t.answerWrongFeedback} onComplete={() => setAnswerFeedback(null)} />}
    <button className="quiet-button" type="button" onClick={onBack}><ArrowLeft size={15} />{t.backToGames}</button>
    {!isAnsweringQuestion && (
      <SectionHeading eyebrow={game.name} title={game.status === "completed" ? t.gameComplete : game.name} description={`${game.players.length} ${t.playersLabel.toLowerCase()} · ${game.questions.length} ${t.questionsLabel.toLowerCase()} · ${game.language.toUpperCase()}`} />
    )}
    {game.status === "draft" ? (
      <section className="panel"><div className="panel-body"><div className="turn-banner"><Gamepad2 size={17} /><strong>{game.players.map((player) => player.username).join(" · ")}</strong><span>{game.questions.length} questions</span></div><p className="muted-copy">{t.gameFormNote}</p><button className="primary-button" type="button" disabled={!canStart || !online} onClick={() => void onStart()}><Play size={15} />{t.startGame}</button></div></section>
    ) : !answeredResult && (game.status === "completed" || finishedLocally) ? (
      <>
        <div className="result-banner"><h2>{game.status === "completed" ? (tied ? t.tieGame : `${t.winner}: ${scores[0]?.player.username ?? ""}`) : t.syncing}</h2><p>{game.status === "completed" ? `${scores[0]?.points ?? 0} ${t.pointsShort}` : `${pendingCount} ${t.pendingSync}`}</p></div>
        <div className="game-scoreboard">{scores.map(({ player, points }) => <div className="score-chip" key={player.id}><Avatar username={player.username} url={player.avatar} />{player.username}<strong>{points} {t.pointsShort}</strong></div>)}</div>
        {game.status === "completed" && <div className="result-list">{game.questions.map((question, index) => <div className="result-question" key={question.id}><strong>{index + 1}. {question.text}</strong><span className="result-answer correct">{t.correct}: {question.options.find((option) => option.correct)?.text}</span>{question.answer && <span className="result-answer">{question.answer.player.username}: {question.answer.selectedText} · {question.answer.points ?? 0} {t.pointsShort}</span>}</div>)}</div>}
      </>
    ) : currentQuestion && displayPlayer ? (
      <>
        <div className="turn-banner"><Avatar username={displayPlayer.username} url={displayPlayer.avatar} /><strong>{displayPlayer.username}</strong><span>{displayPlayer.id === userId ? t.yourTurn : t.upNext}</span></div>
        {hasAnyHelpers && (
          <div className="helper-bar" aria-label={t.helpers}>
            {game.helpers.external.total > 0 && (
              <button
                className="helper-button"
                type="button"
                disabled={usingHelper || answering || Boolean(answeredResult) || !canStart || !online || externalRemaining <= 0 || currentQuestion.externalHelpUsed}
                onClick={() => void triggerHelper("external")}
              >
                <LifeBuoy size={15} />
                <span>{t.helperExternalShort}</span>
                <strong>{externalRemaining}/{game.helpers.external.total}</strong>
              </button>
            )}
            {game.helpers.fiftyFifty.total > 0 && (
              <button
                className="helper-button"
                type="button"
                disabled={usingHelper || answering || Boolean(answeredResult) || !canStart || !online || fiftyFiftyRemaining <= 0 || fiftyFiftyUsedOnQuestion}
                onClick={() => void triggerHelper("fifty_fifty")}
              >
                <Percent size={15} />
                <span>{t.helperFiftyFiftyShort}</span>
                <strong>{fiftyFiftyRemaining}/{game.helpers.fiftyFifty.total}</strong>
              </button>
            )}
            {game.helpers.switch.total > 0 && (
              <button
                className="helper-button"
                type="button"
                disabled={usingHelper || answering || Boolean(answeredResult) || !canStart || !online || switchRemaining <= 0 || availableQuestions.length <= 1}
                onClick={() => void triggerHelper("switch")}
              >
                <RefreshCw size={15} />
                <span>{t.helperSwitchShort}</span>
                <strong>{switchRemaining}/{game.helpers.switch.total}</strong>
              </button>
            )}
          </div>
        )}
        <section className={`play-question${currentQuestion.topicImage ? " has-hero" : ""}`}>
          <div
            className="play-question-hero"
            style={
              currentQuestion.topicImage
                ? { backgroundImage: `linear-gradient(180deg, rgb(14 20 17 / 38%), rgb(14 20 17 / 68%)), url(${currentQuestion.topicImage})` }
                : undefined
            }
          >
            <div className="play-question-meta">
              <span className="eyebrow">{t.question} · {currentQuestion.topic}</span>
              <DifficultyStars difficulty={currentQuestion.difficulty} />
            </div>
          </div>
          <div className="play-question-body">
            <h2>{currentQuestion.text}</h2>
            {currentQuestion.externalHelpUsed && <p className="helper-active-note"><LifeBuoy size={14} />{t.externalHelpActive}</p>}
            <div className="answer-options">{currentOptions.map((option, index) => {
              const isSelected = answeredResult?.questionId === currentQuestion.id && answeredResult.optionId === option.id;
              const resultClass = isSelected ? (answeredResult.correct ? " selected-correct" : " selected-incorrect") : "";
              return (
                <button
                  className={`answer-option${option.eliminated ? " eliminated" : ""}${resultClass}`}
                  key={option.id}
                  type="button"
                  disabled={answering || usingHelper || Boolean(answeredResult) || !canStart || Boolean(option.eliminated)}
                  onClick={async () => {
                    if (!currentPlayer) return;
                    setAnswering(true);
                    try {
                      const correct = await onAnswer(game, currentQuestion.id, currentPlayer.id, option.id);
                      if (correct !== null) {
                        setAnsweredResult({ questionId: currentQuestion.id, optionId: option.id, correct, playerId: currentPlayer.id });
                        setAnswerFeedback(correct ? "correct" : "incorrect");
                        setFeedbackSequence((sequence) => sequence + 1);
                      }
                    } finally {
                      setAnswering(false);
                    }
                  }}
                >
                  <span className="answer-letter">{String.fromCharCode(65 + index)}</span>
                  {option.text}
                </button>
              );
            })}</div>
          </div>
        </section>
        {!online && <div className="offline-banner">{t.offline}</div>}
      </>
    ) : currentPlayer ? (
      <>
        <div className="play-progress"><span style={{ width: `${(answeredCount / game.questions.length) * 100}%` }} /></div>
        <div className="play-topline"><span>{t.questionOf.replace("{current}", String(answeredCount + 1)).replace("{total}", String(game.questions.length))}</span><span>{t.chooseQuestion}</span></div>
        <div className="turn-banner"><Avatar username={currentPlayer.username} url={currentPlayer.avatar} /><strong>{currentPlayer.username}</strong><span>{currentPlayer.id === userId ? t.yourTurn : t.upNext}</span></div>
        <div className="question-pick-grid">{availableQuestions.map((question, index) => <button className="question-pick" type="button" key={question.id} onClick={() => setSelectedQuestionId(question.id)}><span>Q{String(index + 1).padStart(2, "0")}</span><strong>{question.topic}</strong><small><DifficultyStars difficulty={question.difficulty} size={10} /></small></button>)}</div>
        <div className="game-scoreboard">{game.players.map((player) => {
          const answeredByPlayer = game.questions.filter((question) => question.answer?.player.id === player.id).length;
          const playerPoints = game.questions.reduce(
            (total, question) => total + (question.answer?.player.id === player.id ? question.answer.points ?? 0 : 0),
            0,
          );
          return <div className="score-chip" key={player.id}><Avatar username={player.username} url={player.avatar} />{player.username}<strong>{answeredByPlayer} / {game.questions.length / game.players.length}</strong><span>·</span><strong>{playerPoints} {t.pointsShort}</strong></div>;
        })}</div>
        {!online && <div className="offline-banner">{t.offline}</div>}
      </>
    ) : <EmptyState title={t.noGames} description={t.noGamesDescription} />}
  </div>;
}

function AnswerFeedback({ kind, label, onComplete }: { kind: "correct" | "incorrect"; label: string; onComplete: () => void }) {
  const colors = ["#e94f37", "#f2bd3d", "#2f8f6b", "#3978c5", "#d85e9b", "#8b5cf6"];
  return <div className={`answer-feedback ${kind}`} role="status" aria-live="polite" onAnimationEnd={(event) => { if (event.target === event.currentTarget) onComplete(); }}>
    {kind === "correct" && (
      <div className="party-popper" aria-hidden="true">
        <span className="popper-cone left">🎉</span>
        <span className="popper-cone right">🎉</span>
        {Array.from({ length: 32 }, (_, index) => {
          const fromLeft = index % 2 === 0;
          const slot = Math.floor(index / 2);
          const spreadX = 160 + (slot % 5) * 85;
          const dx = `${fromLeft ? spreadX : -spreadX}px`;
          const dy = `${-260 - (slot % 4) * 95}px`;
          const rot = `${(fromLeft ? 1 : -1) * (240 + (slot % 4) * 110)}deg`;
          return (
            <span
              className={`popper-streamer ${fromLeft ? "left" : "right"}${slot % 3 === 0 ? " ribbon" : ""}`}
              key={index}
              style={{
                backgroundColor: colors[index % colors.length],
                animationDelay: `${(slot % 4) * 0.04}s`,
                ["--dx" as string]: dx,
                ["--dy" as string]: dy,
                ["--rot" as string]: rot,
              }}
            />
          );
        })}
      </div>
    )}
    <span className={`answer-feedback-label ${kind}`}>{label}</span>
  </div>;
}

function DialogFrame({
  title,
  description,
  onClose,
  children,
}: {
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = messages.en;
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal" role="dialog" aria-modal="true" aria-label={title}><header className="modal-header"><div><h2>{title}</h2><p>{description}</p></div><button className="icon-button" type="button" title={t.close} onClick={onClose}><span aria-hidden="true">×</span></button></header>{children}</section></div>;
}

type DialogSubmit = (payload: Record<string, unknown>) => Promise<unknown>;

function GameEditorDialog({
  locale,
  snapshot,
  game,
  onClose,
  onSubmit,
}: {
  locale: Locale;
  snapshot: AppSnapshot;
  game: GameRecord | null;
  onClose: () => void;
  onSubmit: DialogSubmit;
}) {
  const t = messages[locale];
  const [name, setName] = useState(game?.name ?? "");
  const [language, setLanguage] = useState<Locale>(game?.language ?? snapshot.user.defaultLanguage);
  const [playerIds, setPlayerIds] = useState<string[]>(game?.players.map((player) => player.id) ?? []);
  const [questionIds, setQuestionIds] = useState<string[]>(game?.questions.map((question) => question.questionId) ?? []);
  const [helperExternalCount, setHelperExternalCount] = useState(game?.helpers.external.total ?? 0);
  const [helperFiftyFiftyCount, setHelperFiftyFiftyCount] = useState(game?.helpers.fiftyFifty.total ?? 0);
  const [helperSwitchCount, setHelperSwitchCount] = useState(game?.helpers.switch.total ?? 0);
  const [search, setSearch] = useState("");
  const [questionTopic, setQuestionTopic] = useState("all");
  const [questionDifficulty, setQuestionDifficulty] = useState("all");
  const [error, setError] = useState("");
  const effectivePlayers = [...new Set(playerIds)];
  const eligibleQuestions = snapshot.questions.filter((question) => {
    const variant = question.variants.find((item) => item.language === language);
    return variant &&
      `${variant.text} ${question.topic.text} ${question.difficulty}`.toLowerCase().includes(search.toLowerCase()) &&
      (questionTopic === "all" || question.topicId === questionTopic) &&
      (questionDifficulty === "all" || String(question.difficulty) === questionDifficulty);
  });
  const validCount = questionIds.length > 0 && effectivePlayers.length > 0 && questionIds.length % effectivePlayers.length === 0;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validCount) {
      setError(questionIds.length ? t.validationDivisible : t.questionCountRequired);
      return;
    }
    const result = await onSubmit({
      action: game ? "game.update" : "game.create",
      id: game?.id,
      name,
      language,
      playerIds,
      questionIds,
      helperExternalCount,
      helperFiftyFiftyCount,
      helperSwitchCount,
    });
    if (result) onClose();
  }

  return <DialogFrame title={game ? t.editGame : t.createGame} description={t.gameFormNote} onClose={onClose}>
    <form onSubmit={submit}>
      <div className="modal-content"><div className="form-grid">
        <label className="field span-two">{t.gameName}<input required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label className="field span-two">{t.language}<select value={language} onChange={(event) => { const nextLanguage = event.target.value as Locale; setLanguage(nextLanguage); setQuestionIds((current) => current.filter((id) => snapshot.questions.find((item) => item.id === id)?.variants.some((variant) => variant.language === nextLanguage))); }}><option value="en">{t.english}</option><option value="it">{t.italian}</option></select></label>
        <div className="span-two">
          <p className="section-label">{t.helpers}</p>
          <div className="helper-config-grid">
            <label className="field">
              {t.helperExternal}
              <input
                type="number"
                min={0}
                max={99}
                step={1}
                value={helperExternalCount}
                onChange={(event) => setHelperExternalCount(Math.max(0, Math.min(99, Number.parseInt(event.target.value || "0", 10) || 0)))}
              />
            </label>
            <label className="field">
              {t.helperFiftyFifty}
              <input
                type="number"
                min={0}
                max={99}
                step={1}
                value={helperFiftyFiftyCount}
                onChange={(event) => setHelperFiftyFiftyCount(Math.max(0, Math.min(99, Number.parseInt(event.target.value || "0", 10) || 0)))}
              />
            </label>
            <label className="field">
              {t.helperSwitch}
              <input
                type="number"
                min={0}
                max={99}
                step={1}
                value={helperSwitchCount}
                onChange={(event) => setHelperSwitchCount(Math.max(0, Math.min(99, Number.parseInt(event.target.value || "0", 10) || 0)))}
              />
            </label>
          </div>
        </div>
        <div className="span-two"><p className="section-label">{t.selectPlayers}</p><div className="selection-list">{snapshot.users.map((player) => <label className="selection-item" key={player.id}><input type="checkbox" checked={playerIds.includes(player.id)} onChange={(event) => setPlayerIds((current) => event.target.checked ? [...current, player.id] : current.filter((id) => id !== player.id))} /><span>{player.username}</span><small>{t[player.role]}</small></label>)}</div></div>
        <div className="span-two"><p className="section-label">{t.selectQuestions}</p><input className="search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t.filterQuestions} /><div className="toolbar" style={{ marginTop: 8 }}><select className="filter-select" value={questionTopic} onChange={(event) => setQuestionTopic(event.target.value)}><option value="all">{t.allTopics}</option>{snapshot.topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.text}</option>)}</select><select className="filter-select" value={questionDifficulty} onChange={(event) => setQuestionDifficulty(event.target.value)}><option value="all">{t.allDifficulties}</option>{[1, 2, 3, 4, 5].map((level) => <option key={level} value={level}>{difficultyStarText(level)}</option>)}</select></div><div className="selection-list">{eligibleQuestions.map((question) => <label className="selection-item" key={question.id}><input type="checkbox" checked={questionIds.includes(question.id)} onChange={(event) => setQuestionIds((current) => event.target.checked ? [...current, question.id] : current.filter((id) => id !== question.id))} /><span>{question.variants.find((variant) => variant.language === language)?.text}</span><small>{question.topic.text} · <DifficultyStars difficulty={question.difficulty} size={10} /></small></label>)}</div><p className={`validation-note ${validCount ? "" : "invalid"}`}>{validCount ? `${questionIds.length} ${t.questionCount} · ${effectivePlayers.length} ${t.playersLabel.toLowerCase()}` : t.validationDivisible}</p></div>
      </div>{error && <p className="error-message">{error}</p>}</div>
      <footer className="modal-footer"><button className="secondary-button" type="button" onClick={onClose}>{t.cancel}</button><button className="primary-button" type="submit" disabled={!validCount}>{game ? t.saveGame : t.createGame}</button></footer>
    </form>
  </DialogFrame>;
}

function DuplicateDialog({
  locale,
  snapshot,
  game,
  onClose,
  onSubmit,
}: {
  locale: Locale;
  snapshot: AppSnapshot;
  game: GameRecord;
  onClose: () => void;
  onSubmit: DialogSubmit;
}) {
  const t = messages[locale];
  const [name, setName] = useState(`${game.name} copy`);
  const [playerIds, setPlayerIds] = useState<string[]>([]);
  const [questionIds, setQuestionIds] = useState<string[]>(game.questions.map((question) => question.questionId));
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const effectivePlayers = [...new Set(playerIds)];
  const questionBank = new Map<string, { questionId: string; text: string; topic: string; difficulty: number }>();
  for (const sourceGame of snapshot.games) {
    if (sourceGame.language !== game.language) continue;
    for (const question of sourceGame.questions) {
      if (!questionBank.has(question.questionId)) {
        questionBank.set(question.questionId, {
          questionId: question.questionId,
          text: question.text,
          topic: question.topic,
          difficulty: question.difficulty,
        });
      }
    }
  }
  const eligibleQuestions = [...questionBank.values()].filter((question) =>
    `${question.text} ${question.topic} ${question.difficulty}`.toLowerCase().includes(search.toLowerCase()),
  );
  const validCount = questionIds.length > 0 && effectivePlayers.length > 0 && questionIds.length % effectivePlayers.length === 0;
  return <DialogFrame title={t.duplicateGame} description={game.name} onClose={onClose}><form onSubmit={async (event) => { event.preventDefault(); if (!validCount) { setError(t.validationDivisible); return; } const result = await onSubmit({ action: "game.duplicate", id: game.id, name, language: game.language, playerIds, questionIds }); if (result) onClose(); }}><div className="modal-content"><div className="form-grid"><label className="field span-two">{t.duplicateName}<input required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label><div className="span-two"><p className="section-label">{t.selectPlayers}</p><div className="selection-list">{snapshot.users.map((player) => <label className="selection-item" key={player.id}><input type="checkbox" checked={playerIds.includes(player.id)} onChange={(event) => setPlayerIds((current) => event.target.checked ? [...current, player.id] : current.filter((id) => id !== player.id))} /><span>{player.username}</span><small>{t[player.role]}</small></label>)}</div></div><div className="span-two"><p className="section-label">{t.selectQuestions} · {game.language.toUpperCase()}</p><input className="search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t.filterQuestions} /><div className="selection-list" style={{ marginTop: 8 }}>{eligibleQuestions.map((question) => <label className="selection-item" key={question.questionId}><input type="checkbox" checked={questionIds.includes(question.questionId)} onChange={(event) => setQuestionIds((current) => event.target.checked ? [...current, question.questionId] : current.filter((id) => id !== question.questionId))} /><span>{question.text}</span><small>{question.topic} · <DifficultyStars difficulty={question.difficulty} size={10} /></small></label>)}</div><p className={`validation-note ${validCount ? "" : "invalid"}`}>{validCount ? `${questionIds.length} ${t.questionCount} · ${effectivePlayers.length} ${t.playersLabel.toLowerCase()}` : t.validationDivisible}</p></div></div>{error && <p className="error-message">{error}</p>}</div><footer className="modal-footer"><button className="secondary-button" type="button" onClick={onClose}>{t.cancel}</button><button className="primary-button" type="submit" disabled={!validCount}><Copy size={14} />{t.duplicate}</button></footer></form></DialogFrame>;
}

type DraftAnswer = { text: string; correct: boolean; plausibility: number };
type DraftVariant = { text: string; answers: DraftAnswer[] };

function emptyVariant(): DraftVariant {
  return {
    text: "",
    answers: [
      { text: "", correct: true, plausibility: 90 },
      { text: "", correct: false, plausibility: 75 },
      { text: "", correct: false, plausibility: 60 },
      { text: "", correct: false, plausibility: 45 },
    ],
  };
}

function QuestionEditorDialog({
  locale,
  question,
  topics,
  onClose,
  onSubmit,
  onTranslate,
  user,
}: {
  locale: Locale;
  question: AppSnapshot["questions"][number] | null;
  topics: AppSnapshot["topics"];
  onClose: () => void;
  onSubmit: DialogSubmit;
  onTranslate: (payload: Record<string, unknown>) => Promise<{ text: string; answers: string[] }>;
  user: AppSnapshot["user"];
}) {
  const t = messages[locale];
  const [topicId, setTopicId] = useState(question?.topicId ?? topics[0]?.id ?? "");
  const [difficulty, setDifficulty] = useState(question?.difficulty ?? 1);
  const initialPrimaryLanguage = question?.primaryLanguage ?? question?.variants[0]?.language ?? locale;
  const [primaryLanguage, setPrimaryLanguage] = useState<Locale>(initialPrimaryLanguage);
  const [activeLanguage, setActiveLanguage] = useState<Locale>(initialPrimaryLanguage);
  const [error, setError] = useState("");
  const [translating, setTranslating] = useState(false);
  const [variants, setVariants] = useState<Record<Locale, DraftVariant>>(() => {
    const make = (language: Locale) => {
      const variant = question?.variants.find((item) => item.language === language);
      if (!variant) return emptyVariant();
      return {
        text: variant.text,
        answers: [...variant.answers].sort((a, b) => a.position - b.position).map((answer) => ({
          text: answer.text,
          correct: answer.correct ?? false,
          plausibility: answer.plausibility,
        })),
      };
    };
    return { en: make("en"), it: make("it") };
  });
  const [startedLanguages, setStartedLanguages] = useState<Set<Locale>>(
    () => new Set(question?.variants.map((variant) => variant.language) ?? []),
  );
  const currentVariant = variants[activeLanguage];

  function updateVariant(update: (current: DraftVariant) => DraftVariant) {
    setVariants((current) => ({ ...current, [activeLanguage]: update(current[activeLanguage]) }));
    setStartedLanguages((current) => new Set(current).add(activeLanguage));
  }

  async function translateToSecondaryLanguage() {
    const source = variants[primaryLanguage];
    if (source.text.trim().length < 5 || source.answers.some((answer) => !answer.text.trim())) {
      setError(t.oneCorrect);
      return;
    }

    const targetLanguage = primaryLanguage === "en" ? "it" : "en";
    setError("");
    setTranslating(true);
    try {
      const translated = await onTranslate({
        sourceLanguage: primaryLanguage,
        targetLanguage,
        text: source.text,
        answers: source.answers.map((answer) => answer.text),
      });
      setVariants((current) => ({
        ...current,
        [targetLanguage]: {
          text: translated.text,
          answers: current[targetLanguage].answers.map((answer, index) => ({
            ...answer,
            text: translated.answers[index],
          })),
        },
      }));
      setStartedLanguages((current) => new Set(current).add(targetLanguage));
      setActiveLanguage(targetLanguage);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t.translationFailed);
    } finally {
      setTranslating(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const languagesToSave = includedQuestionLanguages(primaryLanguage, startedLanguages);
    const isComplete = (language: Locale) =>
      variants[language].text.trim().length >= 5 &&
      variants[language].answers.every((answer) => answer.text.trim()) &&
      variants[language].answers.filter((answer) => answer.correct).length === 1;
    if (!topicId || !languagesToSave.every(isComplete)) {
      setError(t.oneCorrect);
      return;
    }
    const result = await onSubmit({
      action: question ? "question.update" : "question.create",
      id: question?.id,
      topicId,
      difficulty,
      primaryLanguage,
      variants: languagesToSave.map((language) => ({ language, text: variants[language].text, answers: variants[language].answers })),
    });
    if (result) onClose();
  }

  return <DialogFrame title={question ? t.editQuestion : t.newQuestion} description={t.oneCorrect} onClose={onClose}><form onSubmit={submit}><div className="modal-content">
    {!topics.length ? <EmptyState title={t.noTopics} description={t.noTopicsForQuestions} /> : <>
      <div className="form-grid"><label className="field">{t.topicsTitle}<select required value={topicId} onChange={(event) => setTopicId(event.target.value)}>{topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.text}</option>)}</select></label><label className="field">{t.difficulty}<select value={difficulty} onChange={(event) => setDifficulty(Number(event.target.value))}>{[1, 2, 3, 4, 5].map((level) => <option key={level} value={level}>{difficultyStarText(level)}</option>)}</select></label></div>
      <label className="field">{t.primaryLanguage}<select value={primaryLanguage} onChange={(event) => { const language = event.target.value as Locale; setPrimaryLanguage(language); setActiveLanguage(language); }}>{(["en", "it"] as const).map((language) => <option key={language} value={language}>{language === "en" ? t.english : t.italian}</option>)}</select></label>
      <div className="translation-controls"><div className="language-tabs" role="tablist"><button type="button" className={activeLanguage === "en" ? "active" : ""} onClick={() => setActiveLanguage("en")}>{t.english}{primaryLanguage === "en" ? ` · ${t.primary}` : startedLanguages.has("en") ? ` · ${t.translation}` : ` · ${t.optional}`}</button><button type="button" className={activeLanguage === "it" ? "active" : ""} onClick={() => setActiveLanguage("it")}>{t.italian}{primaryLanguage === "it" ? ` · ${t.primary}` : startedLanguages.has("it") ? ` · ${t.translation}` : ` · ${t.optional}`}</button></div><button className="secondary-button translate-button" type="button" onClick={() => void translateToSecondaryLanguage()} disabled={translating || !user.llmModel || (!user.hasLlmToken && !user.llmModel.toLowerCase().startsWith("ollama/"))} title={!user.llmModel ? t.configureLlmFirst : undefined}><Languages size={14} />{translating ? t.translating : `${t.translateTo} ${primaryLanguage === "en" ? t.italian : t.english}`}</button></div>
      <p className="muted-copy">{t.questionLanguageHint}</p>
      <label className="field">{t.questionText}<textarea required={activeLanguage === primaryLanguage || startedLanguages.has(activeLanguage)} minLength={5} maxLength={500} value={currentVariant.text} onChange={(event) => updateVariant((current) => ({ ...current, text: event.target.value }))} /></label>
      <p className="section-label" style={{ marginTop: 18 }}>{t.answerText} · {t.plausibility}</p>
      {currentVariant.answers.map((answer, index) => <div className="answer-editor" key={index}><input aria-label={t.correctAnswer} type="radio" name={`correct-${activeLanguage}`} checked={answer.correct} onChange={() => updateVariant((current) => ({ ...current, answers: current.answers.map((option, optionIndex) => ({ ...option, correct: optionIndex === index })) }))} /><input type="text" required={activeLanguage === primaryLanguage || startedLanguages.has(activeLanguage)} maxLength={240} value={answer.text} placeholder={`${t.answerText} ${index + 1}`} onChange={(event) => updateVariant((current) => ({ ...current, answers: current.answers.map((option, optionIndex) => optionIndex === index ? { ...option, text: event.target.value } : option) }))} /><input aria-label={t.plausibility} type="number" min="0" max="100" value={answer.plausibility} onChange={(event) => updateVariant((current) => ({ ...current, answers: current.answers.map((option, optionIndex) => optionIndex === index ? { ...option, plausibility: Number(event.target.value) } : option) }))} /></div>)}
    </>}
    {error && <p className="error-message">{error}</p>}
  </div><footer className="modal-footer"><button className="secondary-button" type="button" onClick={onClose}>{t.cancel}</button><button className="primary-button" type="submit" disabled={!topics.length}>{t.saveQuestion}</button></footer></form></DialogFrame>;
}

function QuestionGenerationDialog({
  locale,
  topics,
  user,
  onClose,
  onGenerate,
  onSave,
}: {
  locale: Locale;
  topics: AppSnapshot["topics"];
  user: AppSnapshot["user"];
  onClose: () => void;
  onGenerate: (payload: Record<string, unknown>) => Promise<GeneratedQuestionDraft[]>;
  onSave: DialogSubmit;
}) {
  const t = messages[locale];
  const [topicId, setTopicId] = useState(topics[0]?.id ?? "");
  const [primaryLanguage, setPrimaryLanguage] = useState<Locale>(user.defaultLanguage);
  const [difficulties, setDifficulties] = useState<number[]>([]);
  const [countPerDifficulty, setCountPerDifficulty] = useState(1);
  const [targetAudience, setTargetAudience] = useState("");
  const [generatedQuestions, setGeneratedQuestions] = useState<GeneratedQuestionDraft[]>([]);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const llmConfigured = Boolean(user.llmModel && (user.hasLlmToken || user.llmModel.toLowerCase().startsWith("ollama/")));

  function toggleDifficulty(difficulty: number) {
    setGeneratedQuestions([]);
    setDifficulties((current) => current.includes(difficulty)
      ? current.filter((value) => value !== difficulty)
      : [...current, difficulty].sort((left, right) => left - right));
  }

  async function generate() {
    setError("");
    setGenerating(true);
    try {
      const questions = await onGenerate({
        topicId,
        primaryLanguage,
        difficulties,
        countPerDifficulty,
        targetAudience: targetAudience.trim() || undefined,
      });
      setGeneratedQuestions(questions);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t.generationFailed);
    } finally {
      setGenerating(false);
    }
  }

  async function saveGenerated() {
    setError("");
    setSaving(true);
    try {
      const result = await onSave({
        action: "question.batchCreate",
        topicId,
        questions: generatedQuestions.map((question) => ({
          topicId,
          difficulty: question.difficulty,
          primaryLanguage,
          variants: [{
            language: primaryLanguage,
            text: question.text,
            answers: question.answers.map((answer, index) => ({
              ...answer,
              plausibility: [90, 75, 60, 45][index],
            })),
          }],
        })),
      });
      if (result) onClose();
      else setError(t.generationFailed);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t.generationFailed);
    } finally {
      setSaving(false);
    }
  }

  return <DialogFrame title={t.generateQuestionsTitle} description={t.generateQuestionsDescription} onClose={onClose}>
    <div className="modal-content generated-question-content">
      <div className="form-grid">
        <label className="field"><span>{t.topicsTitle}</span><select value={topicId} onChange={(event) => { setTopicId(event.target.value); setGeneratedQuestions([]); }} disabled={!topics.length || generating || saving}>{topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.text}</option>)}</select></label>
        <label className="field"><span>{t.primaryLanguage}</span><select value={primaryLanguage} onChange={(event) => { setPrimaryLanguage(event.target.value as Locale); setGeneratedQuestions([]); }} disabled={generating || saving}><option value="en">{t.english}</option><option value="it">{t.italian}</option></select></label>
      </div>
      <fieldset className="difficulty-picker" disabled={generating || saving}><legend>{t.difficulties}</legend><div className="difficulty-options">{[1, 2, 3, 4, 5].map((difficulty) => <label className="difficulty-option" key={difficulty}><input type="checkbox" checked={difficulties.includes(difficulty)} onChange={() => toggleDifficulty(difficulty)} /><DifficultyStars difficulty={difficulty} size={11} /></label>)}</div></fieldset>
      <label className="field"><span>{t.countPerDifficulty}</span><input type="number" min={1} max={10} value={countPerDifficulty} onChange={(event) => { setCountPerDifficulty(Number(event.target.value)); setGeneratedQuestions([]); }} disabled={generating || saving} /></label>
      <label className="field"><span>{t.targetAudience} <span className="muted-copy">({t.optional})</span></span><textarea maxLength={240} value={targetAudience} onChange={(event) => { setTargetAudience(event.target.value); setGeneratedQuestions([]); }} placeholder={t.targetAudienceHint} disabled={generating || saving} /></label>
      {!llmConfigured && <p className="muted-copy">{t.configureLlmFirst}</p>}
      {generatedQuestions.length > 0 && <section className="generated-question-results"><p className="muted-copy">{t.generatedQuestionCount.replace("{count}", String(generatedQuestions.length))}</p><div className="generated-question-list">{generatedQuestions.map((question, index) => <article className="generated-question-card" key={`${question.difficulty}-${index}`}><div className="generated-question-heading"><strong>{t.difficulty} · <DifficultyStars difficulty={question.difficulty} /></strong><span>{index + 1}</span></div><p>{question.text}</p><ol>{question.answers.map((answer, answerIndex) => <li className={answer.correct ? "correct" : ""} key={answerIndex}>{answer.text}</li>)}</ol></article>)}</div></section>}
      {error && <p className="error-message" role="alert">{error}</p>}
    </div>
    <footer className="modal-footer"><button className="secondary-button" type="button" onClick={onClose}>{t.cancel}</button><button className="secondary-button" type="button" onClick={() => void generate()} disabled={!topicId || !difficulties.length || !llmConfigured || generating || saving}>{generating ? t.generating : t.generate}</button>{generatedQuestions.length > 0 && <button className="primary-button" type="button" onClick={() => void saveGenerated()} disabled={saving || generating}>{saving ? t.saving : t.saveGeneratedQuestions.replace("{count}", String(generatedQuestions.length))}</button>}</footer>
  </DialogFrame>;
}

function TopicEditorDialog({
  locale,
  topic,
  onClose,
  onSubmit,
}: {
  locale: Locale;
  topic: AppSnapshot["topics"][number] | null;
  onClose: () => void;
  onSubmit: DialogSubmit;
}) {
  const t = messages[locale];
  const [name, setName] = useState(topic?.text ?? "");
  const [image, setImage] = useState(topic?.image ?? "");
  const [error, setError] = useState("");
  return <DialogFrame title={topic ? t.topicsTitle : t.newTopic} description={t.topicsDescription} onClose={onClose}><form onSubmit={async (event) => { event.preventDefault(); const result = await onSubmit({ action: topic ? "topic.update" : "topic.create", id: topic?.id, text: name, image }); if (result) onClose(); else setError(t.networkError); }}><div className="modal-content form-stack"><label className="field">{t.topicName}<input required minLength={2} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} /></label><label className="field">{t.imageUrl}<input type="url" value={image} onChange={(event) => setImage(event.target.value)} placeholder="https://example.com/image.jpg" /></label>{error && <p className="error-message">{error}</p>}</div><footer className="modal-footer"><button className="secondary-button" type="button" onClick={onClose}>{t.cancel}</button><button className="primary-button" type="submit">{t.saveTopic}</button></footer></form></DialogFrame>;
}

function PlayerEditorDialog({
  locale,
  player,
  onClose,
  onSubmit,
}: {
  locale: Locale;
  player: AppSnapshot["users"][number];
  onClose: () => void;
  onSubmit: DialogSubmit;
}) {
  const t = messages[locale];
  const [username, setUsername] = useState(player.username);
  const [avatar, setAvatar] = useState(player.avatar ?? "");
  const [role, setRole] = useState(player.role);
  const [error, setError] = useState("");
  return <DialogFrame title={t.playersTitle} description={player.username} onClose={onClose}><form onSubmit={async (event) => { event.preventDefault(); const result = await onSubmit({ action: "player.update", id: player.id, username, avatar, role }); if (result) onClose(); else setError(t.networkError); }}><div className="modal-content form-stack"><label className="field">{t.username}<input required minLength={3} maxLength={24} value={username} onChange={(event) => setUsername(event.target.value)} /></label><label className="field">{t.avatarUrl}<input type="url" value={avatar} onChange={(event) => setAvatar(event.target.value)} placeholder="https://example.com/avatar.jpg" /></label><label className="field">{t.roleAccess}<select value={role} onChange={(event) => setRole(event.target.value as typeof role)}><option value="admin">{t.admin}</option><option value="editor">{t.editor}</option><option value="player">{t.player}</option></select></label>{error && <p className="error-message">{error}</p>}</div><footer className="modal-footer"><button className="secondary-button" type="button" onClick={onClose}>{t.cancel}</button><button className="primary-button" type="submit">{t.savePlayer}</button></footer></form></DialogFrame>;
}

function difficultyStarText(difficulty: number) {
  const clamped = Math.max(0, Math.min(5, Math.round(difficulty)));
  return "★".repeat(clamped) + "☆".repeat(5 - clamped);
}

function DifficultyStars({ difficulty, size = 12 }: { difficulty: number; size?: number }) {
  return (
    <span className="difficulty-stars" aria-label={`${difficulty} / 5`} title={`${difficulty} / 5`}>
      {[1, 2, 3, 4, 5].map((level) => (
        <Star
          key={level}
          size={size}
          className={level <= difficulty ? "star-filled" : "star-empty"}
          fill={level <= difficulty ? "currentColor" : "none"}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}
