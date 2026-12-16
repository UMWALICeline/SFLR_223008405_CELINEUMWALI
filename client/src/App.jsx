import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowDownRight, ArrowRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Clock3, Menu, ShieldCheck, Star, Trophy, X } from 'lucide-react';
import { useAuth } from './auth.jsx';
import { api, errorMessage } from './api.js';
import AdminWorkspace from './Admin.jsx';

const navItems = [
  { to: '/', label: 'Overview', end: true },
  { to: '/fixtures', label: 'Fixtures' },
  { to: '/results', label: 'Results' },
  { to: '/standings', label: 'Standings' }
];

function Layout() {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const visibleNavItems = user?.role === 'admin'
    ? [...navItems, { to: '/admin', label: 'Admin' }]
    : navItems;

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/" onClick={closeMenu} aria-label="Sports League home">
            <span className="brand-mark"><Trophy size={18} strokeWidth={2.5} /></span>
            <span className="brand-type">SPORTS<span>LEAGUE</span></span>
          </Link>
          <button className="menu-toggle icon-button" type="button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
          <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main navigation">
            {visibleNavItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} onClick={closeMenu} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="header-account">
            {user ? (
              <>
                <span className="account-name"><span className="online-dot" />{user.name}</span>
                <button className="text-button" type="button" onClick={signOut}>Sign out</button>
              </>
            ) : (
              <>
                <Link className="text-button login-link" to="/login">Log in</Link>
                <Link className="button button-lime button-small" to="/register">Join league <ArrowRight size={15} /></Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="main-content"><Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/fixtures" element={<MatchListPage mode="scheduled" />} />
        <Route path="/results" element={<MatchListPage mode="played" />} />
        <Route path="/standings" element={<StandingsPage />} />
        <Route path="/teams/:id" element={<TeamPage />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/admin/*" element={<AdminWorkspace />} />
        <Route path="*" element={<NotFound />} />
      </Routes></main>
      <footer className="site-footer">
        <div><span className="brand-type">SPORTS<span>LEAGUE</span></span><span className="footer-copy">The home of every matchday.</span></div>
        <span className="footer-season">Season 2026 / 27 <span className="footer-dot" /> Official league hub</span>
      </footer>
    </div>
  );
}

function PageHeading({ eyebrow, title, description, aside }) {
  return (
    <div className="page-heading">
      <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{description && <p className="page-description">{description}</p>}</div>
      {aside && <div className="heading-aside">{aside}</div>}
    </div>
  );
}

function LoadingState({ label = 'Loading league data' }) {
  return <div className="state-panel" role="status"><span className="loader" /><span>{label}</span></div>;
}

function ErrorState({ message, onRetry }) {
  return <div className="state-panel state-error" role="alert"><CircleAlert size={20} /><span>{message}</span>{onRetry && <button className="text-button" type="button" onClick={onRetry}>Try again</button>}</div>;
}

function EmptyState({ title, message }) {
  return <div className="empty-state"><span className="empty-icon"><CalendarDays size={21} /></span><h3>{title}</h3><p>{message}</p></div>;
}

function PaginationControls({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;
  const firstItem = (pagination.page - 1) * pagination.limit + 1;
  const lastItem = Math.min(pagination.page * pagination.limit, pagination.total);
  return (
    <nav className="pagination-controls" aria-label="Pagination">
      <span>Showing {firstItem}–{lastItem} of {pagination.total}</span>
      <div>
        <button type="button" aria-label="Previous page" disabled={pagination.page <= 1} onClick={() => onPageChange(pagination.page - 1)}><ChevronLeft size={16} />Previous</button>
        <span>Page {pagination.page} of {pagination.totalPages}</span>
        <button type="button" aria-label="Next page" disabled={pagination.page >= pagination.totalPages} onClick={() => onPageChange(pagination.page + 1)}>Next<ChevronRight size={16} /></button>
      </div>
    </nav>
  );
}

function TeamMark({ team, size = 'regular' }) {
  const [failed, setFailed] = useState(false);
  const initials = team?.shortName || team?.name?.slice(0, 3) || 'FC';
  return (
    <span className={`team-mark team-mark-${size}`}>
      {team?.logoUrl && !failed ? <img src={team.logoUrl} alt="" onError={() => setFailed(true)} /> : <span>{initials}</span>}
    </span>
  );
}

function MatchCard({ match }) {
  const isPlayed = match.status === 'played';
  const isPostponed = match.status === 'postponed';
  const date = new Date(match.kickoff);
  return (
    <article className="match-card">
      <div className="match-main">
        <div className="match-teams">
          {[['home', match.homeTeam], ['away', match.awayTeam]].map(([side, team]) => (
            <Link to={`/teams/${team?._id}`} className={`match-team ${side}`} key={side}>
              <TeamMark team={team} />
              <span>{team?.name || 'Club'}</span>
            </Link>
          ))}
        </div>
        <div className={`match-score ${isPlayed ? 'is-score' : ''}`}>
          {isPlayed ? <><b>{match.homeScore}</b><span>:</span><b>{match.awayScore}</b></> : isPostponed ? <span className="score-status">PST</span> : <span className="kickoff-time">{date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
        </div>
      </div>
      <div className="match-meta">
        <span><CalendarDays size={13} />{date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}</span>
        <span><span className="venue-pin" />{match.venue}</span>
        <span className={`status-label ${match.status}`}>{match.status}</span>
      </div>
    </article>
  );
}

function HomePage() {
  const [data, setData] = useState({ upcoming: [], results: [], table: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      api.get('/matches', { params: { status: 'scheduled' } }),
      api.get('/matches', { params: { status: 'played' } }),
      api.get('/standings').catch((requestError) => {
        if (requestError.response?.status === 404) return { data: { standings: [] } };
        throw requestError;
      })
    ]).then(([fixturesResponse, resultsResponse, tableResponse]) => {
      if (!active) return;
      setData({
        upcoming: fixturesResponse.data.matches.slice(0, 4),
        results: resultsResponse.data.matches.slice().sort((a, b) => new Date(b.kickoff) - new Date(a.kickoff)).slice(0, 3),
        table: tableResponse.data.standings.slice(0, 4)
      });
    }).catch((requestError) => {
      if (active) setError(errorMessage(requestError));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [reload]);

  const featureMatch = data.upcoming[0];
  return (
    <>
      <section className="home-hero">
        <img className="hero-image" src="https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=1800&q=85" alt="Football pitch ready for a match" />
        <div className="hero-shade" />
        <div className="hero-content">
          <div className="hero-kicker"><span className="live-dot" /> SEASON 2026 / 27 <span className="kicker-divider" /> MATCHDAY CENTRE</div>
          <h1>Every match.<br /><span>Every moment.</span></h1>
          <p>Fixtures, results and the race for the top, all in one place.</p>
          <div className="hero-actions"><Link className="button button-lime" to="/fixtures">View fixtures <ArrowRight size={16} /></Link><Link className="hero-secondary" to="/standings">League table <ArrowDownRight size={16} /></Link></div>
        </div>
        {featureMatch && <div className="hero-feature">
          <div className="feature-top"><span>NEXT UP</span><span>{new Date(featureMatch.kickoff).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}</span></div>
          <div className="feature-teams">
            <div className="feature-team"><TeamMark team={featureMatch.homeTeam} size="large" /><span>{featureMatch.homeTeam?.shortName}</span></div>
            <span className="feature-vs">VS</span>
            <div className="feature-team"><TeamMark team={featureMatch.awayTeam} size="large" /><span>{featureMatch.awayTeam?.shortName}</span></div>
          </div>
          <div className="feature-venue"><span className="venue-pin" />{featureMatch.venue}</div>
        </div>}
        <div className="hero-index">01 <span>/</span> 24</div>
      </section>
      <section className="content-section home-content">
        <div className="section-title-row"><div><p className="eyebrow">THE LEAGUE AT A GLANCE</p><h2>Matchday, covered.</h2></div><div className="section-title-mark">SL<span>27</span></div></div>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={() => setReload((value) => value + 1)} /> : <div className="home-grid">
          <section className="home-column">
            <div className="list-heading"><h3>Coming up</h3><Link to="/fixtures">All fixtures <ArrowRight size={15} /></Link></div>
            {data.upcoming.length ? <div className="match-list">{data.upcoming.map((match) => <MatchCard key={match._id} match={match} />)}</div> : <EmptyState title="No upcoming fixtures" message="New match dates will appear here." />}
            <div className="list-heading latest-heading"><h3>Latest results</h3><Link to="/results">All results <ArrowRight size={15} /></Link></div>
            {data.results.length ? <div className="match-list">{data.results.map((match) => <MatchCard key={match._id} match={match} />)}</div> : <EmptyState title="No results yet" message="Played matches will show up here." />}
          </section>
          <aside className="home-table">
            <div className="list-heading"><h3>Top of the table</h3><Link to="/standings" aria-label="View full standings"><ArrowRight size={16} /></Link></div>
            <StandingsTable rows={data.table} compact />
            <Link className="table-full-link" to="/standings">Full standings <ArrowRight size={15} /></Link>
            <div className="join-banner"><div className="join-star"><Star size={17} fill="currentColor" /></div><div><b>Back your club.</b><p>Follow your team all season long.</p></div><Link to="/register" aria-label="Register to follow your club"><ArrowRight size={17} /></Link></div>
          </aside>
        </div>}
      </section>
    </>
  );
}

function MatchListPage({ mode }) {
  const isResults = mode === 'played';
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.toString();
  const [filters, setFilters] = useState({ team: searchParams.get('team') || '', dateFrom: searchParams.get('dateFrom') || '', dateTo: searchParams.get('dateTo') || '' });
  const [teams, setTeams] = useState([]);
  const [matches, setMatches] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setFilters({ team: searchParams.get('team') || '', dateFrom: searchParams.get('dateFrom') || '', dateTo: searchParams.get('dateTo') || '' });
  }, [query]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = Object.fromEntries(new URLSearchParams(query));
    params.status = mode;
    Promise.all([api.get('/matches', { params }), api.get('/teams')])
      .then(([matchesResponse, teamsResponse]) => {
        if (!active) return;
        setMatches(matchesResponse.data.matches);
        setPagination(matchesResponse.data.pagination);
        setTeams(teamsResponse.data.teams);
      })
      .catch((requestError) => { if (active) setError(errorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [mode, query]);

  function submitFilters(event) {
    event.preventDefault();
    const next = {};
    for (const [key, value] of Object.entries(filters)) if (value) next[key] = value;
    next.page = '1';
    setSearchParams(next);
  }

  function clearFilters() {
    setFilters({ team: '', dateFrom: '', dateTo: '' });
    setSearchParams({ page: '1' });
  }

  function changePage(page) {
    const next = new URLSearchParams(query);
    next.set('page', String(page));
    setSearchParams(next);
  }

  return (
    <section className="content-section inner-page">
      <PageHeading eyebrow={isResults ? 'THE FINAL WHISTLE' : 'PLAN YOUR MATCHDAY'} title={isResults ? 'Results' : 'Fixtures'} description={isResults ? 'Every scoreline, all season. The table updates after every result.' : 'Find the next kick-off, check the venue and make a day of it.'} aside={<span className="match-count"><b>{matches.length.toString().padStart(2, '0')}</b> {isResults ? 'RESULTS' : 'FIXTURES'}</span>} />
      <form className="filter-bar" onSubmit={submitFilters}>
        <label className="filter-team"><span>Club</span><select value={filters.team} onChange={(event) => setFilters({ ...filters, team: event.target.value })}><option value="">All clubs</option>{teams.map((team) => <option value={team._id} key={team._id}>{team.name}</option>)}</select><ChevronDown size={16} /></label>
        <label><span>From</span><input type="date" value={filters.dateFrom} onChange={(event) => setFilters({ ...filters, dateFrom: event.target.value })} /></label>
        <label><span>To</span><input type="date" value={filters.dateTo} onChange={(event) => setFilters({ ...filters, dateTo: event.target.value })} /></label>
        <button className="button button-navy" type="submit">Apply filters</button>
        {(filters.team || filters.dateFrom || filters.dateTo) && <button className="clear-filter" type="button" onClick={clearFilters}>Clear</button>}
      </form>
      {loading ? <LoadingState label={`Loading ${isResults ? 'results' : 'fixtures'}`} /> : error ? <ErrorState message={error} /> : matches.length ? <><div className="match-list match-list-page">{matches.map((match) => <MatchCard key={match._id} match={match} />)}</div><PaginationControls pagination={pagination} onPageChange={changePage} /></> : <EmptyState title={`No ${isResults ? 'results' : 'fixtures'} found`} message="Try widening the date range or clearing your filters." />}
    </section>
  );
}

function StandingsPage() {
  const [seasons, setSeasons] = useState([]);
  const [selectedSeason, setSelectedSeason] = useState('');
  const [standings, setStandings] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [seasonName, setSeasonName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/seasons').then(({ data }) => {
      setSeasons(data.seasons);
      if (data.seasons.length) setSelectedSeason(data.seasons[0]._id);
      else setLoading(false);
    }).catch((requestError) => { setError(errorMessage(requestError)); setLoading(false); });
  }, []);

  useEffect(() => {
    if (!selectedSeason) return;
    let active = true;
    setLoading(true);
    setError('');
    api.get('/standings', { params: { season: selectedSeason, page } })
      .then(({ data }) => { if (active) { setStandings(data.standings); setPagination(data.pagination); setSeasonName(data.season.name); } })
      .catch((requestError) => { if (active) setError(errorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [selectedSeason, page]);

  return (
    <section className="content-section inner-page">
      <PageHeading eyebrow="THE RACE FOR THE TOP" title="Standings" description="Points on the board. Goal difference in the wings. Every game counts." aside={<label className="season-picker"><span className="sr-only">Select season</span><select value={selectedSeason} onChange={(event) => { setSelectedSeason(event.target.value); setPage(1); }} aria-label="Select season">{seasons.map((season) => <option value={season._id} key={season._id}>{season.name}</option>)}</select><ChevronDown size={16} /></label>} />
      <div className="standings-caption"><span><span className="live-dot" /> {seasonName || 'LEAGUE TABLE'}</span><span>UPDATED AFTER EACH RESULT</span></div>
      {loading ? <LoadingState label="Calculating standings" /> : error ? <ErrorState message={error} /> : standings.length ? <><div className="standings-wrap"><StandingsTable rows={standings} /><div className="table-note"><ShieldCheck size={15} /> Points: win 3 · draw 1 · loss 0</div></div><PaginationControls pagination={pagination} onPageChange={setPage} /></> : <EmptyState title="No standings yet" message="Add a season and played matches to see the table." />}
    </section>
  );
}

function StandingsTable({ rows, compact = false }) {
  if (!rows.length) return <EmptyState title="The table is waiting" message="Standings appear when the season has teams." />;
  return (
    <div className={`table-scroll ${compact ? 'compact-table' : ''}`}>
      <table className="standings-table">
        <thead><tr><th className="position-col">#</th><th className="club-col">Club</th><th>P</th><th className="hide-mobile">W</th><th className="hide-mobile">D</th><th className="hide-mobile">L</th><th className="hide-mobile">GD</th><th>Pts</th>{!compact && <th className="form-col">Form</th>}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row.team._id} className={row.position === 1 ? 'leader-row' : ''}>
          <td className="position-col"><span className={`position-number ${row.position === 1 ? 'leader-number' : ''}`}>{row.position.toString().padStart(2, '0')}</span></td>
          <td className="club-col"><Link to={`/teams/${row.team._id}`} className="table-club"><TeamMark team={row.team} size="small" /><span>{row.team.name}</span></Link></td>
          <td>{row.played}</td><td className="hide-mobile">{row.won}</td><td className="hide-mobile">{row.drawn}</td><td className="hide-mobile">{row.lost}</td><td className="hide-mobile">{row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}</td><td className="points-cell">{row.points}</td>
          {!compact && <td className="form-col"><div className="form-badges">{row.form.map((result, index) => <span className={`form-badge form-${result.toLowerCase()}`} key={`${row.team._id}-${index}`} aria-label={result === 'W' ? 'Win' : result === 'D' ? 'Draw' : 'Loss'}>{result}</span>)}</div></td>}
        </tr>)}</tbody>
      </table>
    </div>
  );
}

function TeamPage() {
  const { id } = useParams();
  const { user, updateFavouriteTeams } = useAuth();
  const [team, setTeam] = useState(null);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const isFollowing = Boolean(user?.favouriteTeams?.some((teamId) => String(teamId) === id));

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.get(`/teams/${id}`).then(({ data }) => {
      if (active) { setTeam(data.team); setMatches(data.matches); }
    }).catch((requestError) => { if (active) setError(errorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  async function toggleFollow() {
    if (!user) return;
    const currentIds = (user.favouriteTeams || []).map(String);
    const nextIds = isFollowing ? currentIds.filter((teamId) => teamId !== id) : [...currentIds, id];
    setSaving(true);
    setNotice('');
    try {
      const { data } = await api.put('/auth/me/favourites', { teamIds: nextIds });
      updateFavouriteTeams(data.favouriteTeams);
      setNotice(isFollowing ? 'Removed from your teams.' : 'Added to your teams.');
    } catch (requestError) {
      setNotice(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <section className="content-section inner-page"><LoadingState label="Loading club profile" /></section>;
  if (error) return <section className="content-section inner-page"><ErrorState message={error} /></section>;
  if (!team) return null;

  return (
    <section className="content-section inner-page team-page">
      <Link className="back-link" to="/standings">← League table</Link>
      <div className="team-profile">
        <div className="team-profile-main"><TeamMark team={team} size="profile" /><div><p className="eyebrow">CLUB PROFILE</p><h1>{team.name}</h1><p className="team-venue"><span className="venue-pin" />{team.homeVenue}</p></div></div>
        {user ? <button className={`button follow-button ${isFollowing ? 'button-outline' : 'button-lime'}`} type="button" onClick={toggleFollow} disabled={saving}><Star size={16} fill={isFollowing ? 'currentColor' : 'none'} />{saving ? 'Saving…' : isFollowing ? 'Following' : 'Follow club'}</button> : <Link className="button button-lime follow-button" to="/login"><Star size={16} />Log in to follow</Link>}
      </div>
      {notice && <p className="inline-notice" role="status">{notice}</p>}
      <div className="list-heading team-results-heading"><div><p className="eyebrow">SEASON RECORD</p><h2>Fixtures & results</h2></div><span className="match-count"><b>{matches.length.toString().padStart(2, '0')}</b> MATCHES</span></div>
      {matches.length ? <div className="match-list match-list-page">{matches.map((match) => <MatchCard key={match._id} match={match} />)}</div> : <EmptyState title="No matches scheduled" message="This club's match list will appear here." />}
    </section>
  );
}

function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { signIn } = useAuth();
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post(`/auth/${mode}`, form);
      signIn(data);
      navigate(data.user.role === 'admin' ? '/admin' : '/');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-image-panel">
        <img src="https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=85" alt="Football match under the stadium lights" />
        <div className="auth-image-shade" />
        <div className="auth-image-caption"><span className="live-dot" /> THE LEAGUE, CLOSER</div>
        <p>One badge.<br /><span>A whole season.</span></p>
      </div>
      <div className="auth-form-panel">
        <div className="auth-form-inner">
          <p className="eyebrow">{isRegister ? 'JOIN THE SUPPORTERS' : 'GOOD TO HAVE YOU BACK'}</p>
          <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
          <p className="auth-subtitle">{isRegister ? 'Follow your club and keep every matchday close.' : 'Sign in to pick up where your season left off.'}</p>
          {error && <div className="form-error" role="alert"><CircleAlert size={17} />{error}</div>}
          <form className="auth-form" onSubmit={submit}>
            {isRegister && <label>Full name<input autoComplete="name" maxLength="100" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Your name" /></label>}
            <label>Email address<input type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label>
            <label>Password<input type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} minLength="8" maxLength="72" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder={isRegister ? 'At least 8 characters' : 'Enter your password'} /></label>
            <button className="button button-lime auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'} <ArrowRight size={16} /></button>
          </form>
          <p className="auth-switch">{isRegister ? 'Already part of the league?' : 'New to the league?'} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create an account'}</Link></p>
          <p className="auth-role-note"><ShieldCheck size={14} /> Public registration is for fan accounts.</p>
        </div>
      </div>
    </section>
  );
}

function NotFound() {
  return <section className="content-section inner-page not-found"><p className="eyebrow">OFFSIDE</p><h1>That page isn't on the fixture list.</h1><Link className="button button-lime" to="/">Back to the league <ArrowRight size={16} /></Link></section>;
}

export default function App() {
  return <Layout />;
}
