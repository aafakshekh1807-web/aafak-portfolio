export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: any) { super(message); }
  get fields(): Record<string, string> { return this.details?.fields ?? {}; }
}
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: opts.method ?? (opts.body === undefined ? 'GET' : 'POST'), signal: opts.signal, credentials: 'same-origin',
      headers: { ...(opts.body === undefined ? {} : { 'Content-Type': 'application/json' }), ...opts.headers },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'OFFLINE', 'We could not reach AssignArt. Check your internet connection and try again.');
  }
  if (res.status === 204) return null as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? 'UNKNOWN', data?.error?.message ?? 'Something went wrong. Please try again.', data?.error?.details);
  return data as T;
}

/** fetch() cannot report upload progress, so this uses XMLHttpRequest. */
export function uploadFile(file: File, onProgress: (fraction: number) => void): { promise: Promise<{ id: string; token: string; name: string; size: number }>; abort: () => void } {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<any>((resolve, reject) => {
    xhr.open('POST', '/api/uploads');
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => (xhr.status === 201 ? resolve(xhr.response) : reject(new ApiError(xhr.status, xhr.response?.error?.code ?? 'UPLOAD', xhr.response?.error?.message ?? 'The upload did not work. Please try again.')));
    xhr.onerror = () => reject(new ApiError(0, 'OFFLINE', 'The upload was interrupted. Check your connection and try again.'));
    xhr.onabort = () => reject(new ApiError(0, 'ABORTED', 'Upload cancelled.'));
    const body = new FormData(); body.append('file', file); xhr.send(body);
  });
  return { promise, abort: () => xhr.abort() };
}
