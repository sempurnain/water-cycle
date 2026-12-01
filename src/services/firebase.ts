import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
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
  limit,
  onSnapshot,
  writeBatch,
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
    await setDoc(doc(db, 'students', student.id), {
      teacherId: student.teacherId,
      classId: student.classId,
      nickname: student.nickname.slice(0, 60),
      studentNumber: student.studentNumber.slice(0, 20),
      totalScore: Math.max(0, Math.floor(student.totalScore)),
      totalStars: Math.max(0, Math.floor(student.totalStars)),
      level: Math.max(1, Math.floor(student.level)),
      evaluationAverage: Math.max(0, Math.min(100, Math.floor(student.evaluationAverage))),
      missionsCompleted: Math.max(0, Math.min(50, Math.floor(student.missionsCompleted))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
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

export async function saveGameSessionAndLeaderboardToFirestore(
  session: GameSessionRecord,
  className?: string,
): Promise<{ synced: boolean; reason?: 'auth-required' | 'disabled' | 'error'; errorMessage?: string }> {
  if (session.status !== 'completed') {
    return { synced: false, reason: 'disabled' };
  }
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { synced: false, reason: 'auth-required' };
  }

  const safeSessionId = sanitizeDocId(session.sessionId);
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

  const sessionPayload: Record<string, unknown> = {
    teacherId: user.uid,
    sessionId: safeSessionId,
    mode: session.mode,
    arenaId: (session.arenaId || 'sunlight-island').slice(0, 60),
    durationSeconds: Math.max(0, Math.min(86400, Math.floor(session.durationSeconds || 0))),
    winnerName,
    isDraw: Boolean(session.isDraw),
    isPublic: true,
    participantNames,
    participantScores,
    masteredTopics: (session.masteredTopics || []).slice(0, 10),
    reviewTopics: (session.reviewTopics || []).slice(0, 10),
    completedAt: (session.completedAt || new Date().toISOString()).slice(0, 40),
    createdAt: serverTimestamp(),
  };

  const rawClassId = session.settings.classId?.trim();
  if (rawClassId && !rawClassId.startsWith('demo-')) {
    sessionPayload.classId = sanitizeDocId(rawClassId);
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'game_sessions', safeSessionId), sessionPayload);

    if (session.settings.saveToLeaderboard !== false) {
      if (session.mode === 'solo' && session.participants[0]) {
        const p = session.participants[0];
        const entryId = sanitizeDocId(`lb_${safeSessionId}_${p.participantId || 'solo'}`);
        const entryPayload: Record<string, unknown> = {
          teacherId: user.uid,
          sessionId: safeSessionId,
          mode: 'solo',
          participantName: (p.name || 'Penjelajah Aqua').trim().slice(0, 80) || 'Penjelajah Aqua',
          avatar: sanitizeAvatar(p.avatar),
          isDraw: false,
          isWinner: true,
          isPublic: true,
          score: Math.max(0, Math.min(1000000, Math.floor(p.score || 0))),
          accuracy: Math.max(0, Math.min(100, Math.floor(p.accuracy || 0))),
          durationSeconds: Math.max(0, Math.min(86400, Math.floor(session.durationSeconds || 0))),
          correctCount: Math.max(0, Math.min(500, Math.floor(p.correctCount || 0))),
          wrongCount: Math.max(0, Math.min(500, Math.floor(p.wrongCount || 0))),
          playedAt: (session.completedAt || new Date().toISOString()).slice(0, 40),
          createdAt: serverTimestamp(),
        };
        if (rawClassId && !rawClassId.startsWith('demo-')) {
          entryPayload.classId = sanitizeDocId(rawClassId);
          if (className?.trim()) {
            entryPayload.className = className.trim().slice(0, 120);
          }
        }
        batch.set(doc(db, 'leaderboard_entries', entryId), entryPayload);
      } else if ((session.mode === 'duel' || session.mode === 'squad') && session.participants.length >= 2) {
        const [first, second] = session.participants;
        const pairs = [
          { self: first, opp: second, tag: session.mode === 'duel' ? 'p1' : 't1' },
          { self: second, opp: first, tag: session.mode === 'duel' ? 'p2' : 't2' },
        ];
        pairs.forEach(({ self, opp, tag }) => {
          const entryId = sanitizeDocId(`lb_${safeSessionId}_${tag}`);
          const selfName = (
            session.mode === 'squad' ? self.teamName || self.name : self.name
          )
            .trim()
            .slice(0, 80) || 'Peserta';
          const oppName = (
            session.mode === 'squad' ? opp.teamName || opp.name : opp.name
          )
            .trim()
            .slice(0, 80) || 'Lawan';

          const entryPayload: Record<string, unknown> = {
            teacherId: user.uid,
            sessionId: safeSessionId,
            mode: session.mode,
            participantName: selfName,
            avatar: sanitizeAvatar(self.avatar),
            opponentName: oppName,
            opponentScore: Math.max(0, Math.min(1000000, Math.floor(opp.score || 0))),
            isDraw: Boolean(session.isDraw),
            isWinner: !session.isDraw && Number(self.score) > Number(opp.score),
            isPublic: true,
            score: Math.max(0, Math.min(1000000, Math.floor(self.score || 0))),
            accuracy: Math.max(0, Math.min(100, Math.floor(self.accuracy || 0))),
            durationSeconds: Math.max(0, Math.min(86400, Math.floor(session.durationSeconds || 0))),
            correctCount: Math.max(0, Math.min(500, Math.floor(self.correctCount || 0))),
            wrongCount: Math.max(0, Math.min(500, Math.floor(self.wrongCount || 0))),
            playedAt: (session.completedAt || new Date().toISOString()).slice(0, 40),
            createdAt: serverTimestamp(),
          };
          if (session.mode === 'squad') {
            entryPayload.teamName = selfName;
          }
          if (rawClassId && !rawClassId.startsWith('demo-')) {
            entryPayload.classId = sanitizeDocId(rawClassId);
            if (className?.trim()) {
              entryPayload.className = className.trim().slice(0, 120);
            }
          }
          batch.set(doc(db, 'leaderboard_entries', entryId), entryPayload);
        });
      }
    }

    await batch.commit();
    return { synced: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('Gagal menyinkronkan leaderboard ke Firestore:', message);
    return { synced: false, reason: 'error', errorMessage: message };
  }
}

export function subscribePublicLeaderboard(
  onData: (entries: LeaderboardEntry[]) => void,
  onStatusError?: (errType: 'permission-denied' | 'offline') => void,
) {
  const q = query(
    collection(db, 'leaderboard_entries'),
    where('isPublic', '==', true),
    limit(120),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: LeaderboardEntry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          sessionId: String(data.sessionId || d.id),
          mode: (data.mode as GameMode) || 'solo',
          participantName: String(data.participantName || 'Peserta'),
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
          classId: data.classId ? String(data.classId) : undefined,
          className: data.className ? String(data.className) : undefined,
          playedAt: String(data.playedAt || new Date().toISOString()),
          storageMode: 'firestore',
        };
      });
      onData(list);
    },
    (error) => {
      const code = (error as { code?: string })?.code || '';
      if (code === 'permission-denied') {
        onStatusError?.('permission-denied');
      } else {
        onStatusError?.('offline');
      }
    },
  );
}

export function subscribePublicGameSessions(
  onData: (sessions: GameSessionRecord[]) => void,
  onStatusError?: (errType: 'permission-denied' | 'offline') => void,
) {
  const q = query(
    collection(db, 'game_sessions'),
    where('isPublic', '==', true),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: GameSessionRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const names = Array.isArray(data.participantNames)
          ? data.participantNames.map(String)
          : ['Peserta'];
        const scores = Array.isArray(data.participantScores)
          ? data.participantScores.map(Number)
          : [0];
        const mode = (data.mode as GameMode) || 'solo';

        const participants: GameParticipantResult[] = names.map((name, idx) => ({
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
          sessionId: String(data.sessionId || d.id),
          mode,
          status: 'completed',
          arenaId: (data.arenaId as RegionId) || 'sunlight-island',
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
          storageMode: 'firestore',
          syncedToFirestore: true,
        };
      });
      onData(list);
    },
    (error) => {
      const code = (error as { code?: string })?.code || '';
      if (code === 'permission-denied') {
        onStatusError?.('permission-denied');
      } else {
        onStatusError?.('offline');
      }
    },
  );
}

