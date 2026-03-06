import { apiRequest, ApiError } from './client';

type PresignUploadPayload = {
  contentType: string;
  fileExtension: string;
};

export type PresignUploadResponse = {
  uploadUrl: string;
  method: 'PUT';
  requiredHeaders: Record<string, string>;
  objectKey: string;
  mediaUrl: string;
  expiresInSeconds: number;
};

type CompleteUploadResponse = {
  objectKey: string;
  mediaUrl: string;
  status: string;
};

function normalizeUploadHeaders(headers: Record<string, string>) {
  const out: Record<string, string> = {};
  for (const [rawKey, value] of Object.entries(headers)) {
    const key = rawKey.toLowerCase();
    if (key === 'host' || key === 'content-length') {
      continue;
    }
    out[rawKey] = value;
  }
  return out;
}

export const mediaApi = {
  presignUpload: (payload: PresignUploadPayload) =>
    apiRequest<PresignUploadResponse>('/media/presign-upload', {
      method: 'POST',
      body: payload
    }),
  completeUpload: (objectKey: string, byteSize?: number) =>
    apiRequest<CompleteUploadResponse>('/media/complete', {
      method: 'POST',
      body: { objectKey, byteSize: byteSize ?? null }
    }),
  uploadToPresignedUrl: async (
    uploadUrl: string,
    requiredHeaders: Record<string, string>,
    localUri: string,
    onProgress?: (progress: number) => void
  ) => {
    const source = await fetch(localUri);
    if (!source.ok) {
      throw new ApiError(`Could not read local media (${source.status})`, source.status);
    }

    const blob = await source.blob();
    const headers = normalizeUploadHeaders(requiredHeaders);

    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', uploadUrl);
      Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          const progress = Math.max(0, Math.min(1, event.loaded / event.total));
          onProgress(progress);
        }
      };

      xhr.onerror = () => reject(new ApiError('Media upload failed (network)', 0));
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(1);
          resolve();
          return;
        }
        reject(new ApiError(`Media upload failed (${xhr.status})`, xhr.status));
      };

      xhr.send(blob);
    });

    return blob.size;
  }
};
