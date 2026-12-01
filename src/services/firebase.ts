import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import {
  getAuth,
  GoogleAuthProvider,
  signInAnonymously,
  signInWithPopup,
  signInWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getDatabase,
  ref,
  onValue,
  update,
  serverTimestamp as rtdbServerTimestamp,
} from 'firebase/database';
import {
  getFirestore,
  doc,
  getDocFromServer,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  ClassroomClass,
  ClassroomSession,
  EvaluationQuestion,
  GameAvatarId,
  GameMode,
  GameParticipantResult,
  GameSessionRecord,
  LeaderboardEntry,
  RegionId,
  StudentRecord,
  TeacherProfile,
  WaterCycleTopic,
} from '../types';

const app = initializeApp(firebaseConfig);
export const rtdb = getDatabase(app, firebaseConfig.databaseURL);
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        getAnalytics(app);
      }
    })
    .catch(() => {});
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export async function signInTeacherWithGoogle(): Promise<TeacherProfile> {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  const teacherPath = `teachers/${user.uid}`;
  try {
    const ref = doc(db, 'teachers', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const newTeacher = {
        uid: user.uid,
        name: (user.displayName || 'Guru IPAS').slice(0, 100),
        email: (user.email || 'guru@sekolah.id').slice(0, 160),
        schoolName: 'SD Nusantara',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, newTeacher);
      return {
        uid: user.uid,
        name: newTeacher.name,
        email: newTeacher.email,
        schoolName: newTeacher.schoolName,
      };
    }
    const data = snap.data();
    return {
      uid: user.uid,
      name: String(data.name || user.displayName || 'Guru IPAS'),
      email: String(data.email || user.email || ''),
      schoolName: String(data.schoolName || 'SD Nusantara'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, teacherPath);
  }
}

export async function signInTeacherWithEmail(
  email: string,
  password: string,
): Promise<TeacherProfile> {
  const trimmedEmail = email.trim();
  const result = await signInWithEmailAndPassword(auth, trimmedEmail, password);
  const user = result.user;

  if (!user.emailVerified) {
    await sendEmailVerification(user).catch(() => {});
    await signOut(auth).catch(() => {});
    throw new Error('EMAIL_NOT_VERIFIED');
  }

  const teacherPath = `teachers/${user.uid}`;
  try {
    const ref = doc(db, 'teachers', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const fallbackName = (user.displayName || trimmedEmail.split('@')[0] || 'Guru IPAS').slice(
        0,
        100,
      );
      const newTeacher = {
        uid: user.uid,
        name: fallbackName,
        email: (user.email || trimmedEmail).slice(0, 160),
        schoolName: 'SD Nusantara',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, newTeacher);
      return {
        uid: user.uid,
        name: newTeacher.name,
        email: newTeacher.email,
        schoolName: newTeacher.schoolName,
      };
    }
    const data = snap.data();
    return {
      uid: user.uid,
      name: String(data.name || user.displayName || 'Guru IPAS'),
      email: String(data.email || user.email || trimmedEmail),
      schoolName: String(data.schoolName || 'SD Nusantara'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, teacherPath);
  }
}

export async function signOutTeacher(): Promise<void> {
  await signOut(auth);
}

export function subscribeTeacherAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

export async function fetchTeacherClasses(teacherId: string): Promise<ClassroomClass[]> {
  const path = 'classes';
  try {
    const q = query(collection(db, path), where('teacherId', '==', teacherId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        teacherId: String(data.teacherId),
        name: String(data.name),
        grade: String(data.grade),
        academicYear: String(data.academicYear),
        studentCount: Number(data.studentCount || 0),
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveTeacherClass(cls: ClassroomClass): Promise<void> {
  const path = `classes/${cls.id}`;
  try {
    const ref = doc(db, 'classes', cls.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: cls.name.slice(0, 80),
        grade: cls.grade.slice(0, 40),
        academicYear: cls.academicYear.slice(0, 20),
        studentCount: Math.max(0, Math.min(500, Math.floor(cls.studentCount))),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        teacherId: cls.teacherId,
        name: cls.name.slice(0, 80),
        grade: cls.grade.slice(0, 40),
        academicYear: cls.academicYear.slice(0, 20),
        studentCount: Math.max(0, Math.min(500, Math.floor(cls.studentCount))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTeacherClass(classId: string): Promise<void> {
  const path = `classes/${classId}`;
  try {
    await deleteDoc(doc(db, 'classes', classId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchTeacherStudents(teacherId: string): Promise<StudentRecord[]> {
  const path = 'students';
  try {
    const q = query(collection(db, path), where('teacherId', '==', teacherId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        teacherId: String(data.teacherId),
        classId: String(data.classId),
        nickname: String(data.nickname),
        studentNumber: String(data.studentNumber),
        totalScore: Number(data.totalScore || 0),
        totalStars: Number(data.totalStars || 0),
        level: Number(data.level || 1),
        evaluationAverage: Number(data.evaluationAverage || 0),
        missionsCompleted: Number(data.missionsCompleted || 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveTeacherStudent(student: StudentRecord): Promise<void> {
  const path = `students/${student.id}`;
  try {
    const refDoc = doc(db, 'students', student.id);
    const snap = await getDoc(refDoc);
    if (snap.exists()) {
      await updateDoc(refDoc, {
        nickname: student.nickname.slice(0, 60),
        studentNumber: student.studentNumber.slice(0, 20),
        totalScore: Math.max(0, Math.floor(student.totalScore)),
        totalStars: Math.max(0, Math.floor(student.totalStars)),
        level: Math.max(1, Math.min(100, Math.floor(student.level))),
        evaluationAverage: Math.max(0, Math.min(100, Math.floor(student.evaluationAverage))),
        missionsCompleted: Math.max(0, Math.min(50, Math.floor(student.missionsCompleted))),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(refDoc, {
        teacherId: student.teacherId,
        classId: student.classId,
        nickname: student.nickname.slice(0, 60),
        studentNumber: student.studentNumber.slice(0, 20),
        totalScore: Math.max(0, Math.floor(student.totalScore)),
        totalStars: Math.max(0, Math.floor(student.totalStars)),
        level: Math.max(1, Math.min(100, Math.floor(student.level))),
        evaluationAverage: Math.max(0, Math.min(100, Math.floor(student.evaluationAverage))),
        missionsCompleted: Math.max(0, Math.min(50, Math.floor(student.missionsCompleted))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTeacherStudent(studentId: string): Promise<void> {
  const path = `students/${studentId}`;
  try {
    await deleteDoc(doc(db, 'students', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchTeacherSessions(teacherId: string): Promise<ClassroomSession[]> {
  const path = 'sessions';
  try {
    const q = query(collection(db, path), where('teacherId', '==', teacherId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        teacherId: String(data.teacherId),
        classId: String(data.classId),
        sessionCode: String(data.sessionCode),
        title: String(data.title),
        mode: data.mode,
        activityType: data.activityType,
        status: data.status,
        currentStep: Number(data.currentStep || 0),
        allowFreeAccess: Boolean(data.allowFreeAccess),
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveTeacherSession(session: ClassroomSession): Promise<void> {
  const path = `sessions/${session.id}`;
  try {
    const ref = doc(db, 'sessions', session.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        title: session.title.slice(0, 120),
        mode: session.mode,
        activityType: session.activityType,
        status: session.status,
        currentStep: Math.max(0, Math.min(100, Math.floor(session.currentStep))),
        allowFreeAccess: Boolean(session.allowFreeAccess),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        teacherId: session.teacherId,
        classId: session.classId,
        sessionCode: session.sessionCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12),
        title: session.title.slice(0, 120),
        mode: session.mode,
        activityType: session.activityType,
        status: session.status,
        currentStep: Math.max(0, Math.min(100, Math.floor(session.currentStep))),
        allowFreeAccess: Boolean(session.allowFreeAccess),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCustomQuestionToFirestore(
  teacherId: string,
  qItem: EvaluationQuestion,
): Promise<void> {
  const path = `questions/${qItem.id}`;
  try {
    await setDoc(doc(db, 'questions', qItem.id), {
      teacherId,
      type: qItem.type,
      topic: qItem.topic.slice(0, 60),
      prompt: qItem.prompt.slice(0, 400),
      options: (qItem.options || ['Benar', 'Salah']).slice(0, 6).map((o) => o.slice(0, 240)),
      correctAnswer: qItem.correctAnswer.slice(0, 240),
      explanation: qItem.explanation.slice(0, 400),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncCompletedGameAttemptToFirestore(params: {
  attemptId: string;
  teacherId: string;
  classId: string;
  studentId: string;
  title: string;
  score: number;
  maxScore: number;
  correctCount: number;
  wrongCount: number;
}): Promise<boolean> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return false;
  if (!params.classId || params.classId.startsWith('demo-')) return false;
  try {
    const safeId = params.attemptId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
    const safeStudentId = (params.studentId || 'classroom_player')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 120);
    await setDoc(doc(db, 'attempts', safeId), {
      teacherId: params.teacherId,
      classId: params.classId,
      studentId: safeStudentId || 'classroom_player',
      type: 'game',
      title: params.title.slice(0, 120),
      score: Math.max(0, Math.min(100000, Math.floor(params.score))),
      maxScore: Math.max(1, Math.min(100000, Math.floor(params.maxScore))),
      correctCount: Math.max(0, Math.min(500, Math.floor(params.correctCount))),
      wrongCount: Math.max(0, Math.min(500, Math.floor(params.wrongCount))),
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.warn('Firestore attempt sync skipped:', err);
    return false;
  }
}

const VALID_AVATARS: GameAvatarId[] = ['aqua', 'sunny', 'cloudy', 'rainy', 'flora'];

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

function sanitizeAvatar(av: GameAvatarId | undefined): GameAvatarId {
  return av && VALID_AVATARS.includes(av) ? av : 'aqua';
}

let initialAuthReadyPromise: Promise<void> | null = null;
let pendingAnonSignIn: Promise<User> | null = null;

function waitForInitialAuthReady(): Promise<void> {
  if (auth.currentUser) return Promise.resolve();
  if (!initialAuthReadyPromise) {
    initialAuthReadyPromise = new Promise<void>((resolve) => {
      const unsub = onAuthStateChanged(auth, () => {
        unsub();
        resolve();
      });
    });
  }
  return initialAuthReadyPromise;
}

export async function ensurePlayerAuth(): Promise<User> {
  await waitForInitialAuthReady();
  if (auth.currentUser) return auth.currentUser;

  if (!pendingAnonSignIn) {
    pendingAnonSignIn = signInAnonymously(auth)
      .then((cred) => cred.user)
      .finally(() => {
        pendingAnonSignIn = null;
      });
  }
  return pendingAnonSignIn;
}

export function subscribeRealtimeConnection(onConnectedChange: (connected: boolean) => void) {
  const connectedRef = ref(rtdb, '.info/connected');
  return onValue(connectedRef, (snap) => {
    onConnectedChange(Boolean(snap.val()));
  });
}

function extractCompletedStages(session: GameSessionRecord): string[] {
  if (session.completedStages && session.completedStages.length > 0) {
    return session.completedStages.slice(0, 10);
  }
  const fromAnswers = Array.from(new Set(session.answers.map((a) => String(a.category))));
  if (fromAnswers.length > 0) return fromAnswers.slice(0, 10);
  const fromSummary = Array.from(
    new Set([...(session.masteredTopics || []), ...(session.reviewTopics || [])]),
  );
  if (fromSummary.length > 0) return fromSummary.slice(0, 10);
  if (session.settings.topics && session.settings.topics.length > 0) {
    return session.settings.topics.slice(0, 10);
  }
  return [session.arenaId || 'Siklus Air'];
}

export function formatRealtimeAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : String(err);
  const combined = `${code} ${msg}`;
  if (
    combined.includes('operation-not-allowed') ||
    combined.includes('admin-restricted') ||
    combined.includes('ADMIN_ONLY_OPERATION')
  ) {
    return 'Anonymous Authentication belum diaktifkan di Firebase Console (Authentication → Sign-in method → Anonymous → Enable). Pembacaan leaderboard tetap aktif, namun penyimpanan skor membutuhkan UID pemain yang terautentikasi.';
  }
  return `Gagal autentikasi Firebase (${code || 'unknown'}): ${msg}`;
}

export async function saveGameResultToRealtimeDatabase(
  session: GameSessionRecord,
  className?: string,
): Promise<{
  synced: boolean;
  uid?: string;
  path?: string;
  reason?: 'auth-error' | 'permission-denied' | 'offline' | 'disabled' | 'error';
  errorMessage?: string;
}> {
  if (session.status !== 'completed') {
    return { synced: false, reason: 'disabled' };
  }

  let user: User;
  try {
    user = await ensurePlayerAuth();
    // Ensure a valid Firebase ID token is attached before RTDB write
    await user.getIdToken();
  } catch (err) {
    return {
      synced: false,
      reason: 'auth-error',
      errorMessage: formatRealtimeAuthError(err),
    };
  }

  const uid = user.uid;
  if (!uid) {
    return {
      synced: false,
      reason: 'auth-error',
      errorMessage: 'UID autentikasi kosong. Penulisan dibatalkan demi keamanan.',
    };
  }

  const writeBasePath = `leaderboard/${uid}`;
  const safeSessionId = sanitizeDocId(session.sessionId);
  const completedStages = extractCompletedStages(session);
  const participantNames = session.participants
    .slice(0, 4)
    .map((p) => (p.teamName || p.name || 'Peserta').trim().slice(0, 80) || 'Peserta');
  const participantScores = session.participants
    .slice(0, 4)
    .map((p) => Math.max(0, Math.min(1000000, Math.floor(Number(p.score) || 0))));

  if (participantNames.length === 0) {
    participantNames.push('Peserta');
    participantScores.push(0);
  }

  const winnerName = (
    session.winnerName ||
    (session.isDraw ? 'Seri' : participantNames[0]) ||
    'Peserta'
  )
    .trim()
    .slice(0, 80);

  const rawClassId = session.settings.classId?.trim();
  const validClassId =
    rawClassId && !rawClassId.startsWith('demo-') ? sanitizeDocId(rawClassId) : undefined;

  const sessionPayload: Record<string, unknown> = {
    playerUid: uid,
    sessionId: safeSessionId,
    mode: session.mode,
    arenaId: (session.arenaId || 'sunlight-island').slice(0, 60),
    durationSeconds: Math.max(0, Math.min(86400, Math.floor(session.durationSeconds || 0))),
    winnerName,
    isDraw: Boolean(session.isDraw),
    participantNames,
    participantScores,
    completedStages,
    masteredTopics: (session.masteredTopics || []).slice(0, 10),
    reviewTopics: (session.reviewTopics || []).slice(0, 10),
    completedAt: (session.completedAt || new Date().toISOString()).slice(0, 40),
    updatedAt: rtdbServerTimestamp(),
  };
  if (validClassId) {
    sessionPayload.classId = validClassId;
  }

  // Strictly write ONLY inside `leaderboard/${uid}/...` to match Rules:
  // rules.leaderboard.$uid -> ".write": "auth != null && auth.uid === $uid"
  const updatesUnderUid: Record<string, unknown> = {
    [`sessions/${safeSessionId}`]: sessionPayload,
  };

  if (session.settings.saveToLeaderboard !== false) {
    if (session.mode === 'solo' && session.participants[0]) {
      const p = session.participants[0];
      const entryId = sanitizeDocId(`lb_${safeSessionId}_${p.participantId || 'solo'}`);
      const playerName = (p.name || 'Penjelajah Aqua').trim().slice(0, 80) || 'Penjelajah Aqua';
      const entryPayload: Record<string, unknown> = {
        playerUid: uid,
        sessionId: safeSessionId,
        mode: 'solo',
        playerName,
        participantName: playerName,
        avatar: sanitizeAvatar(p.avatar),
        isDraw: false,
        isWinner: true,
        score: Math.max(0, Math.min(1000000, Math.floor(p.score || 0))),
        accuracy: Math.max(0, Math.min(100, Math.floor(p.accuracy || 0))),
        durationSeconds: Math.max(0, Math.min(86400, Math.floor(session.durationSeconds || 0))),
        correctCount: Math.max(0, Math.min(500, Math.floor(p.correctCount || 0))),
        wrongCount: Math.max(0, Math.min(500, Math.floor(p.wrongCount || 0))),
        completedStages,
        playedAt: (session.completedAt || new Date().toISOString()).slice(0, 40),
        updatedAt: rtdbServerTimestamp(),
      };
      if (validClassId) {
        entryPayload.classId = validClassId;
        if (className?.trim()) {
          entryPayload.className = className.trim().slice(0, 120);
        }
      }
      updatesUnderUid[`entries/${entryId}`] = entryPayload;
    } else if ((session.mode === 'duel' || session.mode === 'squad') && session.participants.length >= 2) {
      const [first, second] = session.participants;
      const pairs = [
        { self: first, opp: second, tag: session.mode === 'duel' ? 'p1' : 't1' },
        { self: second, opp: first, tag: session.mode === 'duel' ? 'p2' : 't2' },
      ];
      pairs.forEach(({ self, opp, tag }) => {
        const entryId = sanitizeDocId(`lb_${safeSessionId}_${tag}`);
        const selfName =
          (session.mode === 'squad' ? self.teamName || self.name : self.name)
            .trim()
            .slice(0, 80) || 'Peserta';
        const oppName =
          (session.mode === 'squad' ? opp.teamName || opp.name : opp.name)
            .trim()
            .slice(0, 80) || 'Lawan';

        const entryPayload: Record<string, unknown> = {
          playerUid: uid,
          sessionId: safeSessionId,
          mode: session.mode,
          playerName: selfName,
          participantName: selfName,
          avatar: sanitizeAvatar(self.avatar),
          opponentName: oppName,
          opponentScore: Math.max(0, Math.min(1000000, Math.floor(opp.score || 0))),
          isDraw: Boolean(session.isDraw),
          isWinner: !session.isDraw && Number(self.score) > Number(opp.score),
          score: Math.max(0, Math.min(1000000, Math.floor(self.score || 0))),
          accuracy: Math.max(0, Math.min(100, Math.floor(self.accuracy || 0))),
          durationSeconds: Math.max(0, Math.min(86400, Math.floor(session.durationSeconds || 0))),
          correctCount: Math.max(0, Math.min(500, Math.floor(self.correctCount || 0))),
          wrongCount: Math.max(0, Math.min(500, Math.floor(self.wrongCount || 0))),
          completedStages,
          playedAt: (session.completedAt || new Date().toISOString()).slice(0, 40),
          updatedAt: rtdbServerTimestamp(),
        };
        if (session.mode === 'squad') {
          entryPayload.teamName = selfName;
        }
        if (validClassId) {
          entryPayload.classId = validClassId;
          if (className?.trim()) {
            entryPayload.className = className.trim().slice(0, 120);
          }
        }
        updatesUnderUid[`entries/${entryId}`] = entryPayload;
      });
    } else if (session.mode === 'squad' && session.participants[0]) {
      const t1 = session.participants[0];
      const entryId = sanitizeDocId(`lb_${safeSessionId}_t1`);
      const teamName = (t1.teamName || t1.name || 'Tim Samudra').trim().slice(0, 80);
      const entryPayload: Record<string, unknown> = {
        playerUid: uid,
        sessionId: safeSessionId,
        mode: 'squad',
        playerName: teamName,
        participantName: teamName,
        teamName,
        avatar: sanitizeAvatar(t1.avatar),
        isDraw: false,
        isWinner: true,
        score: Math.max(0, Math.min(1000000, Math.floor(t1.score || 0))),
        accuracy: Math.max(0, Math.min(100, Math.floor(t1.accuracy || 0))),
        durationSeconds: Math.max(0, Math.min(86400, Math.floor(session.durationSeconds || 0))),
        correctCount: Math.max(0, Math.min(500, Math.floor(t1.correctCount || 0))),
        wrongCount: Math.max(0, Math.min(500, Math.floor(t1.wrongCount || 0))),
        completedStages,
        playedAt: (session.completedAt || new Date().toISOString()).slice(0, 40),
        updatedAt: rtdbServerTimestamp(),
      };
      if (validClassId) {
        entryPayload.classId = validClassId;
        if (className?.trim()) {
          entryPayload.className = className.trim().slice(0, 120);
        }
      }
      updatesUnderUid[`entries/${entryId}`] = entryPayload;
    }
  }

  try {
    await Promise.race([
      update(ref(rtdb, writeBasePath), updatesUnderUid),
      new Promise<never>((_, reject) =>
        window.setTimeout(() => reject(new Error('RTDB_TIMEOUT_OFFLINE')), 5500),
      ),
    ]);
    return { synced: true, uid, path: writeBasePath };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('RTDB_TIMEOUT_OFFLINE')) {
      return {
        synced: false,
        uid,
        path: writeBasePath,
        reason: 'offline',
        errorMessage: `Koneksi lambat atau offline saat menulis ke path ${writeBasePath}. Data lokal tetap aman dan akan dikirim ulang otomatis.`,
      };
    }
    if (message.toLowerCase().includes('permission_denied')) {
      return {
        synced: false,
        uid,
        path: writeBasePath,
        reason: 'permission-denied',
        errorMessage: `PERMISSION_DENIED saat menulis ke path /${writeBasePath} (UID aktif: ${uid}). Pastikan Rules Firebase mengizinkan ".write": "auth != null && auth.uid === $uid" di node leaderboard/$uid.`,
      };
    }
    return {
      synced: false,
      uid,
      path: writeBasePath,
      reason: 'error',
      errorMessage: `Gagal menulis ke path /${writeBasePath}: ${message}`,
    };
  }
}

function parseEntryRecord(
  entryKey: string,
  ownerUid: string,
  data: Record<string, unknown>,
): LeaderboardEntry {
  return {
    id: entryKey,
    sessionId: String(data.sessionId || entryKey),
    playerUid: String(data.playerUid || ownerUid || ''),
    mode: (data.mode as GameMode) || 'solo',
    participantName: String(data.participantName || data.playerName || 'Peserta'),
    avatar: sanitizeAvatar(data.avatar as GameAvatarId),
    teamName: data.teamName ? String(data.teamName) : undefined,
    opponentName: data.opponentName ? String(data.opponentName) : undefined,
    opponentScore:
      typeof data.opponentScore === 'number' ? Number(data.opponentScore) : undefined,
    isDraw: Boolean(data.isDraw),
    isWinner: Boolean(data.isWinner),
    score: Number(data.score || 0),
    accuracy: Number(data.accuracy || 0),
    durationSeconds: Number(data.durationSeconds || 0),
    correctCount: Number(data.correctCount || 0),
    wrongCount: Number(data.wrongCount || 0),
    completedStages: Array.isArray(data.completedStages)
      ? data.completedStages.map(String)
      : undefined,
    classId: data.classId ? String(data.classId) : undefined,
    className: data.className ? String(data.className) : undefined,
    playedAt: String(data.playedAt || new Date().toISOString()),
    storageMode: 'rtdb',
  };
}

function parseSessionRecord(
  sessKey: string,
  ownerUid: string,
  data: Record<string, unknown>,
): GameSessionRecord {
  const names: string[] = Array.isArray(data.participantNames)
    ? data.participantNames.map((n: unknown) => String(n))
    : ['Peserta'];
  const scores: number[] = Array.isArray(data.participantScores)
    ? data.participantScores.map((s: unknown) => Number(s))
    : [0];
  const mode = (data.mode as GameMode) || 'solo';

  const participants: GameParticipantResult[] = names.map((name: string, idx: number) => ({
    participantId:
      mode === 'solo' ? 'solo' : mode === 'duel' ? `p${idx + 1}` : `t${idx + 1}`,
    name,
    teamName: mode === 'squad' ? name : undefined,
    avatar: idx === 0 ? 'aqua' : 'sunny',
    score: scores[idx] ?? 0,
    speedBonus: 0,
    specialBonus: 0,
    collaborationBonus: 0,
    correctCount: 0,
    wrongCount: 0,
    totalAnswered: 0,
    accuracy: 100,
    totalTimeMs: Number(data.durationSeconds || 0) * 1000,
  }));

  return {
    sessionId: String(data.sessionId || sessKey),
    playerUid: String(data.playerUid || ownerUid || ''),
    mode,
    status: 'completed',
    arenaId: (data.arenaId as RegionId) || 'sunlight-island',
    completedStages: Array.isArray(data.completedStages)
      ? data.completedStages.map(String)
      : undefined,
    startedAt: String(data.completedAt || new Date().toISOString()),
    completedAt: String(data.completedAt || new Date().toISOString()),
    durationSeconds: Number(data.durationSeconds || 0),
    settings: {
      questionCount: 10,
      difficulty: 'progressive',
      topics: ['Evaporasi', 'Kondensasi', 'Presipitasi', 'Pengumpulan', 'Transpirasi'],
      challengeTypes: ['quick-quiz'],
      timeLimitSeconds: 20,
      arenaMode: 'random',
      shuffleQuestions: true,
      duelSimultaneous: true,
      squadTeam1Name: names[0] || 'TEAM AQUA',
      squadTeam2Name: names[1] || 'TEAM OCEAN',
      squadMemberCount: 4,
      enableTieBreaker: true,
      saveToLeaderboard: true,
      classId: data.classId ? String(data.classId) : undefined,
    },
    participants,
    answers: [],
    winnerName: data.winnerName ? String(data.winnerName) : undefined,
    isDraw: Boolean(data.isDraw),
    masteredTopics: Array.isArray(data.masteredTopics)
      ? (data.masteredTopics as WaterCycleTopic[])
      : [],
    reviewTopics: Array.isArray(data.reviewTopics)
      ? (data.reviewTopics as WaterCycleTopic[])
      : [],
    storageMode: 'rtdb',
    syncedToRealtimeDb: true,
  };
}

export function subscribeRealtimeLeaderboardData(
  onData: (payload: {
    entries: LeaderboardEntry[];
    sessions: GameSessionRecord[];
  }) => void,
  onError?: (errType: 'permission-denied' | 'error', message: string) => void,
) {
  const lbRootRef = ref(rtdb, 'leaderboard');
  return onValue(
    lbRootRef,
    (snapshot) => {
      const entries: LeaderboardEntry[] = [];
      const sessions: GameSessionRecord[] = [];

      snapshot.forEach((uidSnap) => {
        const ownerUid = uidSnap.key || '';

        const entriesSnap = uidSnap.child('entries');
        if (entriesSnap.exists()) {
          entriesSnap.forEach((entrySnap) => {
            const val = entrySnap.val();
            if (!val || typeof val !== 'object') return;
            entries.push(
              parseEntryRecord(
                entrySnap.key || `${ownerUid}_${entries.length}`,
                ownerUid,
                val as Record<string, unknown>,
              ),
            );
          });
        }

        const sessionsSnap = uidSnap.child('sessions');
        if (sessionsSnap.exists()) {
          sessionsSnap.forEach((sessSnap) => {
            const val = sessSnap.val();
            if (!val || typeof val !== 'object') return;
            sessions.push(
              parseSessionRecord(
                sessSnap.key || `${ownerUid}_sess_${sessions.length}`,
                ownerUid,
                val as Record<string, unknown>,
              ),
            );
          });
        }

        // Also parse any flat entry written directly under leaderboard/$uid/$itemId
        uidSnap.forEach((childSnap) => {
          const key = childSnap.key || '';
          if (key === 'entries' || key === 'sessions') return;
          const val = childSnap.val();
          if (val && typeof val === 'object' && 'score' in val) {
            entries.push(
              parseEntryRecord(
                key || `${ownerUid}_${entries.length}`,
                ownerUid,
                val as Record<string, unknown>,
              ),
            );
          }
        });
      });

      onData({ entries, sessions });
    },
    (error) => {
      const msg = error?.message || String(error);
      if (msg.toLowerCase().includes('permission_denied')) {
        onError?.(
          'permission-denied',
          'PERMISSION_DENIED saat membaca path /leaderboard. Pastikan Firebase Realtime Database Rules memiliki ".read": true pada node leaderboard.',
        );
      } else {
        onError?.('error', `Gagal membaca path /leaderboard: ${msg}`);
      }
    },
  );
}



