import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { firebaseAuth } from './firebaseAuth';

const auth = firebaseAuth;

export const GOOGLE_TASKS_SCOPES = ['https://www.googleapis.com/auth/tasks'];

const provider = new GoogleAuthProvider();
for (const scope of GOOGLE_TASKS_SCOPES) {
  provider.addScope(scope);
}

// In-memory access token cache (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export interface GoogleTaskList {
  id: string;
  title: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
  updated?: string;
}

export const initGoogleAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const signInWithGoogleTasks = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Tasks access token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getGoogleAccessToken = (): string | null => cachedAccessToken;

export const getCurrentGoogleUser = (): User | null => auth.currentUser;

export const signOutGoogleTasks = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};

async function tasksFetch(url: string, options: RequestInit = {}) {
  if (!cachedAccessToken) {
    throw new Error('AUTH_REQUIRED');
  }
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${cachedAccessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('AUTH_REQUIRED');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Google Tasks API error (${res.status})`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export async function fetchTaskLists(): Promise<GoogleTaskList[]> {
  const data = await tasksFetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists');
  return data?.items || [];
}

export async function fetchTasks(taskListId: string): Promise<GoogleTaskItem[]> {
  const data = await tasksFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks?showCompleted=true&showHidden=true`
  );
  return data?.items || [];
}

export async function createGoogleTask(
  taskListId: string,
  title: string,
  notes?: string,
  dueIso?: string
): Promise<GoogleTaskItem> {
  const body: Record<string, string> = { title };
  if (notes) body.notes = notes;
  if (dueIso) body.due = new Date(dueIso).toISOString();
  return tasksFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
}

export async function updateGoogleTaskStatus(
  taskListId: string,
  taskId: string,
  completed: boolean
): Promise<GoogleTaskItem> {
  return tasksFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        status: completed ? 'completed' : 'needsAction',
        completed: completed ? new Date().toISOString() : null,
      }),
    }
  );
}

export async function deleteGoogleTask(taskListId: string, taskId: string): Promise<void> {
  await tasksFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'DELETE',
    }
  );
}
