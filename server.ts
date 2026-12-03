import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  FunctionDeclaration,
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  ThinkingLevel,
  Type,
} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const CREATOR_EMAIL = 'shayma1505sayed@gmail.com';
const FIREBASE_PROJECT_ID = (() => {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (cfg.projectId) return cfg.projectId;
    }
  } catch {
    // ignore missing config
  }
  return 'gen-lang-client-0259216700';
})();

type AccountType = 'CREATOR' | 'USER';
type ProfileThemeId = 'silver-ice' | 'frost-white' | 'midnight-aurora' | 'arctic-slate';

interface PolarProfileRecord {
  uid: string;
  email: string;
  emailVerified: boolean;
  authProvider: 'google' | 'polar-account';
  accountType: AccountType;
  badge: 'Official Creator' | null;
  role: string;
  creatorDashboardEnabled: boolean;
  displayName: string;
  avatarUrl: string;
  bio: string;
  profileTheme: ProfileThemeId;
  profileAccent: 'ice' | 'arctic' | 'silver' | 'aurora' | 'indigo';
  osPreferences: Record<string, unknown>;
  appSettings: Record<string, unknown>;
  onboardingCompleted: boolean;
  primaryOsChoice: 'pending' | 'polar' | 'current';
  createdAt: number;
  updatedAt: number;
}

interface PolarAccountRecord {
  id: string;
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: number;
}

interface CreatorAnnouncement {
  id: string;
  title: string;
  message: string;
  authorName: string;
  authorEmail: string;
  createdAt: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'polar-accounts.json');
const PROFILES_FILE = path.join(DATA_DIR, 'polar-profiles.json');
const ANNOUNCEMENTS_FILE = path.join(DATA_DIR, 'polar-announcements.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

let memoryAccounts: PolarAccountRecord[] = [];
let memoryProfiles: Record<string, PolarProfileRecord> = {};
let memoryAnnouncements: CreatorAnnouncement[] = [];

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadPolarAccounts(): PolarAccountRecord[] {
  try {
    if (fs.existsSync(ACCOUNTS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ACCOUNTS_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        memoryAccounts = parsed;
        return parsed;
      }
    }
  } catch {
    // fallback to memory
  }
  return memoryAccounts;
}

function savePolarAccounts(accounts: PolarAccountRecord[]) {
  memoryAccounts = accounts;
  try {
    ensureDataDir();
    fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(accounts, null, 2), 'utf8');
  } catch {
    // ignore read-only fs
  }
}

function loadProfilesMap(): Record<string, PolarProfileRecord> {
  try {
    if (fs.existsSync(PROFILES_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PROFILES_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        memoryProfiles = parsed as Record<string, PolarProfileRecord>;
        return memoryProfiles;
      }
    }
  } catch {
    // fallback to memory
  }
  return memoryProfiles;
}

function saveProfilesMap(map: Record<string, PolarProfileRecord>) {
  memoryProfiles = map;
  try {
    ensureDataDir();
    fs.writeFileSync(PROFILES_FILE, JSON.stringify(map, null, 2), 'utf8');
  } catch {
    // ignore read-only fs
  }
}

function loadAnnouncements(): CreatorAnnouncement[] {
  try {
    if (fs.existsSync(ANNOUNCEMENTS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ANNOUNCEMENTS_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        memoryAnnouncements = parsed;
        return parsed;
      }
    }
  } catch {
    // fallback
  }
  return memoryAnnouncements;
}

function saveAnnouncements(list: CreatorAnnouncement[]) {
  memoryAnnouncements = list;
  try {
    ensureDataDir();
    fs.writeFileSync(ANNOUNCEMENTS_FILE, JSON.stringify(list, null, 2), 'utf8');
  } catch {
    // ignore read-only fs
  }
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { salt: usedSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

interface VerifiedSessionClaims {
  sub: string;
  email: string;
  emailVerified: boolean;
  authProvider: 'google' | 'polar-account';
  accountType: AccountType;
  name: string;
  exp: number;
}

function signSessionToken(profile: PolarProfileRecord): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: profile.uid,
      email: profile.email,
      emailVerified: profile.emailVerified,
      authProvider: profile.authProvider,
      accountType: profile.accountType,
      name: profile.displayName,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): VerifiedSessionClaims | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Partial<VerifiedSessionClaims>;
    if (!decoded.sub || !decoded.email || !decoded.exp || decoded.exp < Date.now()) return null;
    // Re-verify Creator invariant from trusted claims
    const isCreator =
      decoded.authProvider === 'google' &&
      decoded.emailVerified === true &&
      decoded.email.toLowerCase() === CREATOR_EMAIL;
    return {
      sub: decoded.sub,
      email: decoded.email.toLowerCase(),
      emailVerified: Boolean(decoded.emailVerified),
      authProvider: decoded.authProvider === 'google' ? 'google' : 'polar-account',
      accountType: isCreator ? 'CREATOR' : 'USER',
      name: decoded.name || decoded.email,
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}

// Cryptographic Firebase Google ID Token verification (RS256 against Google SecureToken X.509 certs)
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  if (Object.keys(cachedCerts).length > 0 && Date.now() < certsExpiresAt) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    { signal: AbortSignal.timeout(5000) }
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Google public verification certificates.');
  }
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Math.min(3600, Math.max(60, Number(maxAgeMatch[1]))) : 300;
  certsExpiresAt = Date.now() + ttlSec * 1000;
  cachedCerts = (await resp.json()) as Record<string, string>;
  return cachedCerts;
}

async function verifyFirebaseGoogleIdToken(idToken: string): Promise<{
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string;
}> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Google ID token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid token algorithm or key identifier.');
  }

  let certs = await fetchGooglePublicCerts();
  let certPem = certs[header.kid];
  if (!certPem) {
    certsExpiresAt = 0;
    certs = await fetchGooglePublicCerts();
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('Google ID token signing certificate not recognized.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureValid = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
  if (!signatureValid) {
    throw new Error('Google ID token signature verification failed.');
  }

  const claims = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
    firebase?: { sign_in_provider?: string };
  };

  const nowSec = Math.floor(Date.now() / 1000);
  if (claims.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Token audience does not match this POLAR OS project.');
  }
  if (claims.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Token issuer is invalid.');
  }
  if (!claims.sub || typeof claims.sub !== 'string' || claims.sub.length > 128) {
    throw new Error('Token subject is invalid.');
  }
  if (!claims.exp || claims.exp <= nowSec) {
    throw new Error('Your Google session has expired. Please sign in again.');
  }
  if ((claims.iat && claims.iat > nowSec + 300) || (claims.auth_time && claims.auth_time > nowSec + 300)) {
    throw new Error('Token timestamp is invalid.');
  }
  if (claims.firebase?.sign_in_provider !== 'google.com') {
    throw new Error('Authentication provider must be a verified Google account.');
  }

  const email = String(claims.email || '').trim().toLowerCase();
  if (!email || claims.email_verified !== true) {
    throw new Error('Only verified Google email addresses are permitted.');
  }

  return {
    uid: claims.sub,
    email,
    emailVerified: true,
    name: String(claims.name || email.split('@')[0]).trim().slice(0, 80),
    picture: String(claims.picture || '').trim().slice(0, 600),
  };
}

function isCreatorVerified(profile: PolarProfileRecord): boolean {
  return (
    profile.authProvider === 'google' &&
    profile.emailVerified === true &&
    profile.email.toLowerCase() === CREATOR_EMAIL
  );
}

function sanitizeAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https:\/\/[^\s]+$/i.test(trimmed) && trimmed.length <= 800) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) && trimmed.length <= 1_600_000) {
    return trimmed;
  }
  return null;
}

