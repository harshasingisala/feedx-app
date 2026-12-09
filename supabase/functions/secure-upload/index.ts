import {
  assertAllowedFields,
  enforceRateLimit,
  getSupabaseAdmin,
  handleCorsAndMethod,
  jsonResponse,
  readJsonBody,
  requireAuthenticatedUser,
  safeErrorResponse,
} from '../_shared/security.ts';

type AllowedExt = 'jpg' | 'png' | 'webp' | 'pdf';

interface BucketPolicy {
  private: boolean;
  maxBinaryBytes: number;
  maxBase64Length: number;
  allowedExts: readonly AllowedExt[];
}

const MB = 1024 * 1024;

const BUCKET_POLICIES: Record<string, BucketPolicy> = {
  'profile-photos': {
    private: false,
    maxBinaryBytes: 5 * MB,
    maxBase64Length: Math.floor(7.5 * MB),
    allowedExts: ['jpg', 'png', 'webp'],
  },
  'community-images1': {
    private: false,
    maxBinaryBytes: 5 * MB,
    maxBase64Length: Math.floor(7.5 * MB),
    allowedExts: ['jpg', 'png', 'webp'],
  },
  uploads: {
    private: false,
    maxBinaryBytes: 10 * MB,
    maxBase64Length: 14 * MB,
    allowedExts: ['jpg', 'png', 'webp', 'pdf'],
  },
  resumes: {
    private: true,
    maxBinaryBytes: 5 * MB,
    maxBase64Length: Math.floor(7.5 * MB),
    allowedExts: ['pdf'],
  },
  'support-attachments': {
    private: true,
    maxBinaryBytes: 5 * MB,
    maxBase64Length: Math.floor(7.5 * MB),
    allowedExts: ['jpg', 'png', 'webp', 'pdf'],
  },
  'identity-media': {
    private: true,
    maxBinaryBytes: 5 * MB,
    maxBase64Length: Math.floor(7.5 * MB),
    allowedExts: ['jpg', 'png', 'webp'],
  },
};

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

function normalizeMimeType(mime: string): string {
  const lower = mime.trim().toLowerCase();
  return lower === 'image/jpg' ? 'image/jpeg' : lower;
}

function extractExtension(fileName: string): string | null {
  const trimmed = fileName.trim();
  if (
    !trimmed ||
    trimmed.includes('..') ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('\0')
  ) {
    return null;
  }
  const dotIdx = trimmed.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === trimmed.length - 1) return null;
  const ext = trimmed.slice(dotIdx + 1).toLowerCase();
  return ext === 'jpeg' ? 'jpg' : ext;
}

function detectMagicBytes(
  bytes: Uint8Array,
): { ext: AllowedExt; mime: string } | null {
  // JPEG: FF D8 FF
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  // PDF: %PDF-
  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return { ext: 'pdf', mime: 'application/pdf' };
  }

  return null;
}

