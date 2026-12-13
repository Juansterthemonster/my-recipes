import AdminDashboard from './components/AdminDashboard'
import ChooseUsername from './components/ChooseUsername'
import { getLastSeen } from './utils/adminSeen'
import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabase'
import Browse from './components/Browse'
import Detail from './components/Detail'
import CollectionDetail from './components/CollectionDetail'
import RecipeForm from './components/RecipeForm'
import Toast from './components/Toast'
import WhatsNew from './components/WhatsNew'
import AuthScreen from './components/AuthScreen'
import ResetPassword from './components/ResetPassword'
import Profile from './components/Profile'
import UserPage from './components/UserPage'
import { useI18n } from './i18n'
import { patchCachedMyRecipe } from './utils/listCache'
import { DetailSkeleton } from './components/Skeletons'
import { MY_SORTS } from './utils/sortRecipes'
import { IN_NATIVE_APP } from './utils/inApp'
import { tourSeen, armTour, tourArmed } from './utils/tours'

// On a page refresh the browser keeps the history entry's state, so we can reopen the same screen
// (recipe, collection, profile, admin…) instead of dropping back to the recipe list.
const RESTORED = (() => {
  try {
    if (typeof window === 'undefined' || window.location.pathname.startsWith('/recipe/')) return null
    const st = window.history.state
    if (!st) return null
    if ((st.view === 'detail' || st.view === 'edit') && st.recipe) return st
    if (st.view === 'user' && st.username) return st
    if (st.view === 'collection' && st.collection) return st
    if (st.view === 'add' || st.view === 'profile' || st.view === 'admin') return st
  } catch { /* no history state: start normally */ }
  return null
})()

// /u/<username> (a person's public page): usernames are 3–20 letters, digits, _ or -
const USER_PATH = /^\/u\/@?([A-Za-z0-9_-]{1,40})\/?$/
const pathUsername = () => {
  try { return window.location.pathname.match(USER_PATH)?.[1] ?? null } catch { return null }
}
const INITIAL_USER = typeof window === 'undefined' ? null : (RESTORED?.view === 'user' ? RESTORED.username : pathUsername())