function extractBearerClaims(req: Request): VerifiedSessionClaims | null {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;
  return verifySessionToken(token);
}

function computeCreatorFlag(email: string, emailVerified: boolean, provider: 'google' | 'polar-account'): boolean {
  return provider === 'google' && emailVerified === true && email.toLowerCase() === CREATOR_EMAIL;
}

const OS_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'open_polar_browser',
    description:
      'Open POLAR Browser to search the web or navigate to a specific website URL inside POLAR OS.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        queryOrUrl: {
          type: Type.STRING,
          description: 'Search query or full https:// URL to open in POLAR Browser.',
        },
      },
      required: ['queryOrUrl'],
    },
  },
  {
    name: 'open_polar_app',
    description: 'Launch or focus a built-in application inside POLAR OS.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        appId: {
          type: Type.STRING,
          description:
            'App identifier: ai, browser, maps, mail, files, notes, calendar, gallery, music, weather, calculator, clock, camera, terminal, store, settings, control, or worlds.',
        },
      },
      required: ['appId'],
    },
  },
  {
    name: 'open_polar_maps',
    description: 'Open POLAR Maps to search places, view interactive Google Maps, or get directions.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Place name, city, or address to search inside POLAR Maps.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'update_os_appearance',
    description: 'Change POLAR OS theme mode (light/dark) or desktop wallpaper.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        theme: {
          type: Type.STRING,
          description: 'Either "light" or "dark".',
        },
        wallpaperId: {
          type: Type.STRING,
          description: 'Wallpaper ID: "glacier", "frost", or "aurora".',
        },
      },
    },
  },
  {
    name: 'create_polar_note',
    description: 'Create and save a new note inside POLAR Notes.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Title of the note.' },
        content: { type: Type.STRING, description: 'Body content of the note.' },
      },
      required: ['title', 'content'],
    },
  },
  {
    name: 'compose_polar_mail',
    description: 'Open POLAR Mail composer pre-filled with recipient, subject, and body.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        to: { type: Type.STRING, description: 'Recipient email address.' },
        subject: { type: Type.STRING, description: 'Email subject line.' },
        body: { type: Type.STRING, description: 'Email body text.' },
      },
      required: ['subject', 'body'],
    },
  },
  {
    name: 'create_calendar_event',
    description: 'Schedule a new event in POLAR Calendar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Event title.' },
        date: { type: Type.STRING, description: 'Date in YYYY-MM-DD format.' },
        time: { type: Type.STRING, description: 'Time in HH:MM 24-hour format.' },
      },
      required: ['title'],
    },
  },
];

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getBetaAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let cachedTtsAi: GoogleGenAI | null = null;
function getTtsAiClient() {
  if (!cachedTtsAi) {
    cachedTtsAi = getBetaAiClient();
  }
  return cachedTtsAi;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  let raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; code?: number } };
    if (parsed?.error?.message) {
      raw = parsed.error.message;
    }
  } catch {
    // raw wasn't JSON
  }

  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message: 'API access denied or invalid key. Please verify your Gemini API key in Settings > Secrets.',
    };
  }
  if (
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('429') ||
    raw.toLowerCase().includes('quota') ||
    raw.toLowerCase().includes('billing')
  ) {
    return {
      status: 429,
      message:
        'This premium model requires a billing-enabled Gemini API key in Settings > Secrets. Standard models like Gemini 4 Hydrogen and Flash Lite remain active.',
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.toLowerCase().includes('high demand')) {
    return {
      status: 503,
      message: 'The AI model is experiencing temporary high demand. Please retry in a moment.',
    };
  }
  return { status: 500, message: raw || 'AI service encountered an unexpected error.' };
}

function isTransientUnavailable(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('503') || msg.includes('UNAVAILABLE') || msg.toLowerCase().includes('high demand');
}

async function generateWithResilience(
  ai: GoogleGenAI,
  params: {
    model: string;
    contents: unknown;
    config?: Record<string, unknown>;
  }
) {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: params.model,
        contents: params.contents as never,
        config: params.config as never,
      });
      return { response, usedModel: params.model };
    } catch (err) {
      lastErr = err;
      if (!isTransientUnavailable(err)) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
    }
  }

  // If gemini-4-hydrogen is temporarily experiencing a 503 demand spike, fail over cleanly to gemini-3.1-flash-lite
  if (params.model === 'gemini-4-hydrogen' && isTransientUnavailable(lastErr)) {
    const fallbackConfig = { ...(params.config || {}) };
    delete fallbackConfig.thinkingConfig;
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: params.contents as never,
      config: fallbackConfig as never,
    });
    return { response, usedModel: 'gemini-3.1-flash-lite' };
  }

  throw lastErr;
}

function isQuotaOrBillingError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('429') ||
    msg.toLowerCase().includes('quota') ||
    msg.toLowerCase().includes('billing')
  );
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

