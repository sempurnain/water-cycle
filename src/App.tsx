import { useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { LandingPage } from './pages/LandingPage';
import { AboutPage } from './pages/AboutPage';
import { HowToPlayPage } from './pages/HowToPlayPage';
import { ModeSelectionPage } from './pages/ModeSelectionPage';
import { LearningCenterPage } from './pages/LearningCenterPage';
import { MaterialsPage } from './pages/MaterialsPage';
import { ExploreWorldPage } from './pages/ExploreWorldPage';
import { MiniGamesPage } from './pages/MiniGamesPage';
import { GameCenterPage } from './pages/GameCenterPage';
import { AdventurePlayPage } from './pages/AdventurePlayPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { MissionsPage } from './pages/MissionsPage';
import { EvaluationPage } from './pages/EvaluationPage';
import { GameResultsPage } from './pages/GameResultsPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { ClassroomModePage } from './pages/ClassroomModePage';
import { TeacherLoginPage } from './pages/teacher/TeacherLoginPage';
import { TeacherHandbookPage } from './pages/teacher/TeacherHandbookPage';
import { TeacherDashboardPage } from './pages/teacher/TeacherDashboardPage';
import { TeacherClassesPage } from './pages/teacher/TeacherClassesPage';
import { TeacherStudentsPage } from './pages/teacher/TeacherStudentsPage';
import { TeacherSessionsPage } from './pages/teacher/TeacherSessionsPage';
import { TeacherReportsPage } from './pages/teacher/TeacherReportsPage';
import {
  ensurePlayerAuth,
  fetchTeacherClasses,
  fetchTeacherSessions,
  fetchTeacherStudents,
  formatRealtimeAuthError,
  saveGameResultToRealtimeDatabase,
  subscribeRealtimeConnection,
  subscribeRealtimeLeaderboardData,
  subscribeTeacherAuth,
} from './services/firebase';
import { useAppStore } from './store/useAppStore';

function AppShell() {
  const location = useLocation();
  const {
    setTeacherAuth,
    setClasses,
    setStudents,
    setSessions,
    setFirebaseLeaderboardEntries,
    setFirebaseGameSessions,
    setFirebaseStatus,
    setCurrentPlayerUid,
    setIsRtdbConnected,
    markSessionSyncedToRealtimeDb,
    firebaseLeaderboardStatus,
    currentPlayerUid,
    gameSessions,
    classes,
  } = useAppStore();

  const syncingIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let mounted = true;
    let rtdbConnectedLocal = false;
    let hasLeaderboardSnap = false;
    let initialResolved = false;
    let authError: string | null = null;
    let rtdbError: string | null = null;

    const syncConnectionStatus = () => {
      if (!mounted) return;
      if (authError || rtdbError) {
        setFirebaseStatus('ERROR', authError || rtdbError);
      } else if (rtdbConnectedLocal && hasLeaderboardSnap) {
        setFirebaseStatus('ONLINE', null);
      } else if (!initialResolved) {
        setFirebaseStatus('CONNECTING', null);
      } else if (!rtdbConnectedLocal) {
        setFirebaseStatus(
          'OFFLINE',
          'Perangkat sedang offline. Skor tetap aman dan akan tersinkron otomatis saat online.',
        );
      } else {
        setFirebaseStatus('CONNECTING', null);
      }
    };

    setFirebaseStatus('CONNECTING', null);

    const startupGraceTimer = window.setTimeout(() => {
      initialResolved = true;
      syncConnectionStatus();
    }, 4000);

    const unsubConn = subscribeRealtimeConnection((connected) => {
      rtdbConnectedLocal = connected;
      setIsRtdbConnected(connected);
      if (connected) {
        initialResolved = true;
      }
      syncConnectionStatus();
    });

    // Public read on /leaderboard (.read: true in RTDB Rules)
    const unsubLeaderboardData = subscribeRealtimeLeaderboardData(
      ({ entries, sessions: remoteSessions }) => {
        hasLeaderboardSnap = true;
        initialResolved = true;
        rtdbError = null;
        setFirebaseLeaderboardEntries(entries);
        setFirebaseGameSessions(remoteSessions);
        syncConnectionStatus();
      },
      (_errType, msg) => {
        initialResolved = true;
        rtdbError = msg;
        syncConnectionStatus();
      },
    );

    // Ensure Anonymous Auth (or preserve verified Teacher session) for writes to leaderboard/$uid
    ensurePlayerAuth()
      .then((user) => {
        if (!mounted) return;
        setCurrentPlayerUid(user.uid);
        authError = null;
        syncConnectionStatus();
      })
      .catch((err) => {
        initialResolved = true;
        authError = formatRealtimeAuthError(err);
        syncConnectionStatus();
      });

    const unsubTeacher = subscribeTeacherAuth(async (user) => {
      if (!mounted) return;
      if (user && user.emailVerified) {
        setCurrentPlayerUid(user.uid);
        setTeacherAuth(
          {
            uid: user.uid,
            name: user.displayName || user.email?.split('@')[0] || 'Guru IPAS',
            email: user.email || '',
            schoolName: 'SD Nusantara',
            isDemo: false,
          },
          false,
        );
        try {
          const [teacherClasses, teacherStudents, teacherSessions] = await Promise.all([
            fetchTeacherClasses(user.uid),
            fetchTeacherStudents(user.uid),
            fetchTeacherSessions(user.uid),
          ]);
          if (mounted) {
            if (teacherClasses.length > 0) {
              setClasses(teacherClasses);
            }
            if (teacherStudents.length > 0) {
              const currentStudents = useAppStore.getState().students;
              const genderLookup = new Map(
                currentStudents.map((st) => [st.id, st.gender]),
              );
              const mergedStudents = teacherStudents.map((st) => ({
                ...st,
                gender: st.gender || genderLookup.get(st.id),
              }));
              setStudents(mergedStudents);
            }
            if (teacherSessions.length > 0) {
              setSessions(teacherSessions);
            }
          }
        } catch {
          // Handled safely via ErrorBoundary or fallback
        }
      } else if (user === null) {
        setTeacherAuth(null, false);
        ensurePlayerAuth()
          .then((anonUser) => {
            if (mounted) setCurrentPlayerUid(anonUser.uid);
          })
          .catch(() => {});
      } else {
        setCurrentPlayerUid(user.uid);
      }
    });

    return () => {
      mounted = false;
      window.clearTimeout(startupGraceTimer);
      unsubConn();
      unsubLeaderboardData();
      unsubTeacher();
    };
  }, [
    setTeacherAuth,
    setClasses,
    setStudents,
    setSessions,
    setFirebaseLeaderboardEntries,
    setFirebaseGameSessions,
    setFirebaseStatus,
    setCurrentPlayerUid,
    setIsRtdbConnected,
  ]);

  // Automatic retry queue for unsynced local sessions when RTDB is ONLINE and player UID is ready
  useEffect(() => {
    if (firebaseLeaderboardStatus !== 'ONLINE' || !currentPlayerUid) return;
    const unsynced = gameSessions.filter(
      (s) => s.status === 'completed' && !s.syncedToRealtimeDb && !syncingIdsRef.current.has(s.sessionId),
    );
    if (unsynced.length === 0) return;

    let cancelled = false;
    (async () => {
      for (const sess of unsynced) {
        if (cancelled) break;
        syncingIdsRef.current.add(sess.sessionId);
        try {
          const cls = classes.find((c) => c.id === sess.settings.classId);
          const res = await saveGameResultToRealtimeDatabase(sess, cls?.name);
          if (res.synced) {
            markSessionSyncedToRealtimeDb(sess.sessionId, res.uid);
          } else if (res.reason === 'permission-denied' || res.reason === 'auth-error') {
            setFirebaseStatus('ERROR', res.errorMessage || null);
            break;
          }
        } finally {
          syncingIdsRef.current.delete(sess.sessionId);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    firebaseLeaderboardStatus,
    currentPlayerUid,
    gameSessions,
    classes,
    markSessionSyncedToRealtimeDb,
    setFirebaseStatus,
  ]);

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.slice(1);
      const timer = window.setTimeout(() => {
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, location.hash]);

  const isImmersiveRoute =
    location.pathname.startsWith('/classroom/') ||
    location.pathname === '/learn/explore' ||
    location.pathname === '/learn/simulator';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA]">
      {!location.pathname.startsWith('/classroom/') && <Navbar />}
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/guide" element={<HowToPlayPage />} />
          <Route path="/play" element={<ModeSelectionPage />} />

          <Route path="/learn" element={<LearningCenterPage />} />
          <Route path="/learn/materials" element={<MaterialsPage />} />
          <Route path="/learn/explore" element={<ExploreWorldPage />} />
          <Route path="/learn/games" element={<GameCenterPage />} />
          <Route path="/learn/classic-games" element={<MiniGamesPage />} />
          <Route path="/play/arena" element={<AdventurePlayPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/learn/simulator" element={<SimulatorPage />} />
          <Route path="/learn/missions" element={<MissionsPage />} />
          <Route path="/learn/evaluation" element={<EvaluationPage />} />

          <Route path="/classroom/:sessionCode" element={<ClassroomModePage />} />
          <Route path="/results/:sessionId" element={<GameResultsPage />} />
          <Route path="/achievements" element={<AchievementsPage />} />

          <Route path="/teacher/login" element={<TeacherLoginPage />} />
          <Route path="/teacher/handbook" element={<TeacherHandbookPage />} />
          <Route path="/teacher/dashboard" element={<TeacherDashboardPage />} />
          <Route path="/teacher/classes" element={<TeacherClassesPage />} />
          <Route path="/teacher/students" element={<TeacherStudentsPage />} />
          <Route path="/teacher/sessions" element={<TeacherSessionsPage />} />
          <Route path="/teacher/reports" element={<TeacherReportsPage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      {!isImmersiveRoute && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <AppShell />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