export default function App() {
  const { t, setLang } = useI18n()
  const [session, setSession] = useState(undefined) // undefined = loading, null = signed out
  const [view, setView]       = useState(RESTORED?.view ?? (INITIAL_USER ? 'user' : 'browse'))
  const [userPageName, setUserPageName] = useState(INITIAL_USER)   // whose page the 'user' view shows
  const [isAdmin, setIsAdmin]  = useState(false)
  // Admin-only convenience: hide the dashboard entry points (e.g. for screenshots). Stored on this device only.
  const [adminEntryHidden, setAdminEntryHidden] = useState(() => {
    try { return localStorage.getItem('sazon:admin-entry-hidden') === '1' } catch { return false }
  })
  function toggleAdminEntry() {
    setAdminEntryHidden(h => {
      const next = !h
      try { localStorage.setItem('sazon:admin-entry-hidden', next ? '1' : '0') } catch {}
      return next
    })
  }
  // true once we know this account has no username yet (first Google sign-in) → ChooseUsername screen
  const [needsUsername, setNeedsUsername] = useState(false)
  // Bumped when a brand-new account's profile row is created: that is when the database copies the
  // starter recipes in, after the lists were already loaded empty. Browse reloads when it changes.
  const [listRefreshKey, setListRefreshKey] = useState(0)
  const [mySort, setMySort] = useState('newest')   // My Recipes sort, saved on the profile
  const [adminNewCount, setAdminNewCount] = useState(0)   // recipes added since the admin last opened the dashboard
  const [selectedRecipe, setSelectedRecipe] = useState(RESTORED?.recipe ?? null)
  const [selectedCollection, setSelectedCollection] = useState(RESTORED?.collection ?? null)
  const [detailFromCollection, setDetailFromCollection] = useState(!!RESTORED?.fromCollection)
  const [toast, setToast]     = useState({ visible: false, message: {} })
  // Restore the tab from the URL hash so a page refresh stays on the same tab
  const [activeTab, setActiveTab] = useState(() => {
    const h = window.location.hash.replace('#', '')
    if (['mine', 'favourites', 'collections', 'public'].includes(h)) return h
    return ['mine', 'favourites', 'collections', 'public'].includes(RESTORED?.tab) ? RESTORED.tab : 'mine'
  })
  // Was a tab named in the URL on load? If not, a signed-out visitor starts on Explore.
  const [hadHashTab] = useState(() => !!RESTORED || ['mine', 'favourites', 'collections', 'public'].includes(window.location.hash.replace('#', '')))
  // Signed-out visitors browse the app; the sign-in screen only shows when asked for
  // (Sign in button, an action that needs an account) or right after signing out.
  // null = browsing · 'signin' | 'signup' = sign-in screen in that mode
  const [authView, setAuthView] = useState(null)
  const [username, setUsername]   = useState(null)

  // ── Share link state ──────────────────────────────────────────────────────
  // shareRecipeId is extracted from /recipe/:id or /recipe/:slug/:id on first
  // load. The optional slug segment (added in v4.2) is purely cosmetic — it's
  // never read back out here, so a link shared before v4.2, or a recipe
  // renamed after being shared, both still resolve correctly off the ID alone.
  // shareRecipe is the fetched recipe data (null until loaded).
  // shareLoading tracks whether the fetch is in progress.
  // shareError is true if the recipe was not found or is not public.
  const [shareRecipeId, setShareRecipeId] = useState(() => {
    // /recipe/:id · /recipe/:slug/:id (older links) · /recipe/:slug-:code · /recipe/:code (4-char short code)
    const path = window.location.pathname
    const m = path.match(/^\/recipe\/(?:[^/]+\/)?([0-9a-f-]{36})$/i)
      || path.match(/^\/recipe\/(?:[a-z0-9-]*-)?([a-z0-9]{4})$/i)
    return m ? m[1].toLowerCase() : null
  })
  const [shareRecipe,  setShareRecipe]  = useState(null)
  const [shareLoading, setShareLoading] = useState(false)
  const [shareError,   setShareError]   = useState(false)

  useEffect(() => {
    // Restore session on load
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      // A reopened screen that needs an account (profile, admin, forms) isn't valid when signed out
      if (!session && RESTORED && ['profile', 'admin', 'add', 'edit'].includes(RESTORED.view)) {
        setView('browse'); setSelectedRecipe(null)
      }
    })

    // Keep session in sync — also intercepts PASSWORD_RECOVERY links
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setSession(session)
        setView('reset')
      } else if (event === 'SIGNED_OUT') {
        // Signing out (or deleting the account) lands on the sign-in screen
        setSession(null)
        setSelectedRecipe(null)
        setView('browse')
        setAuthView('signin')
        // Don't leave a /u/<name> path under the sign-in screen
        if (window.location.pathname.startsWith('/u/')) window.history.replaceState({ view: 'auth', mode: 'signin' }, '', '/#signin')
      } else {
        if (session) setAuthView(null)
        setSession(session)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  // Seed the initial history entry. If it's a share link, leave the real path
  // in place so the URL stays clean; otherwise restore the hash-based approach.
  useEffect(() => {
    // Don't overwrite the URL hash while it still carries a sign-in result (Google / email
    // links return tokens or a code in the hash) — Supabase must read and clear it itself.
    const authReturn = /access_token|refresh_token|error_description|type=recovery|[?&#]code=/.test(
      window.location.hash + window.location.search
    )
    if (!shareRecipeId && !authReturn && !RESTORED) {
      if (INITIAL_USER) {
        // Opened a user-page link: Explore sits under the page so Back lands there (like a shared recipe)
        window.history.replaceState({ view: 'browse', tab: 'public', recipe: null }, '', '/#public')
        window.history.pushState({ view: 'user', tab: 'public', username: INITIAL_USER }, '', `/u/${INITIAL_USER}`)
        setActiveTab('public')
      } else {
        window.history.replaceState({ view: 'browse', tab: activeTab, recipe: null }, '', `#${activeTab}`)
      }
    }
  }, [])

  useEffect(() => {
    if (session !== null || hadHashTab || shareRecipeId || authView) return
    setActiveTab('public')
    if (view === 'browse') window.history.replaceState({ view: 'browse', tab: 'public', recipe: null }, '', '#public')
  }, [session === null])

  // Handle browser back/forward
  useEffect(() => {
    function handlePop(e) {
      const s = e.state
      setAuthView(s?.view === 'auth' ? (s.mode || 'signin') : null)
      if (s?.view === 'auth') return
      if (!s) { setSelectedRecipe(null); setView('browse'); setActiveTab('mine'); return }
      if (s.view === 'detail' && s.recipe) {
        // Coming back from saving an edit: show the freshly saved recipe, not the stale copy in history
        const fresh = savedRecipeRef.current
        savedRecipeRef.current = null
        const r = fresh && fresh.id === s.recipe.id ? fresh : s.recipe
        if (r !== s.recipe) window.history.replaceState({ ...s, recipe: r }, '', '#detail')
        setSelectedRecipe(r); setDetailFromCollection(!!s.fromCollection); setView('detail')
      }
      else if (s.view === 'edit' && s.recipe)     { setSelectedRecipe(s.recipe); setView('edit') }
      else if (s.view === 'add')                  { setSelectedRecipe(null);     setView('add') }
      else if (s.view === 'profile')              { setView('profile') }
      else if (s.view === 'admin')                { setView('admin') }
      else if (s.view === 'user' && s.username)   { setUserPageName(s.username); setView('user') }
      else if (s.view === 'collection' && s.collection) {
        setSelectedCollection(s.collection)
        setView('collection')
      }
      else {
        setSelectedRecipe(null)
        setView('browse')
        if (s.tab) setActiveTab(s.tab)
      }
    }
    window.addEventListener('popstate', handlePop)
    return () => window.removeEventListener('popstate', handlePop)
  }, [])

  // Scroll to top whenever the active view changes
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [view, userPageName])

  // After every sign-in, ensure a profiles row exists and resolve the display username.
  useEffect(() => {
    if (!session?.user) return
    const userId      = session.user.id
    const metaUsername = session.user.user_metadata?.username

    async function ensureProfileAndLoadUsername() {
      const { data: existing } = await supabase
        .from('profiles').select('id, username').eq('id', userId).maybeSingle()
      if (!existing) {
        if (metaUsername) {
          const { error: insErr } = await supabase.from('profiles').insert({ id: userId, username: metaUsername })
          setUsername(metaUsername)
          if (!insErr) setListRefreshKey(k => k + 1)
        } else {
          setNeedsUsername(true)   // e.g. first "Continue with Google": must pick a username
        }
      } else if (!existing.username && !metaUsername) {
        setNeedsUsername(true)
      } else {
        setUsername(existing.username || metaUsername || null)
      }

      // Tell the database which platform this account just used (admin dashboard shows it).
      // Errors (migration not run yet) are ignored.
      // (the Supabase builder only sends the request once it is awaited or .then()-ed)
      supabase.rpc('record_platform', { p_platform: IN_NATIVE_APP ? 'android' : 'web' }).then(() => {}, () => {})

      // Interface language is stored on the profile. Read separately and ignore
      // errors so the app still works before supabase_migration_language.sql is run.
      const { data: langRow, error: langErr } = await supabase
        .from('profiles').select('language').eq('id', userId).maybeSingle()
      if (!langErr && langRow?.language) setLang(langRow.language)

      // My Recipes sort order (profiles.my_recipes_sort). Errors = migration not run yet → default.
      const { data: sortRow, error: sortErr } = await supabase
        .from('profiles').select('my_recipes_sort').eq('id', userId).maybeSingle()
      if (!sortErr && MY_SORTS.includes(sortRow?.my_recipes_sort)) setMySort(sortRow.my_recipes_sort)

      // Owner-only dashboard: the database says whether this account is an admin.
      // Errors (function not created yet) simply mean "not an admin".
      const { data: adminFlag } = await supabase.rpc('is_admin')
      setIsAdmin(adminFlag === true)
    }
    ensureProfileAndLoadUsername()
  }, [session?.user?.id])

  // ── Fetch shared recipe when a /recipe/:id path is detected ───────────────
  useEffect(() => {
    if (!shareRecipeId) return
    setShareLoading(true)
    setShareError(false)

    async function fetchShareRecipe() {
      const { data: recipeData } = await supabase
        .from('recipes')
        .select('*')
        .eq(/^[0-9a-f-]{36}$/.test(shareRecipeId) ? 'id' : 'short_code', shareRecipeId)
        .eq('is_public', true)
        .maybeSingle()

      if (!recipeData) {
        setShareRecipe(null)
        setShareLoading(false)
        setShareError(true)
        return
      }

      // Fetch author username so Detail can show "by @username"
      const { data: profile } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', recipeData.user_id)
        .maybeSingle()

      setShareRecipe({ ...recipeData, author_username: profile?.username ?? null })
      setShareLoading(false)
    }

    fetchShareRecipe()
  }, [shareRecipeId])

  // ── Redirect logged-in users arriving via a share link ────────────────────
  // Once both the session and the shared recipe are available, navigate the
  // logged-in user into the normal full-featured Detail view.
  useEffect(() => {
    if (!shareRecipeId || shareLoading || session === undefined) return
    if (!shareRecipe) return
    setSelectedRecipe(shareRecipe)
    setActiveTab('public')
    setView('detail')
    setShareRecipeId(null)
    // Explore sits under the recipe, so Back lands there (signed in or not)
    window.history.replaceState({ view: 'browse', tab: 'public', recipe: null }, '', '/#public')
    window.history.pushState({ view: 'detail', tab: 'public', recipe: shareRecipe }, '', '#detail')
  }, [session, shareRecipe, shareLoading, shareRecipeId])

  async function signOut() {
    await supabase.auth.signOut()   // the SIGNED_OUT event shows the sign-in screen
  }

  // Signed-out visitors: open the sign-in screen (its own history entry, so Back returns)
  function openAuth(mode = 'signin') {
    window.history.pushState({ view: 'auth', mode, tab: activeTab, recipe: null }, '', '#signin')
    setAuthView(mode)
  }
  // Something that needs an account was tapped (save, like, create, collections…).
  // Step 2 replaces this with a bottom sheet that resumes the action after sign-up.
  function requireAccount() {
    openAuth('signup')
  }
  // "Explore without an account" on the sign-in screen
  function exploreFromAuth() {
    if (window.history.state?.view === 'auth') { window.history.back(); return }
    setAuthView(null)
    setSelectedRecipe(null)
    setView('browse')
    setActiveTab('public')
    window.history.replaceState({ view: 'browse', tab: 'public', recipe: null }, '', '#public')
  }

  // type: 'success' (default, green) or 'error' (red error colours)
  function showToast(title, type = 'success') {
    setToast({ visible: true, message: { title, type } }) 
  }

  function hideToast() {
    setToast(t => ({ ...t, visible: false }))
  }

  function openTab(tab) {
    window.history.pushState({ view: 'browse', tab, recipe: null }, '', `#${tab}`)
    setActiveTab(tab)
  }

  function changeMySort(mode) {
    setMySort(mode)
    if (!session?.user?.id) return
    supabase.from('profiles').update({ my_recipes_sort: mode }).eq('id', session.user.id)
      .then(({ error }) => { if (error) console.warn('Could not save sort order:', error.message) })
  }

  // Remember when I last opened one of my own recipes ("Recently opened", private table recipe_opens). At most once every
  // 5 minutes per recipe to keep database writes low.
  function recordOpen(recipe) {
    const uid = session?.user?.id
    if (!uid || !recipe || recipe.user_id !== uid) return
    const last = recipe.last_opened_at ? new Date(recipe.last_opened_at).getTime() : 0
    if (Date.now() - last < 5 * 60 * 1000) return
    const nowIso = new Date().toISOString()
    patchCachedMyRecipe(uid, recipe.id, { last_opened_at: nowIso })
    supabase.from('recipe_opens').upsert({ user_id: uid, recipe_id: recipe.id, opened_at: nowIso }, { onConflict: 'user_id,recipe_id' })
      .then(({ error }) => { if (error) console.warn('Could not save last opened:', error.message) })
  }

  function openDetail(recipe, { fromCollection = false } = {}) {
    recordOpen(recipe)
    window.history.pushState({ view: 'detail', tab: activeTab, recipe, fromCollection }, '', '#detail')
    setSelectedRecipe(recipe)
    setDetailFromCollection(fromCollection)
    setView('detail')
  }
  // Admin dashboard → open a recipe from the "New recipes" list. Public recipes (and the admin's
  // own) are readable under the normal row-level rules; someone else's private recipe is not, and
  // that is intentional — it shows a notice instead.
  async function openRecipeById(id) {
    const { data: recipe } = await supabase.from('recipes').select('*').eq('id', id).maybeSingle()
    if (!recipe) { showToast("That recipe is private, so it can't be opened.", 'error'); return }
    const [{ data: profile }, { data: like }] = await Promise.all([
      supabase.from('profiles').select('username').eq('id', recipe.user_id).maybeSingle(),
      supabase.from('likes').select('recipe_id').eq('user_id', session.user.id).eq('recipe_id', id).maybeSingle(),
    ])
    openDetail({ ...recipe, author_username: profile?.username ?? null, is_liked: !!like })
  }
  function openEdit(recipe) {
    window.history.pushState({ view: 'edit', tab: activeTab, recipe }, '', '#edit')
    setSelectedRecipe(recipe)
    setView('edit')
  }
  function openAdd() {
    window.history.pushState({ view: 'add', tab: activeTab, recipe: null }, '', '#add')
    setSelectedRecipe(null)
    setView('add')
  }
  function openProfile() {
    window.history.pushState({ view: 'profile', tab: activeTab, recipe: null }, '', '#profile')
    setView('profile')
  }
  // Refresh the "new recipes" badge (shown in the account menu and on the profile page) when the
  // admin lands on the home or profile page — at most once a minute, to keep database reads low.
  const adminCountAt = useRef(0)
  useEffect(() => {
    if (!isAdmin || (view !== 'profile' && view !== 'browse')) return
    if (Date.now() - adminCountAt.current < 60000) return
    adminCountAt.current = Date.now()
    supabase.rpc('admin_recent_recipes', { p_limit: 50 }).then(({ data, error }) => {
      if (error || !data) return
      const since = getLastSeen()
      setAdminNewCount(since > 0 ? data.filter(r => new Date(r.created_at).getTime() > since).length : 0)
    })
  }, [isAdmin, view])

  // A person's public page. The URL is the shareable /u/<username> link.
  function openUserPage(name) {
    if (!name) return
    window.history.pushState({ view: 'user', tab: activeTab, username: name }, '', `/u/${name}`)
    setUserPageName(name)
    setView('user')
  }
  // "Back to Explore" from a page that has nothing to show (not found / private)
  function goExplore() {
    setSelectedRecipe(null)
    setView('browse')
    setActiveTab('public')
    window.history.replaceState({ view: 'browse', tab: 'public', recipe: null }, '', '/#public')
  }

  function openAdmin() {
    window.history.pushState({ view: 'admin', tab: activeTab, recipe: null }, '', '#admin')
    setView('admin')
  }
  function openCollection(collection) {
    window.history.pushState({ view: 'collection', tab: activeTab, collection }, '', '#collection')
    setSelectedCollection(collection)
    setView('collection')
  }

  const savedRecipeRef = useRef(null)
  function goBack() {
    window.history.back()
  }

  function goHome() {
    setSelectedRecipe(null)
    setView('browse')
    setActiveTab('mine')
    window.history.replaceState({ view: 'browse', tab: 'mine', recipe: null }, '', '/#mine')   // '/' so a /u/<name> path doesn't linger
  }

  // After someone's first own recipe (not counting the starter recipes every account gets), switch on the
  // "share it" tour; it shows the next time they open one of their recipes.
  function armShareTourIfFirst() {
    const uid = session?.user?.id
    if (!uid || tourSeen('share-first') || tourArmed('share-first')) return
    supabase.from('recipes').select('id', { count: 'exact', head: true }).eq('user_id', uid).is('starter_by', null)
      .then(({ count, error }) => { if (!error && count === 1) armTour('share-first') })
  }

  async function handleSaved(isEdit) {
    if (!isEdit) armShareTourIfFirst()
    if (isEdit && selectedRecipe?.id && window.history.state?.view === 'edit') {
      // Go back to the recipe's detail page (one step back in history), showing the saved changes
      const { data: fresh } = await supabase.from('recipes').select('*').eq('id', selectedRecipe.id).maybeSingle()
      if (fresh) {
        savedRecipeRef.current = { ...selectedRecipe, ...fresh }
        window.history.back()
        showToast(t('app.toast.savedChanges'))
        return
      }
    }
    goHome()
    showToast(isEdit ? t('app.toast.savedChanges') : t('app.toast.saved'))
  }

  function handleAddedToMyRecipes(copiedRecipe) {
    armShareTourIfFirst()
    showToast(t('app.toast.added'))
    openDetail(copiedRecipe)
  }

  // ── Exit share link view (used by "Sign in to save" + back) ───────────────
  function exitShareView() {
    setShareRecipeId(null)
    setShareRecipe(null)
    setShareError(false)
    setActiveTab('public')
    window.history.replaceState({ view: 'browse', tab: 'public', recipe: null }, '', '/#public')
  }

  // Still resolving session — render nothing to avoid flash
  if (session === undefined) return null

  // Password reset flow — takes priority over no-session check because
  // Supabase issues a temporary session with the recovery token
  if (view === 'reset') {
    return <ResetPassword onDone={goHome} />
  }

  // ── Share link — read-only view for logged-out visitors ───────────────────
  if (shareRecipeId && !session) {
    // Recipe still loading
    if (shareLoading || (!shareRecipe && !shareError)) return <DetailSkeleton />

    // Recipe not found or not public
    if (shareError || !shareRecipe) {
      return (
        <div className="min-h-screen" style={{
          background: 'var(--cream)', display: 'flex',
          flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        }}>
          <div style={{ textAlign: 'center', padding: '32px 24px', maxWidth: 360 }}>
            <p style={{
              fontFamily: 'var(--font-display)', fontSize: '1.3rem',
              color: 'var(--text-primary)', marginBottom: 10, fontWeight: 400,
            }}>{t('app.notFound.title')}</p>
            <p style={{
              fontFamily: 'var(--font-body)', fontSize: '0.9rem',
              color: 'var(--text-secondary)', marginBottom: 28, lineHeight: 1.5,
            }}>
              {t('app.notFound.body')}
            </p>
            <button
              onClick={exitShareView}
              style={{
                fontSize: '0.9rem', fontWeight: 500, padding: '10px 24px',
                borderRadius: 'var(--r-full)', border: '1.5px solid var(--green-primary)',
                background: 'transparent', color: 'var(--text-primary)',
                cursor: 'pointer', fontFamily: 'var(--font-body)',
              }}
            >{t('app.notFound.cta')}</button>
          </div>
        </div>
      )
    }

    // Loaded: the effect above opens it in the normal recipe view
    return <DetailSkeleton />
  }

  // Signed out and the sign-in screen was asked for
  if (!session && authView) {
    return <AuthScreen key={authView} initialMode={authView} onExplore={exploreFromAuth} />
  }
  if (session && needsUsername) {
    return (
      <ChooseUsername
        session={session}
        onDone={name => { setUsername(name); setNeedsUsername(false) }}
        onSignOut={() => { setNeedsUsername(false); supabase.auth.signOut() }}
      />
    )
  }

  return (
    <div className="min-h-screen bg-[color:var(--cream)]">
      <Toast visible={toast.visible} message={toast.message} onHide={hideToast} />
      {/* "What's new" sheet — only on the recipe list, once the username is known (see src/announcements.js) */}
      <WhatsNew session={session} enabled={view === 'browse' && !!username} />
      <div className="mx-auto max-w-2xl lg:max-w-[1400px]">
        {view === 'profile' && session && (
          <Profile
            session={session}
            username={username}
            onBack={goBack}
            onSignOut={signOut}
            onUsernameChange={newName => setUsername(newName)}
            onToast={showToast}
            isAdmin={isAdmin}
            adminEntryHidden={adminEntryHidden}
            onToggleAdminEntry={toggleAdminEntry}
            onOpenAdmin={openAdmin}
            adminNewCount={adminNewCount}
            onOpenUserPage={openUserPage}
          />
        )}
        {view === 'user' && userPageName && (
          <UserPage
            key={userPageName.toLowerCase()}
            username={userPageName}
            session={session}
            onBack={goBack}
            onExplore={goExplore}
            onSelectRecipe={recipe => openDetail(recipe)}
            onRequireAccount={requireAccount}
            onSignIn={() => openAuth('signin')}
            onToast={showToast}
          />
        )}
        {view === 'admin' && isAdmin && session && <AdminDashboard onBack={() => { setAdminNewCount(0); goBack() }} onOpenRecipe={openRecipeById} />}
        {view === 'browse' && (
          <Browse
            onSelect={openDetail} onAdd={openAdd}
            session={session} onSignOut={signOut}
            activeTab={activeTab} onTabChange={openTab}
            username={username}
            onProfile={openProfile}
            onMyPage={() => username && openUserPage(username)}
            onOpenUser={openUserPage}
            username={username}
            onSelectCollection={openCollection}
            isAdmin={isAdmin && !adminEntryHidden} adminNewCount={adminNewCount} onAdmin={openAdmin}
            mySort={mySort} onMySortChange={changeMySort}
            refreshKey={listRefreshKey}
            onRequireAccount={requireAccount}
            onSignIn={() => openAuth('signin')}
          />
        )}
        {view === 'collection' && selectedCollection && session && (
          <CollectionDetail
            collection={selectedCollection}
            session={session}
            onBack={goBack}
            onSelect={recipe => openDetail(recipe, { fromCollection: true })}
            onUpdated={patch => setSelectedCollection(c => (c ? { ...c, ...patch } : c))}
          />
        )}
        {view === 'detail' && (
          <Detail
            recipe={selectedRecipe}
            onBack={goBack}
            onEdit={openEdit}
            onDelete={goHome}
            onAddedToMyRecipes={handleAddedToMyRecipes}
            session={session}
            onToast={showToast}
            fromCollection={detailFromCollection}
            username={username}
            onOpenUser={openUserPage}
            onRequireAccount={session ? null : requireAccount}
          />
        )}
        {(view === 'add' || view === 'edit') && session && (
          <RecipeForm
            recipe={selectedRecipe}
            onBack={goBack}
            onSave={() => handleSaved(view === 'edit')}
            session={session}
          />
        )}
      </div>
    </div>
  )
}
