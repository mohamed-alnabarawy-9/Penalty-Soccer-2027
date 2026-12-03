export type CustomModelRole = 'shooter' | 'keeper';
export type CustomModelFormat = 'glb' | 'fbx';

export interface CustomModelMeta {
  role: CustomModelRole;
  fileName: string;
  format: CustomModelFormat;
  sizeBytes: number;
  updatedAt: number;
}

export interface StoredCustomModel extends CustomModelMeta {
  data: ArrayBuffer;
}

export interface LoadedCustomModel {
  role: CustomModelRole;
  fileName: string;
  format: CustomModelFormat;
  data: ArrayBuffer;
  source: 'uploaded' | 'bundled';
}

export const CUSTOM_MODELS_UPDATED_EVENT = 'ela-custom-models-updated';
export const CUSTOM_3D_MODELS_ENABLED = false;

const DB_NAME = 'ela_custom_models_v1';
const STORE_NAME = 'models';

const STATIC_CANDIDATES: Record<CustomModelRole, string[]> = {
  shooter: [
    '/models/shooter.glb',
    '/models/player.glb',
    '/models/shooter.fbx',
    '/models/player.fbx',
    '/shooter.glb',
    '/shooter.fbx',
  ],
  keeper: [
    '/models/keeper.glb',
    '/models/goalkeeper.glb',
    '/models/keeper.fbx',
    '/models/goalkeeper.fbx',
    '/keeper.glb',
    '/keeper.fbx',
  ],
};

function openModelsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'role' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open models DB'));
  });
}

function detectFormat(fileName: string): CustomModelFormat | null {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith('.glb') || lower.endsWith('.gltf')) return 'glb';
  if (lower.endsWith('.fbx')) return 'fbx';
  return null;
}

function notifyModelsUpdated(role?: CustomModelRole) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(CUSTOM_MODELS_UPDATED_EVENT, { detail: { role } })
    );
  }
}

export async function saveCustomModelFile(
  role: CustomModelRole,
  file: File
): Promise<CustomModelMeta> {
  const format = detectFormat(file.name);
  if (!format) {
    throw new Error('INVALID_FORMAT');
  }
  const data = await file.arrayBuffer();
  if (!data || data.byteLength < 16) {
    throw new Error('EMPTY_FILE');
  }

  const record: StoredCustomModel = {
    role,
    fileName: file.name,
    format,
    data,
    sizeBytes: data.byteLength,
    updatedAt: Date.now(),
  };

  const db = await openModelsDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to store model'));
    });
  } finally {
    db.close();
  }

  notifyModelsUpdated(role);

  return {
    role,
    fileName: record.fileName,
    format: record.format,
    sizeBytes: record.sizeBytes,
    updatedAt: record.updatedAt,
  };
}

export async function getStoredCustomModel(
  role: CustomModelRole
): Promise<StoredCustomModel | null> {
  try {
    const db = await openModelsDb();
    try {
      return await new Promise<StoredCustomModel | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(role);
        req.onsuccess = () =>
          resolve((req.result as StoredCustomModel | undefined) ?? null);
        req.onerror = () => reject(req.error);
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

export async function getCustomModelMeta(): Promise<{
  shooter: CustomModelMeta | null;
  keeper: CustomModelMeta | null;
}> {
  const [shooter, keeper] = await Promise.all([
    getStoredCustomModel('shooter'),
    getStoredCustomModel('keeper'),
  ]);
  return {
    shooter: shooter
      ? {
          role: 'shooter',
          fileName: shooter.fileName,
          format: shooter.format,
          sizeBytes: shooter.sizeBytes,
          updatedAt: shooter.updatedAt,
        }
      : null,
    keeper: keeper
      ? {
          role: 'keeper',
          fileName: keeper.fileName,
          format: keeper.format,
          sizeBytes: keeper.sizeBytes,
          updatedAt: keeper.updatedAt,
        }
      : null,
  };
}

export async function deleteCustomModel(role: CustomModelRole): Promise<void> {
  try {
    const db = await openModelsDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(role);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } finally {
    notifyModelsUpdated(role);
  }
}

function isValidModelBuffer(buf: ArrayBuffer, format: CustomModelFormat): boolean {
  if (buf.byteLength < 16) return false;
  const bytes = new Uint8Array(buf, 0, Math.min(32, buf.byteLength));
  if (format === 'glb') {
    // 'glTF' binary magic OR JSON '{' for .gltf
    const isGlbMagic =
      bytes[0] === 0x67 &&
      bytes[1] === 0x6c &&
      bytes[2] === 0x54 &&
      bytes[3] === 0x46;
    const textStart = String.fromCharCode(...bytes).trimStart();
    return isGlbMagic || textStart.startsWith('{');
  }
  const head = String.fromCharCode(...bytes);
  // Reject HTML SPA fallback!
  if (head.trimStart().startsWith('<')) return false;
  return head.includes('Kaydara FBX') || head.includes('FBX') || buf.byteLength > 64;
}

export async function loadEffectiveCustomModel(
  role: CustomModelRole
): Promise<LoadedCustomModel | null> {
  if (!CUSTOM_3D_MODELS_ENABLED) {
    return null;
  }
  const stored = await getStoredCustomModel(role);
  if (stored && stored.data && stored.data.byteLength >= 16) {
    return {
      role,
      fileName: stored.fileName,
      format: stored.format,
      data: stored.data,
      source: 'uploaded',
    };
  }

  for (const url of STATIC_CANDIDATES[role]) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) continue;
      const format = detectFormat(url);
      if (!format) continue;
      const data = await res.arrayBuffer();
      if (!isValidModelBuffer(data, format)) continue;
      const fileName = url.split('/').pop() || url;
      return {
        role,
        fileName,
        format,
        data,
        source: 'bundled',
      };
    } catch {
      // Ignore missing static candidate
    }
  }

  return null;
}
