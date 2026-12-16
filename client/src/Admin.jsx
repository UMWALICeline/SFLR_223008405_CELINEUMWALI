import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, NavLink, useLocation } from 'react-router-dom';
import { Activity, ArrowRight, CalendarDays, Check, ChevronRight, CircleAlert, ClipboardList, Flag, LayoutDashboard, Pencil, Plus, Shield, Trash2, Trophy, Users, X } from 'lucide-react';
import { useAuth } from './auth.jsx';
import { api, errorMessage } from './api.js';

const adminSections = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/seasons', label: 'Seasons', icon: CalendarDays },
  { to: '/admin/teams', label: 'Teams', icon: Flag },
  { to: '/admin/fixtures', label: 'Fixtures', icon: ClipboardList },
  { to: '/admin/results', label: 'Enter results', icon: Activity }
];

export default function AdminWorkspace() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user || user.role !== 'admin') return <Navigate to="/" replace state={{ denied: true }} />;

  const activeSection = adminSections.find((section) => section.end ? location.pathname === section.to : location.pathname.startsWith(section.to));
  return (
    <div className="admin-workspace">
      <aside className="admin-sidebar">
        <div className="admin-side-title"><span className="admin-side-mark"><Shield size={17} /></span><div><b>League office</b><small>CONTROL ROOM</small></div></div>
        <nav className="admin-side-nav" aria-label="Admin sections">
          {adminSections.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `admin-side-link ${isActive ? 'active' : ''}`}><Icon size={17} /><span>{label}</span>{location.pathname === to && <ChevronRight className="side-chevron" size={15} />}</NavLink>)}
        </nav>
        <div className="admin-side-bottom"><span className="admin-avatar">{user.name.slice(0, 1).toUpperCase()}</span><div><b>{user.name}</b><small>Administrator</small></div></div>
      </aside>
      <section className="admin-main">
        <div className="admin-topbar"><div><span className="admin-breadcrumb">League office</span><ChevronRight size={13} /><span>{activeSection?.label || 'Dashboard'}</span></div><Link to="/" className="admin-public-link">View public site <ArrowRight size={14} /></Link></div>
        <div className="admin-page-body">
          {location.pathname === '/admin' && <DashboardPage />}
          {location.pathname === '/admin/seasons' && <SeasonsPage />}
          {location.pathname === '/admin/teams' && <TeamsPage />}
          {location.pathname === '/admin/fixtures' && <FixturesPage />}
          {location.pathname === '/admin/results' && <ResultsPage />}
        </div>
      </section>
    </div>
  );
}