async function performLiveWebSearch(query: string): Promise<{
  sources: Array<{ title: string; uri: string }>;
  context: string;
}> {
  const sources: Array<{ title: string; uri: string }> = [];
  const snippets: string[] = [];

  const [wikiRes, newsRes] = await Promise.allSettled([
    fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        query
      )}&format=json&srlimit=4`,
      { headers: { 'User-Agent': 'PolarOS/1.0' }, signal: AbortSignal.timeout(2800) }
    ),
    fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(
        query
      )}&hl=en-US&gl=US&ceid=US:en`,
      { headers: { 'User-Agent': 'PolarOS/1.0' }, signal: AbortSignal.timeout(2800) }
    ),
  ]);

  if (wikiRes.status === 'fulfilled' && wikiRes.value.ok) {
    try {
      const json = (await wikiRes.value.json()) as {
        query?: { search?: Array<{ title: string; snippet?: string }> };
      };
      for (const item of json.query?.search || []) {
        const uri = `https://en.wikipedia.org/wiki/${encodeURIComponent(
          item.title.replace(/ /g, '_')
        )}`;
        const cleanSnippet = (item.snippet || '').replace(/<[^>]+>/g, '');
        if (!sources.some((s) => s.uri === uri)) {
          sources.push({ title: `${item.title} — Wikipedia`, uri });
        }
        snippets.push(`- [Wikipedia: ${item.title}] (${uri}): ${cleanSnippet}`);
      }
    } catch {
      // ignore malformed json
    }
  }

  if (newsRes.status === 'fulfilled' && newsRes.value.ok) {
    try {
      const xml = await newsRes.value.text();
      const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
      for (const block of items.slice(0, 5)) {
        const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
        const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
        const dateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
        const title = titleMatch ? decodeXmlEntities(titleMatch[1].trim()) : '';
        const uri = linkMatch ? decodeXmlEntities(linkMatch[1].trim()) : '';
        const pubDate = dateMatch ? dateMatch[1].trim() : '';
        if (title && uri && !sources.some((s) => s.uri === uri)) {
          sources.push({ title, uri });
          snippets.push(`- [Google News] ${title} (${pubDate}) — ${uri}`);
        }
      }
    } catch {
      // ignore malformed xml
    }
  }

  return { sources, context: snippets.join('\n') };
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, os: 'POLAR OS 1.0', creator: 'Hamdan Sayed' });
  });

  // 1. POLAR AI Chat, Multimodal Analysis, Grounding & OS Function Calling
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const {
        messages = [],
        model = 'gemini-4-hydrogen',
        useSearch = false,
        useMaps = false,
        latLng,
        systemInstruction,
        thinkingLevel = 'LOW',
        responseStyle = 'balanced',
        enableOsActions = true,
        attachments = [],
      } = req.body as {
        messages: Array<{ role: 'user' | 'model'; text: string }>;
        model?: string;
        useSearch?: boolean;
        useMaps?: boolean;
        latLng?: { latitude: number; longitude: number };
        systemInstruction?: string;
        thinkingLevel?: string;
        responseStyle?: 'simple' | 'balanced' | 'advanced';
        enableOsActions?: boolean;
        attachments?: Array<{ name: string; mimeType: string; data: string }>;
      };

      const allowedModels = new Set([
        'gemini-4-hydrogen',
        'gemini-3.1-flash-lite',
        'gemini-4-neon',
        'gemini-4-carbon',
      ]);
      const chosenModel = allowedModels.has(model) ? model : 'gemini-4-hydrogen';

      const ai = getAiClient();

      const contents = messages.map((m, idx) => {
        const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
        if (idx === messages.length - 1 && m.role === 'user' && attachments.length > 0) {
          for (const att of attachments) {
            if (att.data && att.mimeType) {
              parts.push({
                inlineData: {
                  mimeType: att.mimeType,
                  data: att.data,
                },
              });
            }
          }
        }
        parts.push({ text: m.text });
        return { role: m.role, parts };
      });

      const tools: Array<Record<string, unknown>> = [];
      let toolConfig: Record<string, unknown> | undefined;

      if (useMaps) {
        tools.push({ googleMaps: {} });
        if (latLng && typeof latLng.latitude === 'number' && typeof latLng.longitude === 'number') {
          toolConfig = {
            retrievalConfig: {
              latLng: {
                latitude: latLng.latitude,
                longitude: latLng.longitude,
              },
            },
          };
        }
      } else {
        if (useSearch) {
          tools.push({ googleSearch: {} });
        }
        if (enableOsActions) {
          tools.push({ functionDeclarations: OS_FUNCTION_DECLARATIONS });
        }
        if (useSearch && enableOsActions) {
          toolConfig = { includeServerSideToolInvocations: true };
        }
      }

      const styleGuidance =
        responseStyle === 'simple'
          ? 'Explain concepts in clear, everyday, beginner-friendly language using short analogies when helpful.'
          : responseStyle === 'advanced'
          ? 'Provide deep, technically rigorous, comprehensive explanations with formal terminology, equations, or production-level code where relevant.'
          : 'Provide clear, well-structured, accurate answers using Markdown formatting when useful.';

      const osGuidance = enableOsActions && !useMaps
        ? ' When the user explicitly asks to open an app, search in POLAR Browser, change theme/wallpaper, save a note, compose an email, or schedule a calendar event, call the matching POLAR OS function tool.'
        : '';

      const basePersona =
        systemInstruction ||
        'You are POLAR AI, the intelligent assistant built into POLAR OS 1.0 (created by Hamdan Sayed).';

      const config: Record<string, unknown> = {
        systemInstruction: `${basePersona} ${styleGuidance}${osGuidance}`,
      };

      if (tools.length > 0) config.tools = tools;
      if (toolConfig) config.toolConfig = toolConfig;

      if (chosenModel !== 'gemini-3.1-flash-lite') {
        if (thinkingLevel === 'LOW') {
          config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        } else if (thinkingLevel === 'MEDIUM') {
          config.thinkingConfig = { thinkingLevel: ThinkingLevel.MEDIUM };
        } else if (thinkingLevel === 'HIGH') {
          config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
        }
      }

      let response;
      let usedModel = chosenModel;
      let fallbackSources: Array<{ title: string; uri: string }> = [];

      try {
        const resObj = await generateWithResilience(ai, {
          model: chosenModel,
          contents,
          config,
        });
        response = resObj.response;
        usedModel = resObj.usedModel;
      } catch (err) {
        // Fallback ONLY if Gemini Grounding with Google Search hits free-tier 429 quota
        const lastUserText = [...messages].reverse().find((m) => m.role === 'user')?.text || '';
        if (useSearch && !useMaps && isQuotaOrBillingError(err) && lastUserText.trim()) {
          const live = await performLiveWebSearch(lastUserText.trim());
          fallbackSources = live.sources;
          const noSearchTools = enableOsActions
            ? [{ functionDeclarations: OS_FUNCTION_DECLARATIONS }]
            : undefined;
          const retryConfig: Record<string, unknown> = {
            ...config,
            systemInstruction: live.context
              ? `${config.systemInstruction}\n\nLive Web Search Results retrieved right now:\n${live.context}\nUse these live search results when helpful and cite factual details accurately.`
              : config.systemInstruction,
          };
          if (noSearchTools) {
            retryConfig.tools = noSearchTools;
          } else {
            delete retryConfig.tools;
          }
          delete retryConfig.toolConfig;

          const resObj = await generateWithResilience(ai, {
            model: chosenModel,
            contents,
            config: retryConfig,
          });
          response = resObj.response;
          usedModel = resObj.usedModel;
          // Ensure follow-up tool calls also omit paid googleSearch tool
          config.tools = retryConfig.tools;
          delete config.toolConfig;
        } else {
          throw err;
        }
      }

      const functionCalls = response.functionCalls || [];
      const actions = functionCalls.map((fc) => ({
        name: fc.name || '',
        args: (fc.args || {}) as Record<string, unknown>,
      }));

      // Complete tool turn if the model emitted functionCalls without text
      let replyText = response.text || '';
      const previousContent = response.candidates?.[0]?.content;
      if (functionCalls.length > 0 && !replyText.trim() && previousContent) {
        try {
          const followUp = await generateWithResilience(ai, {
            model: usedModel,
            contents: [
              ...contents,
              previousContent,
              {
                role: 'user',
                parts: functionCalls.map((fc) => ({
                  functionResponse: {
                    id: fc.id,
                    name: fc.name,
                    response: { result: 'Executed successfully in POLAR OS 1.0.' },
                  },
                })),
              },
            ],
            config,
          });
          replyText = followUp.response.text || '';
          response = followUp.response;
        } catch {
          replyText = 'Done — executed the requested action in POLAR OS.';
        }
      }

      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const webSources: Array<{ title: string; uri: string }> = [...fallbackSources];
      const mapPlaces: Array<{ title: string; uri: string; snippets: string[] }> = [];

      for (const chunk of groundingChunks) {
        const c = chunk as {
          web?: { uri?: string; title?: string };
          maps?: {
            uri?: string;
            title?: string;
            placeAnswerSources?: { reviewSnippets?: Array<{ content?: string }> };
          };
        };
        if (c.web?.uri && !webSources.some((s) => s.uri === c.web?.uri)) {
          webSources.push({ title: c.web.title || c.web.uri, uri: c.web.uri });
        }
        if (c.maps?.uri) {
          const snippets =
            c.maps.placeAnswerSources?.reviewSnippets
              ?.map((s) => s.content || '')
              .filter(Boolean) ?? [];
          mapPlaces.push({
            title: c.maps.title || 'View on Google Maps',
            uri: c.maps.uri,
            snippets,
          });
        }
      }

      res.json({
        text: replyText,
        model: usedModel,
        webSources,
        mapPlaces,
        actions,
        searchedWeb: Boolean((useSearch && !useMaps) || fallbackSources.length > 0),
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 1b. Fast Streaming POLAR AI Chat (SSE)
  app.post('/api/ai/chat-stream', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const {
        messages = [],
        model = 'gemini-4-hydrogen',
        useSearch = false,
        useMaps = false,
        latLng,
        systemInstruction,
        thinkingLevel = 'LOW',
        responseStyle = 'balanced',
        enableOsActions = true,
        attachments = [],
      } = req.body as {
        messages: Array<{ role: 'user' | 'model'; text: string }>;
        model?: string;
        useSearch?: boolean;
        useMaps?: boolean;
        latLng?: { latitude: number; longitude: number };
        systemInstruction?: string;
        thinkingLevel?: string;
        responseStyle?: 'simple' | 'balanced' | 'advanced';
        enableOsActions?: boolean;
        attachments?: Array<{ name: string; mimeType: string; data: string }>;
      };

      const allowedModels = new Set([
        'gemini-4-hydrogen',
        'gemini-3.1-flash-lite',
        'gemini-4-neon',
        'gemini-4-carbon',
      ]);
      const chosenModel = allowedModels.has(model) ? model : 'gemini-4-hydrogen';
      const ai = getAiClient();

      const contents = messages.map((m, idx) => {
        const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
        if (idx === messages.length - 1 && m.role === 'user' && attachments.length > 0) {
          for (const att of attachments) {
            if (att.data && att.mimeType) {
              parts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
            }
          }
        }
        parts.push({ text: m.text });
        return { role: m.role, parts };
      });

      const tools: Array<Record<string, unknown>> = [];
      let toolConfig: Record<string, unknown> | undefined;

      if (useMaps) {
        tools.push({ googleMaps: {} });
        if (latLng && typeof latLng.latitude === 'number' && typeof latLng.longitude === 'number') {
          toolConfig = {
            retrievalConfig: {
              latLng: { latitude: latLng.latitude, longitude: latLng.longitude },
            },
          };
        }
      } else {
        if (useSearch) tools.push({ googleSearch: {} });
        if (enableOsActions) tools.push({ functionDeclarations: OS_FUNCTION_DECLARATIONS });
        if (useSearch && enableOsActions) toolConfig = { includeServerSideToolInvocations: true };
      }

      const styleGuidance =
        responseStyle === 'simple'
          ? 'Explain concepts in clear, everyday, beginner-friendly language using short analogies when helpful.'
          : responseStyle === 'advanced'
          ? 'Provide deep, technically rigorous, comprehensive explanations with formal terminology, equations, or production-level code where relevant.'
          : 'Provide clear, well-structured, accurate, concise answers using Markdown formatting when useful.';

      const osGuidance =
        enableOsActions && !useMaps
          ? ' When the user explicitly asks to open an app, search in POLAR Browser, open POLAR Maps, change theme/wallpaper, save a note, compose an email, or schedule a calendar event, call the matching POLAR OS function tool.'
          : '';

      const basePersona =
        systemInstruction ||
        'You are POLAR AI, the ultra-fast intelligent assistant built into POLAR OS 1.0 (created by Hamdan Sayed).';

      const config: Record<string, unknown> = {
        systemInstruction: `${basePersona} ${styleGuidance}${osGuidance}`,
      };
      if (tools.length > 0) config.tools = tools;
      if (toolConfig) config.toolConfig = toolConfig;

      if (chosenModel !== 'gemini-3.1-flash-lite') {
        if (thinkingLevel === 'HIGH') {
          config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
        } else if (thinkingLevel === 'MEDIUM') {
          config.thinkingConfig = { thinkingLevel: ThinkingLevel.MEDIUM };
        } else {
          config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        }
      }

      let usedModel = chosenModel;
      const fallbackSources: Array<{ title: string; uri: string }> = [];
      const webSources: Array<{ title: string; uri: string }> = [];
      const mapPlaces: Array<{ title: string; uri: string; snippets: string[] }> = [];
      const collectedFunctionCalls: Array<{ id?: string; name?: string; args?: Record<string, unknown> }> = [];
      let fullText = '';
      let lastCandidateContent: unknown;

      const consumeStream = async (targetModel: string, targetConfig: Record<string, unknown>) => {
        const stream = await ai.models.generateContentStream({
          model: targetModel,
          contents: contents as never,
          config: targetConfig as never,
        });
        for await (const chunk of stream) {
          const piece = chunk.text || '';
          if (piece) {
            fullText += piece;
            sendEvent({ type: 'delta', text: piece });
          }
          if (chunk.functionCalls?.length) {
            for (const fc of chunk.functionCalls) {
              collectedFunctionCalls.push({
                id: fc.id,
                name: fc.name,
                args: (fc.args || {}) as Record<string, unknown>,
              });
            }
          }
          const cand = chunk.candidates?.[0];
          if (cand?.content) lastCandidateContent = cand.content;
          const chunks = cand?.groundingMetadata?.groundingChunks ?? [];
          for (const gChunk of chunks) {
            const c = gChunk as {
              web?: { uri?: string; title?: string };
              maps?: {
                uri?: string;
                title?: string;
                placeAnswerSources?: { reviewSnippets?: Array<{ content?: string }> };
              };
            };
            if (c.web?.uri && !webSources.some((s) => s.uri === c.web?.uri)) {
              webSources.push({ title: c.web.title || c.web.uri, uri: c.web.uri });
            }
            if (c.maps?.uri && !mapPlaces.some((p) => p.uri === c.maps?.uri)) {
              const snippets =
                c.maps.placeAnswerSources?.reviewSnippets
                  ?.map((s) => s.content || '')
                  .filter(Boolean) ?? [];
              mapPlaces.push({
                title: c.maps.title || 'View on Google Maps',
                uri: c.maps.uri,
                snippets,
              });
            }
          }
        }
      };

      try {
        await consumeStream(chosenModel, config);
      } catch (err) {
        const lastUserText = [...messages].reverse().find((m) => m.role === 'user')?.text || '';
        if (useSearch && !useMaps && isQuotaOrBillingError(err) && lastUserText.trim()) {
          const live = await performLiveWebSearch(lastUserText.trim());
          fallbackSources.push(...live.sources);
          const noSearchTools = enableOsActions
            ? [{ functionDeclarations: OS_FUNCTION_DECLARATIONS }]
            : undefined;
          const retryConfig: Record<string, unknown> = {
            ...config,
            systemInstruction: live.context
              ? `${config.systemInstruction}\n\nLive Web Search Results retrieved right now:\n${live.context}\nUse these live search results when helpful and cite factual details accurately.`
              : config.systemInstruction,
          };
          if (noSearchTools) retryConfig.tools = noSearchTools;
          else delete retryConfig.tools;
          delete retryConfig.toolConfig;
          await consumeStream(chosenModel, retryConfig);
          config.tools = retryConfig.tools;
          delete config.toolConfig;
        } else if (chosenModel === 'gemini-4-hydrogen' && isTransientUnavailable(err)) {
          usedModel = 'gemini-3.1-flash-lite';
          const fallbackConfig = { ...config };
          delete fallbackConfig.thinkingConfig;
          await consumeStream('gemini-3.1-flash-lite', fallbackConfig);
        } else {
          throw err;
        }
      }

      if (collectedFunctionCalls.length > 0 && !fullText.trim() && lastCandidateContent) {
        try {
          const followUp = await generateWithResilience(ai, {
            model: usedModel,
            contents: [
              ...contents,
              lastCandidateContent,
              {
                role: 'user',
                parts: collectedFunctionCalls.map((fc) => ({
                  functionResponse: {
                    id: fc.id,
                    name: fc.name,
                    response: { result: 'Executed successfully in POLAR OS 1.0.' },
                  },
                })),
              },
            ],
            config,
          });
          const fText = followUp.response.text || '';
          if (fText) {
            fullText = fText;
            sendEvent({ type: 'delta', text: fText });
          }
        } catch {
          const fallbackMsg = 'Done — executed the requested action in POLAR OS.';
          fullText = fallbackMsg;
          sendEvent({ type: 'delta', text: fallbackMsg });
        }
      }

      for (const s of fallbackSources) {
        if (!webSources.some((w) => w.uri === s.uri)) webSources.push(s);
      }

      sendEvent({
        type: 'done',
        text: fullText || 'No response received.',
        model: usedModel,
        webSources,
        mapPlaces,
        actions: collectedFunctionCalls.map((fc) => ({
          name: fc.name || '',
          args: fc.args || {},
        })),
        searchedWeb: Boolean((useSearch && !useMaps) || fallbackSources.length > 0),
      });
      res.end();
    } catch (err) {
      const formatted = formatGeminiError(err);
      sendEvent({ type: 'error', error: formatted.message });
      res.end();
    }
  });

  // 2. Analyze Document / File from POLAR Files
  app.post('/api/ai/analyze-file', async (req: Request, res: Response) => {
    try {
      const { fileName, mimeType, base64Data, textContent, question } = req.body as {
        fileName: string;
        mimeType?: string;
        base64Data?: string;
        textContent?: string;
        question?: string;
      };

      const ai = getAiClient();
      const promptText =
        question ||
        `Analyze the attached file "${fileName}". Provide: 1) Executive summary, 2) Key structured takeaways or data points, and 3) Suggested follow-up actions.`;

      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
      if (base64Data && mimeType) {
        parts.push({ inlineData: { mimeType, data: base64Data } });
      } else if (textContent) {
        parts.push({ text: `File content of ${fileName}:\n\n${textContent}` });
      }
      parts.push({ text: promptText });

      const { response } = await generateWithResilience(ai, {
        model: 'gemini-4-hydrogen',
        contents: { parts },
      });

      res.json({ analysis: response.text || '' });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. POLAR Browser Grounded Google Search & URL Context Reader
  app.post('/api/browser/explore', async (req: Request, res: Response) => {
    try {
      const { query, url } = req.body as { query?: string; url?: string };
      const ai = getAiClient();

      if (url && /^https?:\/\//i.test(url)) {
        const parsedUrl = new URL(url);
        if (['localhost', '127.0.0.1', '0.0.0.0'].includes(parsedUrl.hostname)) {
          return res.status(400).json({ error: 'Local network addresses cannot be fetched externally.' });
        }

        const { response } = await generateWithResilience(ai, {
          model: 'gemini-4-hydrogen',
          contents: `Read and summarize the webpage at ${url}. Include its main title, key sections, core facts, and notable takeaways in clean Markdown.`,
          config: {
            tools: [{ urlContext: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        const sources: Array<{ title: string; uri: string }> = [];
        for (const chunk of chunks) {
          const item = chunk as { web?: { uri?: string; title?: string } };
          if (item.web?.uri && !sources.some((s) => s.uri === item.web?.uri)) {
            sources.push({ title: item.web.title || item.web.uri, uri: item.web.uri });
          }
        }

        return res.json({
          mode: 'url',
          url,
          content: response.text || '',
          sources,
        });
      }

      if (!query || !query.trim()) {
        return res.status(400).json({ error: 'Provide a search query or URL.' });
      }

      try {
        const { response } = await generateWithResilience(ai, {
          model: 'gemini-4-hydrogen',
          contents: `Perform a Google web search for "${query.trim()}". Provide a crisp, factual search overview in Markdown with key facts and dates.`,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        const sources: Array<{ title: string; uri: string }> = [];
        for (const chunk of chunks) {
          const c = chunk as { web?: { uri?: string; title?: string } };
          if (c.web?.uri && !sources.some((s) => s.uri === c.web?.uri)) {
            sources.push({ title: c.web.title || c.web.uri, uri: c.web.uri });
          }
        }

        return res.json({
          mode: 'search',
          query: query.trim(),
          content: response.text || '',
          sources,
        });
      } catch (err) {
        if (!isQuotaOrBillingError(err)) {
          throw err;
        }
        const live = await performLiveWebSearch(query.trim());
        if (live.sources.length === 0) {
          throw err;
        }
        const { response } = await generateWithResilience(ai, {
          model: 'gemini-4-hydrogen',
          contents: `Based on these live Google News & Wikipedia search results for "${query.trim()}", write a helpful, factual overview in Markdown:\n\n${live.context}`,
        });
        return res.json({
          mode: 'search',
          query: query.trim(),
          content: response.text || '',
          sources: live.sources,
        });
      }
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Text-to-Speech (Gemini 3.8 TTS)
  app.post('/api/ai/tts', async (req: Request, res: Response) => {
    try {
      const {
        text,
        voiceName = 'Kore',
        style = 'Clear, calm, and futuristic operating system voice',
        expressive = false,
      } = req.body as {
        text: string;
        voiceName?: string;
        style?: string;
        expressive?: boolean;
      };

      if (!text || !text.trim()) {
        return res.status(400).json({ error: 'Text is required for speech generation.' });
      }

      const ttsAi = getTtsAiClient();
      const chosenModel = expressive ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';
      const safeText = text.slice(0, 1800);

      const response = await ttsAi.models.generateContent({
        model: chosenModel,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: safeText,
                speechMetadata: {
                  style,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(500).json({ error: 'No audio data returned by TTS model.' });
      }

      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav', model: chosenModel });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. Smart Semantic Search & Match (gemini-embedding-2, multimodal text + image)
  app.post('/api/ai/embed-search', async (req: Request, res: Response) => {
    try {
      const { query, items } = req.body as {
        query: string;
        items: Array<{
          id: string;
          title: string;
          text: string;
          type: string;
          imageBase64?: string;
          imageMimeType?: string;
        }>;
      };

      if (!query || !Array.isArray(items) || items.length === 0) {
        return res.json({ results: [] });
      }

      const ai = getAiClient();
      const cappedItems = items.slice(0, 20);

      const [queryEmb, ...itemEmbs] = await Promise.all([
        ai.models.embedContent({ model: 'gemini-embedding-2', contents: query }),
        ...cappedItems.map((item) => {
          const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [
            `${item.title}\n${item.text.slice(0, 700)}`,
          ];
          if (item.imageBase64 && item.imageMimeType) {
            parts.push({
              inlineData: { data: item.imageBase64, mimeType: item.imageMimeType },
            });
          }
          return ai.models.embedContent({
            model: 'gemini-embedding-2',
            contents: parts.length === 1 ? parts[0] : (parts as never),
          });
        }),
      ]);

      const queryVec = queryEmb.embeddings?.[0]?.values;
      if (!queryVec) {
        return res.json({ results: [] });
      }

      const ranked = cappedItems
        .map((item, idx) => {
          const vec = itemEmbs[idx]?.embeddings?.[0]?.values;
          const score = vec ? cosineSimilarity(queryVec, vec) : 0;
          return {
            id: item.id,
            title: item.title,
            type: item.type,
            score,
          };
        })
        .sort((a, b) => b.score - a.score);

      res.json({ results: ranked });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 6. High-Quality Image Generation (1K / 2K / 4K) via gemini-3-pro-image
  app.post('/api/ai/image', async (req: Request, res: Response) => {
    try {
      const {
        prompt,
        aspectRatio = '1:1',
        imageSize = '1K',
        useSearch = false,
      } = req.body as {
        prompt: string;
        aspectRatio?: string;
        imageSize?: '1K' | '2K' | '4K';
        useSearch?: boolean;
      };

      if (!prompt || !prompt.trim()) {
        return res.status(400).json({ error: 'Prompt is required.' });
      }

      const ai = getAiClient();
      const modelName = useSearch ? 'gemini-nano-banana-2.1' : 'gemini-3-pro-image';

      const config: Record<string, unknown> = {
        imageConfig: {
          aspectRatio,
          imageSize,
        },
      };

      if (useSearch) {
        config.tools = [
          {
            googleSearch: {
              searchTypes: {
                webSearch: {},
                imageSearch: {},
              },
            },
          },
        ];
      }

      const response = await ai.models.generateContent({
        model: modelName,
        contents: { parts: [{ text: prompt }] },
        config,
      });

      let imageDataUrl = '';
      let caption = '';
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          caption += part.text;
        }
      }

      if (!imageDataUrl) {
        return res.status(500).json({ error: 'Image model did not return image bytes.' });
      }

      res.json({ imageDataUrl, caption, model: modelName, imageSize });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 7. Genie 4 Ephemeral Auth Token Minting (v1beta)
  app.post('/api/ai/genie-session', async (_req: Request, res: Response) => {
    try {
      const serverAi = getBetaAiClient();
      const interaction = await serverAi.interactions.create({
        model: 'models/genie-4',
        api_version: 'v1beta',
      });
      const tokenResp = await serverAi.interactions.authTokens.create(interaction.id, {
        api_version: 'v1beta',
      });
      res.json({
        interactionId: interaction.id,
        authToken: tokenResp.auth_token,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 7b. Deep Research Agent (deep-research-preview-04-2026) via Interactions API
  app.post('/api/ai/deep-research', async (req: Request, res: Response) => {
    try {
      const { query, previousInteractionId } = req.body as {
        query: string;
        previousInteractionId?: string;
      };
      if (!query || !query.trim()) {
        return res.status(400).json({ error: 'Research topic is required.' });
      }

      const betaAi = getBetaAiClient();
      const interaction = await betaAi.interactions.create({
        agent: 'deep-research-preview-04-2026',
        input: query.trim(),
        background: true,
        ...(previousInteractionId ? { previous_interaction_id: previousInteractionId } : {}),
        agent_config: {
          type: 'deep-research',
          thinking_summaries: 'auto',
          visualization: 'auto',
        },
      });

      res.json({
        interactionId: interaction.id,
        status: interaction.status,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get('/api/ai/deep-research/:id', async (req: Request, res: Response) => {
    try {
      const interactionId = String(req.params.id || '').trim();
      if (!interactionId) {
        return res.status(400).json({ error: 'Interaction ID is required.' });
      }

      const betaAi = getBetaAiClient();
      const result = (await betaAi.interactions.get(interactionId)) as {
        id: string;
        status: string;
        error?: { message?: string } | string;
        steps?: Array<{
          type?: string;
          summary?: Array<{ text?: string }>;
          content?: Array<{ type?: string; text?: string; data?: string; mime_type?: string }>;
          arguments?: { queries?: string[] };
        }>;
      };

      let reportText = '';
      const thoughts: string[] = [];
      const searchQueries: string[] = [];
      const images: string[] = [];

      for (const step of result.steps || []) {
        if (step.type === 'thought') {
          const t = step.summary?.map((c) => c.text || '').join('').trim();
          if (t) thoughts.push(t);
        } else if (step.type === 'google_search_call' && Array.isArray(step.arguments?.queries)) {
          searchQueries.push(...step.arguments.queries);
        } else if (step.type === 'model_output' && Array.isArray(step.content)) {
          for (const item of step.content) {
            if (item.type === 'text' && item.text) {
              reportText += item.text;
            } else if (item.type === 'image' && item.data) {
              images.push(`data:${item.mime_type || 'image/png'};base64,${item.data}`);
            }
          }
        }
      }

      const errText =
        typeof result.error === 'string'
          ? result.error
          : result.error?.message || '';

      res.json({
        interactionId: result.id,
        status: result.status,
        reportText,
        thoughts,
        searchQueries: Array.from(new Set(searchQueries)),
        images,
        error: errText || undefined,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 8. Live Weather Proxy (Open-Meteo)
  app.get('/api/weather', async (req: Request, res: Response) => {
    try {
      let lat = Number(req.query.lat);
      let lon = Number(req.query.lon);
      let cityName = String(req.query.city || '');

      if (cityName && (Number.isNaN(lat) || Number.isNaN(lon))) {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`
        );
        const geoData = (await geoRes.json()) as {
          results?: Array<{ latitude: number; longitude: number; name: string; country?: string }>;
        };
        const match = geoData.results?.[0];
        if (!match) {
          return res.status(404).json({ error: `City "${cityName}" not found.` });
        }
        lat = match.latitude;
        lon = match.longitude;
        cityName = match.country ? `${match.name}, ${match.country}` : match.name;
      }

      if (Number.isNaN(lat) || Number.isNaN(lon)) {
        lat = 64.1466;
        lon = -21.9426;
        cityName = 'Reykjavik, Iceland';
      }

      const weatherUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day` +
        `&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max` +
        `&timezone=auto&forecast_days=7`;

      const wRes = await fetch(weatherUrl);
      if (!wRes.ok) {
        return res.status(502).json({ error: 'Weather provider returned an error.' });
      }
      const weatherData = await wRes.json();
      res.json({
        city: cityName || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
        latitude: lat,
        longitude: lon,
        ...weatherData,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Weather fetch failed.' });
    }
  });

  // 9. Google ID Token Verification + POLAR Account Auth & Server-Verified Profiles
  app.post('/api/auth/google', async (req: Request, res: Response) => {
    try {
      const { idToken } = req.body as { idToken?: string };
      if (!idToken || typeof idToken !== 'string') {
        return res.status(400).json({ error: 'Google ID token is required.' });
      }

      const verified = await verifyFirebaseGoogleIdToken(idToken);
      const isCreator = computeCreatorFlag(verified.email, verified.emailVerified, 'google');
      const profileKey = `google-${verified.uid}`;

      const profilesMap = loadProfilesMap();
      const existing = profilesMap[profileKey];
      const now = Date.now();

      const profile: PolarProfileRecord = existing
        ? {
            ...existing,
            uid: profileKey,
            email: verified.email,
            emailVerified: true,
            authProvider: 'google',
            // Always enforce authoritative role & badge from server verification
            accountType: isCreator ? 'CREATOR' : 'USER',
            badge: isCreator ? 'Official Creator' : null,
            role: isCreator ? 'POLAR OS Creator' : 'Standard User',
            creatorDashboardEnabled: isCreator,
            avatarUrl: existing.avatarUrl || verified.picture,
            updatedAt: now,
          }
        : {
            uid: profileKey,
            email: verified.email,
            emailVerified: true,
            authProvider: 'google',
            accountType: isCreator ? 'CREATOR' : 'USER',
            badge: isCreator ? 'Official Creator' : null,
            role: isCreator ? 'POLAR OS Creator' : 'Standard User',
            creatorDashboardEnabled: isCreator,
            displayName: isCreator ? 'Shayma Sayed' : verified.name,
            avatarUrl: verified.picture,
            bio: isCreator
              ? 'Official Creator of the POLAR OS experience.'
              : 'Exploring the Arctic workspace inside POLAR OS.',
            profileTheme: isCreator ? 'silver-ice' : 'frost-white',
            profileAccent: 'ice',
            osPreferences: {},
            appSettings: {},
            onboardingCompleted: false,
            primaryOsChoice: 'pending',
            createdAt: now,
            updatedAt: now,
          };

      profilesMap[profileKey] = profile;
      saveProfilesMap(profilesMap);

      const token = signSessionToken(profile);
      return res.json({
        token,
        profile,
        welcomeTitle: isCreator ? 'Welcome back, Creator!' : 'Welcome to POLAR OS!',
        welcomeSubtitle: isCreator
          ? 'Your POLAR OS ecosystem is ready.'
          : 'Your personal digital experience is ready.',
      });
    } catch (err) {
      return res.status(401).json({
        error: err instanceof Error ? err.message : 'Google account verification failed.',
      });
    }
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    try {
      const { name, email, password } = req.body as {
        name?: string;
        email?: string;
        password?: string;
      };
      const cleanName = String(name || '').trim();
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanPassword = String(password || '');

      if (cleanName.length < 2) {
        return res.status(400).json({ error: 'Please enter a full name (at least 2 characters).' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (cleanEmail === CREATOR_EMAIL) {
        return res.status(403).json({
          error: 'This protected Creator account must be verified through Continue with Google.',
        });
      }
      if (cleanPassword.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      }

      const accounts = loadPolarAccounts();
      if (accounts.some((a) => a.email === cleanEmail)) {
        return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      }

      const { salt, hash } = hashPassword(cleanPassword);
      const record: PolarAccountRecord = {
        id: `polar-${crypto.randomUUID()}`,
        name: cleanName.slice(0, 80),
        email: cleanEmail.slice(0, 140),
        salt,
        passwordHash: hash,
        createdAt: Date.now(),
      };
      accounts.push(record);
      savePolarAccounts(accounts);

      const profilesMap = loadProfilesMap();
      const profile: PolarProfileRecord = {
        uid: record.id,
        email: record.email,
        emailVerified: false,
        authProvider: 'polar-account',
        accountType: 'USER',
        badge: null,
        role: 'Standard User',
        creatorDashboardEnabled: false,
        displayName: record.name,
        avatarUrl: '',
        bio: 'POLAR Account user',
        profileTheme: 'frost-white',
        profileAccent: 'ice',
        osPreferences: {},
        appSettings: {},
        onboardingCompleted: false,
        primaryOsChoice: 'pending',
        createdAt: record.createdAt,
        updatedAt: record.createdAt,
      };
      profilesMap[profile.uid] = profile;
      saveProfilesMap(profilesMap);

      const token = signSessionToken(profile);
      return res.status(201).json({
        token,
        user: { id: record.id, name: record.name, email: record.email },
        profile,
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Registration failed.' });
    }
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanPassword = String(password || '');

      if (!cleanEmail || !cleanPassword) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }
      if (cleanEmail === CREATOR_EMAIL) {
        return res.status(403).json({
          error: 'This Creator account requires verified Google authentication.',
        });
      }

      const accounts = loadPolarAccounts();
      const record = accounts.find((a) => a.email === cleanEmail);
      if (!record || !verifyPassword(cleanPassword, record.salt, record.passwordHash)) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const profilesMap = loadProfilesMap();
      const existing = profilesMap[record.id];
      const profile: PolarProfileRecord = existing
        ? {
            ...existing,
            accountType: 'USER',
            badge: null,
            role: 'Standard User',
            creatorDashboardEnabled: false,
          }
        : {
            uid: record.id,
            email: record.email,
            emailVerified: false,
            authProvider: 'polar-account',
            accountType: 'USER',
            badge: null,
            role: 'Standard User',
            creatorDashboardEnabled: false,
            displayName: record.name,
            avatarUrl: '',
            bio: 'POLAR Account user',
            profileTheme: 'frost-white',
            profileAccent: 'ice',
            osPreferences: {},
            appSettings: {},
            onboardingCompleted: false,
            primaryOsChoice: 'pending',
            createdAt: record.createdAt,
            updatedAt: record.createdAt,
          };
      profilesMap[profile.uid] = profile;
      saveProfilesMap(profilesMap);

      const token = signSessionToken(profile);
      return res.json({
        token,
        user: { id: record.id, name: record.name, email: record.email },
        profile,
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Sign-in failed.' });
    }
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const claims = extractBearerClaims(req);
    if (!claims) {
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }
    const profilesMap = loadProfilesMap();
    const profile = profilesMap[claims.sub];
    if (!profile) {
      return res.status(404).json({ error: 'Profile not found.' });
    }
    return res.json({
      user: { id: profile.uid, name: profile.displayName, email: profile.email },
      profile,
    });
  });

  app.get('/api/profile', (req: Request, res: Response) => {
    const claims = extractBearerClaims(req);
    if (!claims) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const profilesMap = loadProfilesMap();
    const profile = profilesMap[claims.sub];
    if (!profile) {
      return res.status(404).json({ error: 'Profile record not found.' });
    }
    return res.json({ profile });
  });

  app.patch('/api/profile', (req: Request, res: Response) => {
    const claims = extractBearerClaims(req);
    if (!claims) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const profilesMap = loadProfilesMap();
    const existing = profilesMap[claims.sub];
    if (!existing) {
      return res.status(404).json({ error: 'Profile record not found.' });
    }

    const body = req.body as Record<string, unknown>;
    const next: PolarProfileRecord = { ...existing, updatedAt: Date.now() };

    if (typeof body.displayName === 'string') {
      const clean = body.displayName.trim().slice(0, 60);
      if (clean.length >= 1) next.displayName = clean;
    }

    if (body.avatarUrl !== undefined) {
      const safeUrl = sanitizeAvatarUrl(body.avatarUrl);
      if (safeUrl === null) {
        return res.status(400).json({ error: 'Invalid profile picture URL or format.' });
      }
      next.avatarUrl = safeUrl;
    }

    if (typeof body.bio === 'string') {
      next.bio = body.bio.trim().slice(0, 220);
    }

    const allowedThemes = new Set<ProfileThemeId>([
      'silver-ice',
      'frost-white',
      'midnight-aurora',
      'arctic-slate',
    ]);
    if (typeof body.profileTheme === 'string' && allowedThemes.has(body.profileTheme as ProfileThemeId)) {
      next.profileTheme = body.profileTheme as ProfileThemeId;
    }

    const allowedAccents = new Set(['ice', 'arctic', 'silver', 'aurora', 'indigo']);
    if (typeof body.profileAccent === 'string' && allowedAccents.has(body.profileAccent)) {
      next.profileAccent = body.profileAccent as PolarProfileRecord['profileAccent'];
    }

    if (body.osPreferences && typeof body.osPreferences === 'object' && !Array.isArray(body.osPreferences)) {
      next.osPreferences = body.osPreferences as Record<string, unknown>;
    }

    if (body.appSettings && typeof body.appSettings === 'object' && !Array.isArray(body.appSettings)) {
      next.appSettings = body.appSettings as Record<string, unknown>;
    }

    if (typeof body.onboardingCompleted === 'boolean') {
      next.onboardingCompleted = body.onboardingCompleted;
    }

    if (
      body.primaryOsChoice === 'pending' ||
      body.primaryOsChoice === 'polar' ||
      body.primaryOsChoice === 'current'
    ) {
      next.primaryOsChoice = body.primaryOsChoice;
    }

    // Re-assert immutable server-controlled RBAC & identity properties (blocks privilege escalation)
    const isCreator = isCreatorVerified(existing);
    next.uid = existing.uid;
    next.email = existing.email;
    next.emailVerified = existing.emailVerified;
    next.authProvider = existing.authProvider;
    next.createdAt = existing.createdAt;
    next.accountType = isCreator ? 'CREATOR' : 'USER';
    next.badge = isCreator ? 'Official Creator' : null;
    next.role = isCreator ? 'POLAR OS Creator' : 'Standard User';
    next.creatorDashboardEnabled = isCreator;

    profilesMap[claims.sub] = next;
    saveProfilesMap(profilesMap);
    return res.json({ profile: next });
  });

  // 9b. Backend-Enforced Creator Dashboard APIs (Strictly restricted to verified shayma1505sayed@gmail.com)
  app.get('/api/creator/dashboard', (req: Request, res: Response) => {
    const claims = extractBearerClaims(req);
    if (!claims) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const profilesMap = loadProfilesMap();
    const caller = profilesMap[claims.sub];
    if (!caller || !isCreatorVerified(caller)) {
      return res.status(403).json({
        error: 'Forbidden: Creator Dashboard access is restricted strictly to the verified POLAR OS Creator account.',
      });
    }

    const allProfiles = Object.values(profilesMap);
    const totalUsers = allProfiles.length;
    const verifiedGoogleUsers = allProfiles.filter((p) => p.authProvider === 'google' && p.emailVerified).length;
    const primaryPolarCount = allProfiles.filter((p) => p.primaryOsChoice === 'polar').length;
    const announcements = loadAnnouncements();

    return res.json({
      creator: {
        displayName: caller.displayName,
        email: caller.email,
        badge: caller.badge,
        role: caller.role,
      },
      stats: {
        totalProfiles: totalUsers,
        verifiedGoogleUsers,
        primaryPolarCount,
        uptimeSeconds: Math.round(process.uptime()),
      },
      profiles: allProfiles
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((p) => ({
          uid: p.uid,
          displayName: p.displayName,
          email: p.email,
          accountType: p.accountType,
          badge: p.badge,
          primaryOsChoice: p.primaryOsChoice,
          onboardingCompleted: p.onboardingCompleted,
          createdAt: p.createdAt,
        })),
      announcements,
    });
  });

  app.post('/api/creator/announcement', (req: Request, res: Response) => {
    const claims = extractBearerClaims(req);
    if (!claims) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const profilesMap = loadProfilesMap();
    const caller = profilesMap[claims.sub];
    if (!caller || !isCreatorVerified(caller)) {
      return res.status(403).json({
        error: 'Forbidden: Only the verified POLAR OS Creator can publish system dispatches.',
      });
    }

    const { title, message } = req.body as { title?: string; message?: string };
    const cleanTitle = String(title || '').trim().slice(0, 90);
    const cleanMessage = String(message || '').trim().slice(0, 400);
    if (!cleanTitle || !cleanMessage) {
      return res.status(400).json({ error: 'Announcement title and message are required.' });
    }

    const list = loadAnnouncements();
    const entry: CreatorAnnouncement = {
      id: `ann-${Date.now()}`,
      title: cleanTitle,
      message: cleanMessage,
      authorName: caller.displayName,
      authorEmail: caller.email,
      createdAt: Date.now(),
    };
    const nextList = [entry, ...list].slice(0, 20);
    saveAnnouncements(nextList);

    return res.status(201).json({ announcement: entry, announcements: nextList });
  });

  app.get('/api/creator/announcements/public', (_req: Request, res: Response) => {
    res.json({ announcements: loadAnnouncements().slice(0, 5) });
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // 10. Real POLAR AI Readiness Check
  app.get('/api/ai/status', async (_req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      const modelInfo = await ai.models.get({ model: 'gemini-4-hydrogen' });
      return res.json({
        ready: true,
        model: modelInfo?.name || 'gemini-4-hydrogen',
        webSearchSupported: true,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status || 503).json({
        ready: false,
        webSearchSupported: false,
        error: formatted.message,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (reqUrl.pathname === '/ws/live-voice' || reqUrl.pathname === '/ws/live-translate') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', async (clientWs: WebSocket, request: http.IncomingMessage) => {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;

    let session: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
    let closedByClient = false;

    const sendWs = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      const ai = getAiClient();

      if (pathname === '/ws/live-translate') {
        const targetLang = (reqUrl.searchParams.get('targetLang') || 'es').slice(0, 12);
        const echoTarget = reqUrl.searchParams.get('echoTarget') === 'true';

        session = await ai.live.connect({
          model: 'gemini-3.5-live-translate-preview',
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            translationConfig: {
              targetLanguageCode: targetLang,
              echoTargetLanguage: echoTarget,
            },
          },
          callbacks: {
            onopen: () => {
              sendWs({ type: 'ready', mode: 'translate', targetLang });
            },
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.interrupted) {
                sendWs({ type: 'interrupted' });
              }
              if (content?.inputTranscription?.text) {
                sendWs({ type: 'input_transcript', text: content.inputTranscription.text });
              }
              if (content?.outputTranscription?.text) {
                sendWs({ type: 'output_transcript', text: content.outputTranscription.text });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  sendWs({
                    type: 'audio',
                    data: part.inlineData.data,
                    mimeType: part.inlineData.mimeType || 'audio/pcm;rate=24000',
                  });
                }
              }
              if (content?.turnComplete) {
                sendWs({ type: 'turn_complete' });
              }
            },
            onerror: (ev: { message?: string }) => {
              sendWs({ type: 'error', message: ev?.message || 'Live translation connection error.' });
            },
            onclose: () => {
              sendWs({ type: 'closed' });
            },
          },
        });
      } else {
        const voiceName = reqUrl.searchParams.get('voice') || 'Kore';
        const customSystem = reqUrl.searchParams.get('system');
        const systemInstruction =
          customSystem ||
          'You are POLAR AI Live, an ultra-fast, warm, clear spoken voice assistant built into POLAR OS 1.0 by Hamdan Sayed. Keep answers concise, natural, and conversational.';

        session = await ai.live.connect({
          model: 'gemini-3.8-live',
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName } },
            },
            systemInstruction,
          },
          callbacks: {
            onopen: () => {
              sendWs({ type: 'ready', mode: 'voice', voiceName });
            },
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.interrupted) {
                sendWs({ type: 'interrupted' });
              }
              if (content?.inputTranscription?.text) {
                sendWs({ type: 'input_transcript', text: content.inputTranscription.text });
              }
              if (content?.outputTranscription?.text) {
                sendWs({ type: 'output_transcript', text: content.outputTranscription.text });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  sendWs({
                    type: 'audio',
                    data: part.inlineData.data,
                    mimeType: part.inlineData.mimeType || 'audio/pcm;rate=24000',
                  });
                }
              }
              if (content?.turnComplete) {
                sendWs({ type: 'turn_complete' });
              }
            },
            onerror: (ev: { message?: string }) => {
              sendWs({ type: 'error', message: ev?.message || 'Live voice connection error.' });
            },
            onclose: () => {
              sendWs({ type: 'closed' });
            },
          },
        });
      }

      if (closedByClient && session) {
        session.close();
        return;
      }

      clientWs.on('message', (raw) => {
        if (!session) return;
        try {
          const msg = JSON.parse(raw.toString()) as {
            type?: string;
            data?: string;
            text?: string;
          };
          if (msg.type === 'audio' && msg.data) {
            session.sendRealtimeInput({
              audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (msg.type === 'text' && msg.text && pathname === '/ws/live-voice') {
            session.sendClientContent({
              turns: [{ role: 'user', parts: [{ text: msg.text }] }],
              turnComplete: true,
            });
          }
        } catch {
          // ignore malformed client frame
        }
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      sendWs({ type: 'error', message: formatted.message });
      clientWs.close();
    }

    clientWs.on('close', () => {
      closedByClient = true;
      try {
        session?.close();
      } catch {
        // ignore close errors
      }
      session = null;
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`POLAR OS 1.0 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