function decodeBase64Strict(rawBase64: string): Uint8Array | null {
  const cleaned = rawBase64.replace(/\s+/g, '');
  if (!cleaned || cleaned.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) {
    return null;
  }
  try {
    const bin = atob(cleaned);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  const { corsHeaders, response: preflightOrMethodErr } = handleCorsAndMethod(req);
  if (preflightOrMethodErr) return preflightOrMethodErr;

  // Enforce JSON wrapper limit up to 15MB (covers 14MB base64 for 10MB uploads)
  const bodyResult = await readJsonBody(req, corsHeaders, 15 * MB);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.body;

  try {
    const supabaseAdmin = getSupabaseAdmin();

    const auth = await requireAuthenticatedUser(req, supabaseAdmin, corsHeaders);
    if (!auth.ok) return auth.response;

    const rateLimitErr = await enforceRateLimit(
      supabaseAdmin,
      `secure_upload:user:${auth.profile.id}`,
      20,
      600,
      corsHeaders,
    );
    if (rateLimitErr) return rateLimitErr;

    const fieldErr = assertAllowedFields(
      body,
      ['bucket', 'file_name', 'mime_type', 'base64_data'],
      corsHeaders,
    );
    if (fieldErr) return fieldErr;

    const bucket = typeof body.bucket === 'string' ? body.bucket.trim() : '';
    const policy = BUCKET_POLICIES[bucket];
    if (!policy) {
      return safeErrorResponse('Invalid upload bucket.', 400, corsHeaders);
    }

    const fileName =
      typeof body.file_name === 'string' ? body.file_name.trim() : '';
    const ext = extractExtension(fileName);
    if (!ext || !['jpg', 'png', 'webp', 'pdf'].includes(ext)) {
      return safeErrorResponse(
        'Invalid or unsupported file extension.',
        400,
        corsHeaders,
      );
    }

    if (typeof body.mime_type !== 'string' || !body.mime_type.trim()) {
      return safeErrorResponse('mime_type is required.', 400, corsHeaders);
    }
    const rawMime = body.mime_type.trim().toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(rawMime)) {
      return safeErrorResponse('Unsupported MIME type.', 400, corsHeaders);
    }
    const declaredMime = normalizeMimeType(rawMime);

    if (typeof body.base64_data !== 'string' || !body.base64_data.trim()) {
      return safeErrorResponse('base64_data is required.', 400, corsHeaders);
    }

    let rawBase64 = body.base64_data.trim();
    if (rawBase64.startsWith('data:')) {
      const commaIdx = rawBase64.indexOf(',');
      if (commaIdx === -1) {
        return safeErrorResponse('Invalid data URL payload.', 400, corsHeaders);
      }
      const prefix = rawBase64.slice(5, commaIdx).toLowerCase();
      const [prefixMime] = prefix.split(';');
      if (!ALLOWED_MIME_TYPES.has(prefixMime) || !prefix.includes('base64')) {
        return safeErrorResponse('Unsupported data URL MIME type.', 400, corsHeaders);
      }
      rawBase64 = rawBase64.slice(commaIdx + 1);
    }

    if (rawBase64.length > policy.maxBase64Length) {
      return safeErrorResponse(
        'Encoded file exceeds bucket size limit.',
        413,
        corsHeaders,
      );
    }

    const bytes = decodeBase64Strict(rawBase64);
    if (!bytes || bytes.byteLength === 0) {
      return safeErrorResponse('Invalid base64 file payload.', 400, corsHeaders);
    }

    if (bytes.byteLength > policy.maxBinaryBytes) {
      return safeErrorResponse(
        'File exceeds maximum allowed size for this bucket.',
        413,
        corsHeaders,
      );
    }

    const detected = detectMagicBytes(bytes);
    if (!detected) {
      return safeErrorResponse(
        'Invalid file signature. Only JPEG, PNG, WebP, or PDF files are permitted.',
        400,
        corsHeaders,
      );
    }

    if (!policy.allowedExts.includes(detected.ext)) {
      return safeErrorResponse(
        'File type is not allowed for the target bucket.',
        400,
        corsHeaders,
      );
    }

    if (ext !== detected.ext) {
      return safeErrorResponse(
        'File extension does not match file signature.',
        400,
        corsHeaders,
      );
    }

    if (declaredMime !== detected.mime) {
      return safeErrorResponse(
        'Declared MIME type does not match file signature.',
        400,
        corsHeaders,
      );
    }

    // Server-controlled object path prevents traversal or overwriting arbitrary paths
    const objectPath = `${auth.profile.id}/${crypto.randomUUID()}.${detected.ext}`;

    const { error: uploadErr } = await supabaseAdmin.storage
      .from(bucket)
      .upload(objectPath, bytes, {
        contentType: detected.mime,
        upsert: false,
      });

    if (uploadErr) {
      console.error('[secure-upload] storage upload failed:', uploadErr.message);
      return safeErrorResponse('Unable to store uploaded file.', 500, corsHeaders);
    }

    const normalizeLocalGatewayUrl = (rawUrl: string): string => {
      if (rawUrl.startsWith('http://kong:8000/')) {
        const forwardedHost = (req.headers.get('x-forwarded-host') || '').split(',')[0].trim();
        const forwardedProto = (req.headers.get('x-forwarded-proto') || 'http').split(',')[0].trim();
        if (
          forwardedHost &&
          !forwardedHost.startsWith('kong:') &&
          !forwardedHost.startsWith('edge-runtime') &&
          (
            (forwardedProto === 'https' && /^[a-zA-Z0-9._-]+(:\d{2,5})?$/.test(forwardedHost)) ||
            /^[a-zA-Z0-9._-]+:(?!8000$|80$)\d{2,5}$/.test(forwardedHost)
          )
        ) {
          return rawUrl.replace('http://kong:8000/', `${forwardedProto}://${forwardedHost}/`);
        }
        const hostPort = Deno.env.get('SUPABASE_INTERNAL_HOST_PORT') || '54321';
        return rawUrl.replace('http://kong:8000/', `http://127.0.0.1:${hostPort}/`);
      }
      return rawUrl;
    };

    if (policy.private) {
      const { data: signedData, error: signErr } = await supabaseAdmin.storage
        .from(bucket)
        .createSignedUrl(objectPath, 300);

      if (signErr || !signedData?.signedUrl) {
        return jsonResponse(
          {
            success: true,
            path: objectPath,
            bucket,
            private: true,
            signed_url: null,
          },
          200,
          corsHeaders,
        );
      }

      return jsonResponse(
        {
          success: true,
          path: objectPath,
          bucket,
          private: true,
          signed_url: normalizeLocalGatewayUrl(signedData.signedUrl),
        },
        200,
        corsHeaders,
      );
    }

    const { data: publicData } = supabaseAdmin.storage
      .from(bucket)
      .getPublicUrl(objectPath);

    return jsonResponse(
      {
        success: true,
        path: objectPath,
        bucket,
        private: false,
        public_url: normalizeLocalGatewayUrl(publicData.publicUrl),
      },
      200,
      corsHeaders,
    );
  } catch {
    return safeErrorResponse('Upload failed.', 500, corsHeaders);
  }
});