function AdminHeader({ eyebrow, title, description, action }) {
  return <div className="admin-page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

function AdminNotice({ notice, onDismiss }) {
  if (!notice) return null;
  return <div className={`admin-notice ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>{notice.type === 'error' ? <CircleAlert size={17} /> : <Check size={17} />}<span>{notice.message}</span>{onDismiss && <button className="icon-button" type="button" aria-label="Dismiss message" onClick={onDismiss}><X size={15} /></button>}</div>;
}

function useNotice() {
  const [notice, setNotice] = useState(null);
  function showSuccess(message) { setNotice({ type: 'success', message }); }
  function showError(error) { setNotice({ type: 'error', message: errorMessage(error) }); }
  return { notice, setNotice, showSuccess, showError };
}

function AdminLoading() {
  return <div className="admin-loading" role="status"><span className="loader" />Loading league data</div>;
}

function AdminPagination({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;
  return <nav className="admin-pagination" aria-label="Admin list pagination"><span>{pagination.total} records · page {pagination.page} of {pagination.totalPages}</span><div><button type="button" aria-label="Previous page" disabled={pagination.page <= 1} onClick={() => onPageChange(pagination.page - 1)}>Previous</button><button type="button" aria-label="Next page" disabled={pagination.page >= pagination.totalPages} onClick={() => onPageChange(pagination.page + 1)}>Next</button></div></nav>;
}

function AdminError({ message, retry }) {
  return <div className="admin-empty admin-empty-error" role="alert"><CircleAlert size={20} /><span>{message}</span>{retry && <button className="text-button" type="button" onClick={retry}>Try again</button>}</div>;
}

function AdminDialog({ title, onClose, onSubmit, busy, children, submitLabel = 'Save changes' }) {
  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="admin-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <header><div><p className="eyebrow">LEAGUE OFFICE</p><h2 id="dialog-title">{title}</h2></div><button type="button" className="icon-button dialog-close" aria-label="Close dialog" onClick={onClose} disabled={busy}><X size={19} /></button></header>
        <form onSubmit={onSubmit}><div className="dialog-fields">{children}</div><footer><button type="button" className="button button-outline" onClick={onClose} disabled={busy}>Cancel</button><button type="submit" className="button button-lime" disabled={busy}>{busy ? 'Saving…' : submitLabel}<Check size={15} /></button></footer></form>
      </section>
    </div>
  );
}

function Field({ label, children, hint }) {
  return <label className="admin-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function dateInputValue(value) {
  if (!value) return '';
  return new Date(value).toISOString().slice(0, 10);
}

function dateTimeInputValue(value) {
  if (!value) return '';
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function DashboardPage() {
  const [data, setData] = useState({ teams: [], seasons: [], matches: [], standings: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.get('/teams'), api.get('/seasons'), api.get('/matches'), api.get('/standings').catch((requestError) => requestError.response?.status === 404 ? { data: { standings: [] } } : Promise.reject(requestError))])
      .then(([teams, seasons, matches, standings]) => { if (active) setData({ teams: teams.data.teams, seasons: seasons.data.seasons, matches: matches.data.matches, standings: standings.data.standings }); })
      .catch((requestError) => { if (active) setError(errorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);

  const nextMatch = useMemo(() => data.matches.filter((match) => match.status === 'scheduled').sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff))[0], [data.matches]);
  const latestResult = useMemo(() => data.matches.filter((match) => match.status === 'played').sort((a, b) => new Date(b.kickoff) - new Date(a.kickoff))[0], [data.matches]);
  const playedCount = data.matches.filter((match) => match.status === 'played').length;

  return <>
    <AdminHeader eyebrow="OPERATIONS OVERVIEW" title="Dashboard" description="Your league at a glance. Changes here update the public match centre." />
    {error ? <AdminError message={error} retry={() => setReload((value) => value + 1)} /> : loading ? <AdminLoading /> : <>
      <div className="admin-stats-grid">
        <StatTile label="Active seasons" value={data.seasons.length} icon={CalendarDays} tone="lime" />
        <StatTile label="Registered clubs" value={data.teams.length} icon={Flag} tone="blue" />
        <StatTile label="Matches played" value={playedCount} icon={Activity} tone="gold" />
        <StatTile label="Scheduled" value={data.matches.filter((match) => match.status === 'scheduled').length} icon={ClipboardList} tone="rose" />
      </div>
      <div className="admin-dashboard-columns">
        <section className="admin-panel"><div className="admin-panel-heading"><div><p className="eyebrow">UP NEXT</p><h2>Next fixture</h2></div><Link to="/admin/fixtures" className="admin-inline-link">Manage <ArrowRight size={14} /></Link></div>
          {nextMatch ? <AdminMatchSummary match={nextMatch} /> : <div className="admin-empty"><CalendarDays size={20} /><span>No scheduled fixtures yet.</span></div>}
        </section>
        <section className="admin-panel"><div className="admin-panel-heading"><div><p className="eyebrow">RECENTLY UPDATED</p><h2>Latest result</h2></div><Link to="/admin/results" className="admin-inline-link">Results <ArrowRight size={14} /></Link></div>
          {latestResult ? <AdminMatchSummary match={latestResult} /> : <div className="admin-empty"><Trophy size={20} /><span>No results entered yet.</span></div>}
        </section>
      </div>
      <section className="admin-panel quick-actions"><div className="admin-panel-heading"><div><p className="eyebrow">QUICK ACCESS</p><h2>League setup</h2></div></div><div className="quick-action-list">{adminSections.slice(1).map(({ to, label, icon: Icon }) => <Link key={to} to={to}><span><Icon size={17} /></span><b>{label}</b><ArrowRight size={15} /></Link>)}</div></section>
    </>}
  </>;
}

function StatTile({ label, value, icon: Icon, tone }) {
  return <article className={`admin-stat-tile tone-${tone}`}><span className="stat-icon"><Icon size={18} /></span><span className="stat-value">{value.toString().padStart(2, '0')}</span><span className="stat-label">{label}</span></article>;
}

function AdminMatchSummary({ match }) {
  return <div className="admin-match-summary"><div><span>{match.homeTeam?.shortName}</span><b>{match.status === 'played' ? match.homeScore : '—'}</b></div><span className="summary-separator">:</span><div><b>{match.status === 'played' ? match.awayScore : '—'}</b><span>{match.awayTeam?.shortName}</span></div><small>{new Date(match.kickoff).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></div>;
}

function SeasonsPage() {
  const [seasons, setSeasons] = useState([]);
  const [teams, setTeams] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const { notice, setNotice, showSuccess, showError } = useNotice();

  async function load() {
    setLoading(true); setLoadError('');
    try {
      const [seasonResponse, teamResponse] = await Promise.all([api.get('/seasons', { params: { page } }), api.get('/teams')]);
      setSeasons(seasonResponse.data.seasons); setPagination(seasonResponse.data.pagination); setTeams(teamResponse.data.teams);
    } catch (error) { setLoadError(errorMessage(error)); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [reload, page]);

  async function saveSeason(event) {
    event.preventDefault(); setBusy(true); setNotice(null);
    const form = event.currentTarget;
    const values = new FormData(form);
    const body = { name: values.get('name'), startDate: values.get('startDate'), endDate: values.get('endDate'), teams: values.getAll('teams') };
    try {
      if (editing?._id) await api.put(`/seasons/${editing._id}`, body); else await api.post('/seasons', body);
      setEditing(null); setPage(1); showSuccess(editing?._id ? 'Season updated.' : 'Season created.'); setReload((value) => value + 1);
    } catch (error) { showError(error); }
    finally { setBusy(false); }
  }

  async function deleteSeason(season) {
    if (!window.confirm(`Delete ${season.name}? Seasons with matches must have their matches deleted first.`)) return;
    setNotice(null);
    try { await api.delete(`/seasons/${season._id}`); setPage(1); showSuccess('Season deleted.'); setReload((value) => value + 1); }
    catch (error) { showError(error); }
  }

  return <>
    <AdminHeader eyebrow="COMPETITION SETUP" title="Manage seasons" description="Create a season and decide which clubs are competing." action={<button className="button button-lime" type="button" onClick={() => setEditing({})}><Plus size={16} />New season</button>} />
    <AdminNotice notice={notice} onDismiss={() => setNotice(null)} />
    {loading ? <AdminLoading /> : loadError ? <AdminError message={loadError} retry={() => setReload((value) => value + 1)} /> : seasons.length ? <><div className="admin-record-list">{seasons.map((season) => <article className="admin-record" key={season._id}><div className="record-icon season-icon"><CalendarDays size={19} /></div><div className="record-info"><h2>{season.name}</h2><p>{formatDate(season.startDate)} – {formatDate(season.endDate)} <span className="record-separator">·</span> {season.teams?.length || 0} clubs</p><div className="record-team-chips">{season.teams?.slice(0, 6).map((team) => <span key={team._id}>{team.shortName}</span>)}{season.teams?.length > 6 && <span>+{season.teams.length - 6}</span>}</div></div><div className="record-actions"><button className="icon-button action-edit" type="button" aria-label={`Edit ${season.name}`} onClick={() => setEditing(season)}><Pencil size={16} /></button><button className="icon-button action-delete" type="button" aria-label={`Delete ${season.name}`} onClick={() => deleteSeason(season)}><Trash2 size={16} /></button></div></article>)}</div><AdminPagination pagination={pagination} onPageChange={setPage} /></> : <AdminEmpty title="No seasons created" message="Create the competition season before scheduling fixtures." />}
    {editing && <AdminDialog title={editing._id ? 'Edit season' : 'Create season'} onClose={() => setEditing(null)} onSubmit={saveSeason} busy={busy} submitLabel={editing._id ? 'Save season' : 'Create season'}>
      <Field label="Season name"><input name="name" required maxLength="100" defaultValue={editing.name || ''} placeholder="2026/27 Premier Division" /></Field>
      <div className="admin-field-row"><Field label="Start date"><input name="startDate" type="date" required defaultValue={dateInputValue(editing.startDate) || '2026-08-08'} /></Field><Field label="End date"><input name="endDate" type="date" required defaultValue={dateInputValue(editing.endDate) || '2027-05-16'} /></Field></div>
      <fieldset className="admin-field team-select-field"><legend>Participating clubs</legend>{teams.length ? <div className="team-checkbox-grid">{teams.map((team) => <label key={team._id}><input type="checkbox" name="teams" value={team._id} defaultChecked={editing.teams?.some((selected) => selected._id === team._id)} /><span>{team.name}</span></label>)}</div> : <p className="field-hint">Create clubs before adding teams to this season.</p>}</fieldset>
    </AdminDialog>}
  </>;
}

function formatDate(value) {
  return new Date(value).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}

function AdminEmpty({ title, message }) {
  return <div className="admin-empty admin-empty-large"><span><ClipboardList size={20} /></span><h2>{title}</h2><p>{message}</p></div>;
}

function TeamsPage() {
  const [teams, setTeams] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const { notice, setNotice, showSuccess, showError } = useNotice();

  useEffect(() => {
    let active = true; setLoading(true); setLoadError('');
    api.get('/teams', { params: { page } }).then(({ data }) => { if (active) { setTeams(data.teams); setPagination(data.pagination); } })
      .catch((error) => { if (active) setLoadError(errorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload, page]);

  async function saveTeam(event) {
    event.preventDefault(); setBusy(true); setNotice(null);
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const body = { name: values.name, shortName: values.shortName, homeVenue: values.homeVenue, logoUrl: values.logoUrl };
    try {
      if (editing?._id) await api.put(`/teams/${editing._id}`, body); else await api.post('/teams', body);
      setEditing(null); setPage(1); showSuccess(editing?._id ? 'Club updated.' : 'Club created.'); setReload((value) => value + 1);
    } catch (error) { showError(error); }
    finally { setBusy(false); }
  }

  async function deleteTeam(team) {
    if (!window.confirm(`Delete ${team.name}? A club with matches cannot be deleted.`)) return;
    setNotice(null);
    try { await api.delete(`/teams/${team._id}`); setPage(1); showSuccess('Club deleted.'); setReload((value) => value + 1); }
    catch (error) { showError(error); }
  }

  return <>
    <AdminHeader eyebrow="CLUB DIRECTORY" title="Manage teams" description="Maintain club names, badges and home grounds." action={<button className="button button-lime" type="button" onClick={() => setEditing({})}><Plus size={16} />Add club</button>} />
    <AdminNotice notice={notice} onDismiss={() => setNotice(null)} />
    {loading ? <AdminLoading /> : loadError ? <AdminError message={loadError} retry={() => setReload((value) => value + 1)} /> : teams.length ? <><div className="admin-team-grid">{teams.map((team) => <article className="admin-team-row" key={team._id}><span className="admin-team-mark">{team.logoUrl ? <img src={team.logoUrl} alt="" /> : team.shortName}</span><div className="admin-team-info"><h2>{team.name}</h2><p>{team.homeVenue}</p></div><span className="team-code">{team.shortName}</span><div className="record-actions"><button className="icon-button action-edit" type="button" aria-label={`Edit ${team.name}`} onClick={() => setEditing(team)}><Pencil size={16} /></button><button className="icon-button action-delete" type="button" aria-label={`Delete ${team.name}`} onClick={() => deleteTeam(team)}><Trash2 size={16} /></button></div></article>)}</div><AdminPagination pagination={pagination} onPageChange={setPage} /></> : <AdminEmpty title="No clubs yet" message="Add clubs before creating a season or scheduling matches." />}
    {editing && <AdminDialog title={editing._id ? 'Edit club' : 'Add club'} onClose={() => setEditing(null)} onSubmit={saveTeam} busy={busy} submitLabel={editing._id ? 'Save club' : 'Add club'}>
      <Field label="Club name"><input name="name" required maxLength="100" defaultValue={editing.name || ''} placeholder="Northwood FC" /></Field>
      <div className="admin-field-row"><Field label="Short name"><input name="shortName" required maxLength="10" defaultValue={editing.shortName || ''} placeholder="NFC" /></Field><Field label="Home venue"><input name="homeVenue" required maxLength="150" defaultValue={editing.homeVenue || ''} placeholder="Northwood Stadium" /></Field></div>
      <Field label="Badge URL" hint="Optional. Use an HTTP or HTTPS image URL."><input name="logoUrl" type="url" defaultValue={editing.logoUrl || ''} placeholder="https://example.com/badge.png" /></Field>
    </AdminDialog>}
  </>;
}

function FixturesPage() {
  const [matches, setMatches] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [seasons, setSeasons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const { notice, setNotice, showSuccess, showError } = useNotice();

  useEffect(() => {
    let active = true; setLoading(true); setLoadError('');
    Promise.all([api.get('/matches', { params: { status: 'scheduled,postponed', page } }), api.get('/seasons')]).then(([matchResponse, seasonResponse]) => {
      if (active) { setMatches(matchResponse.data.matches); setPagination(matchResponse.data.pagination); setSeasons(seasonResponse.data.seasons); }
    }).catch((error) => { if (active) setLoadError(errorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload, page]);

  async function saveMatch(event) {
    event.preventDefault(); setBusy(true); setNotice(null);
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const body = { season: values.season, homeTeam: values.homeTeam, awayTeam: values.awayTeam, kickoff: new Date(values.kickoff).toISOString(), venue: values.venue, status: values.status };
    try {
      if (editing?._id) await api.put(`/matches/${editing._id}`, body); else await api.post('/matches', body);
      setEditing(null); setPage(1); showSuccess(editing?._id ? 'Fixture updated.' : 'Fixture scheduled.'); setReload((value) => value + 1);
    } catch (error) { showError(error); }
    finally { setBusy(false); }
  }

  async function deleteMatch(match) {
    if (!window.confirm(`Delete ${match.homeTeam?.name} v ${match.awayTeam?.name}?`)) return;
    setNotice(null);
    try { await api.delete(`/matches/${match._id}`); setPage(1); showSuccess('Fixture deleted.'); setReload((value) => value + 1); }
    catch (error) { showError(error); }
  }

  return <>
    <AdminHeader eyebrow="MATCH SCHEDULING" title="Manage fixtures" description="Schedule, reschedule or postpone a match. Scores are managed separately." action={<button className="button button-lime" type="button" onClick={() => setEditing({ status: 'scheduled' })} disabled={!seasons.length}><Plus size={16} />New fixture</button>} />
    <AdminNotice notice={notice} onDismiss={() => setNotice(null)} />
    {!seasons.length && !loading && <div className="admin-notice info"><CircleAlert size={17} /><span>Create a season and add its clubs before scheduling fixtures.</span><Link to="/admin/seasons">Manage seasons <ArrowRight size={14} /></Link></div>}
    {loading ? <AdminLoading /> : loadError ? <AdminError message={loadError} retry={() => setReload((value) => value + 1)} /> : matches.length ? <><div className="admin-fixture-list">{matches.map((match) => <article className="admin-fixture-row" key={match._id}><div className="admin-fixture-date"><b>{new Date(match.kickoff).toLocaleDateString([], { day: '2-digit' })}</b><span>{new Date(match.kickoff).toLocaleDateString([], { month: 'short' }).toUpperCase()}</span><small>{new Date(match.kickoff).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></div><div className="admin-fixture-teams"><b>{match.homeTeam?.name}</b><span>v</span><b>{match.awayTeam?.name}</b><small>{match.venue} <span>·</span> {match.season?.name}</small></div><span className={`admin-status ${match.status}`}>{match.status}</span><div className="record-actions"><button className="icon-button action-edit" type="button" aria-label="Edit fixture" onClick={() => setEditing(match)}><Pencil size={16} /></button><button className="icon-button action-delete" type="button" aria-label="Delete fixture" onClick={() => deleteMatch(match)}><Trash2 size={16} /></button></div></article>)}</div><AdminPagination pagination={pagination} onPageChange={setPage} /></> : !seasons.length ? null : <AdminEmpty title="No fixtures scheduled" message="Create a fixture to publish it on the public schedule." />}
    {editing && <FixtureDialog editing={editing} seasons={seasons} onClose={() => setEditing(null)} onSubmit={saveMatch} busy={busy} />}
  </>;
}

function FixtureDialog({ editing, seasons, onClose, onSubmit, busy }) {
  const initialSeason = seasons.find((season) => season._id === (editing.season?._id || editing.season)) || seasons[0];
  const [seasonId, setSeasonId] = useState(initialSeason?._id || '');
  const activeSeason = seasons.find((season) => season._id === seasonId);
  const availableTeams = activeSeason?.teams || [];
  const homeTeam = editing.homeTeam?._id || editing.homeTeam || '';
  const awayTeam = editing.awayTeam?._id || editing.awayTeam || '';
  const kickoff = dateTimeInputValue(editing.kickoff);
  return <AdminDialog title={editing._id ? 'Edit fixture' : 'Schedule fixture'} onClose={onClose} onSubmit={onSubmit} busy={busy} submitLabel={editing._id ? 'Save fixture' : 'Schedule match'}>
    <Field label="Season"><select name="season" required value={seasonId} onChange={(event) => setSeasonId(event.target.value)}>{seasons.map((season) => <option value={season._id} key={season._id}>{season.name}</option>)}</select></Field>
    <div className="admin-field-row"><Field label="Home club"><select name="homeTeam" required defaultValue={homeTeam}>{availableTeams.map((team) => <option value={team._id} key={team._id}>{team.name}</option>)}</select></Field><Field label="Away club"><select name="awayTeam" required defaultValue={awayTeam}>{availableTeams.map((team) => <option value={team._id} key={team._id}>{team.name}</option>)}</select></Field></div>
    <div className="admin-field-row"><Field label="Kick-off"><input name="kickoff" type="datetime-local" required defaultValue={kickoff} /></Field><Field label="Status"><select name="status" defaultValue={editing.status === 'postponed' ? 'postponed' : 'scheduled'}><option value="scheduled">Scheduled</option><option value="postponed">Postponed</option></select></Field></div>
    <Field label="Venue"><input name="venue" required maxLength="150" defaultValue={editing.venue || ''} placeholder="Home ground" /></Field>
    {!availableTeams.length && <p className="field-hint">This season has no participating clubs. Edit the season to add teams first.</p>}
  </AdminDialog>;
}

function ResultsPage() {
  const [matches, setMatches] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const [pending, setPending] = useState('');
  const [scores, setScores] = useState({});
  const { notice, setNotice, showSuccess, showError } = useNotice();

  useEffect(() => {
    let active = true; setLoading(true); setLoadError('');
    api.get('/matches', { params: { page } }).then(({ data }) => {
      if (!active) return;
      setMatches(data.matches);
      setPagination(data.pagination);
      setScores(Object.fromEntries(data.matches.map((match) => [match._id, { homeScore: match.homeScore ?? '', awayScore: match.awayScore ?? '' }])));
    }).catch((error) => { if (active) setLoadError(errorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload, page]);

  function updateScore(matchId, field, value) {
    setScores((current) => ({ ...current, [matchId]: { ...current[matchId], [field]: value } }));
  }

  async function saveResult(match) {
    const score = scores[match._id];
    if (score.homeScore === '' || score.awayScore === '') {
      showError({ response: { data: { error: 'Enter both scores before saving the result.' } } });
      return;
    }
    setPending(match._id); setNotice(null);
    try {
      await api.put(`/matches/${match._id}`, { homeScore: Number(score.homeScore), awayScore: Number(score.awayScore), status: 'played' });
      showSuccess(`Result saved: ${match.homeTeam?.shortName} ${score.homeScore}–${score.awayScore} ${match.awayTeam?.shortName}.`);
      setReload((value) => value + 1);
    } catch (error) { showError(error); }
    finally { setPending(''); }
  }

  return <>
    <AdminHeader eyebrow="SCORE CENTRE" title="Enter results" description="Record a final score or correct a result. The public table recalculates automatically." />
    <AdminNotice notice={notice} onDismiss={() => setNotice(null)} />
    {loading ? <AdminLoading /> : loadError ? <AdminError message={loadError} retry={() => setReload((value) => value + 1)} /> : matches.length ? <><div className="result-entry-list">{matches.map((match) => <article className="result-entry" key={match._id}><div className="result-entry-info"><span className={`admin-status ${match.status}`}>{match.status}</span><h2>{match.homeTeam?.name} <span>vs</span> {match.awayTeam?.name}</h2><p>{new Date(match.kickoff).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} <span>·</span> {match.venue}</p></div><div className="result-entry-form"><label><span className="sr-only">{match.homeTeam?.name} score</span><input type="number" min="0" step="1" inputMode="numeric" value={scores[match._id]?.homeScore ?? ''} onChange={(event) => updateScore(match._id, 'homeScore', event.target.value)} /></label><span>–</span><label><span className="sr-only">{match.awayTeam?.name} score</span><input type="number" min="0" step="1" inputMode="numeric" value={scores[match._id]?.awayScore ?? ''} onChange={(event) => updateScore(match._id, 'awayScore', event.target.value)} /></label><button className="button button-navy" type="button" onClick={() => saveResult(match)} disabled={pending === match._id}>{pending === match._id ? 'Saving…' : match.status === 'played' ? 'Correct result' : 'Save result'}</button></div></article>)}</div><AdminPagination pagination={pagination} onPageChange={setPage} /></> : <AdminEmpty title="No matches to score" message="Schedule a fixture first. It will appear here ready for its final score." />}
  </>;
}
