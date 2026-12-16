/**
 * Quick List file storage: attachments live in an R2 bucket; this Worker
 * checks Firebase sign-in tokens and keeps each user inside their own folder.
 *
 *   PUT    /upload?listId=…&name=…   (verified email)  store a file → { key, url, size }
 *   GET    /files/<key>              (anyone with the link) download, supports Range
 *   DELETE /files/<key>              (signed in, own files) delete one file
 *   DELETE /me/files                 (signed in) delete all of the user's files
 *
 * Keys look like users/<uid>/lists/<listId>/<random uuid>-<file name>. The
 * random part makes download links unguessable, like Firebase download URLs.
 */
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

export interface Env {
  BUCKET: R2Bucket;
  FIREBASE_PROJECT_ID: string;
}

/** Same limit as the Workers request body limit on the free plan. */
const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

// Google's public keys for Firebase ID tokens; jose caches them.
const firebaseKeys = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Range",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, ETag",
};

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    try {
      const response = await route(request, env);
      for (const [name, value] of Object.entries(CORS_HEADERS)) {
        response.headers.set(name, value);
      }
      return response;
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      if (status === 500) console.error(error);
      return json(
        { error: error instanceof HttpError ? error.message : "Server error" },
        status,
      );
    }
  },
} satisfies ExportedHandler<Env>;

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;

  if (request.method === "PUT" && pathname === "/upload") {
    return upload(request, env, url);
  }
  if (pathname.startsWith("/files/")) {
    const key = decodeURIComponent(pathname.slice("/files/".length));
    if (request.method === "GET" || request.method === "HEAD") {
      return download(request, env, key);
    }
    if (request.method === "DELETE") {
      const uid = await requireUser(request, env);
      if (!key.startsWith(`users/${uid}/`)) {
        throw new HttpError(403, "Not your file");
      }
      await env.BUCKET.delete(key);
      return json({ deleted: 1 });
    }
  }
  if (request.method === "DELETE" && pathname === "/me/files") {
    const uid = await requireUser(request, env);
    return json({ deleted: await deleteFolder(env, `users/${uid}/`) });
  }
  throw new HttpError(404, "Not found");
}

/** Verifies the Firebase ID token and returns the user's uid. */
async function requireUser(request: Request, env: Env): Promise<string> {
  return (await requireToken(request, env)).sub;
}

/** Verifies the Firebase ID token and returns what it says about the user. */
async function requireToken(
  request: Request,
  env: Env,
): Promise<JWTPayload & { sub: string }> {
  const header = request.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new HttpError(401, "Sign in required");
  try {
    const { payload } = await jwtVerify(token, firebaseKeys, {
      issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`,
      audience: env.FIREBASE_PROJECT_ID,
    });
    if (!payload.sub) throw new Error("Token has no user");
    return { ...payload, sub: payload.sub };
  } catch {
    throw new HttpError(401, "Sign-in expired. Please try again.");
  }
}

async function upload(request: Request, env: Env, url: URL) {
  const token = await requireToken(request, env);
  // Keeps made-up accounts from filling the storage.
  if (token.email_verified !== true) {
    throw new HttpError(403, "Verify your email to upload files.");
  }
  const uid = token.sub;
  const listId = url.searchParams.get("listId") ?? "";
  const name = url.searchParams.get("name") ?? "file";
  if (!/^[\w-]{1,128}$/.test(listId)) throw new HttpError(400, "Bad list id");

  const length = Number(request.headers.get("Content-Length") ?? NaN);
  if (!Number.isFinite(length) || length <= 0) {
    throw new HttpError(411, "Content-Length required");
  }
  if (length > MAX_UPLOAD_BYTES) {
    throw new HttpError(413, "Files can be at most 100 MB.");
  }
  if (!request.body) throw new HttpError(400, "Empty upload");

  const safeName = name.replace(/[^\w.-]+/g, "_").slice(-80) || "file";
  const key = `users/${uid}/lists/${listId}/${crypto.randomUUID()}-${safeName}`;
  const object = await env.BUCKET.put(key, request.body, {
    httpMetadata: {
      contentType:
        request.headers.get("Content-Type") ?? "application/octet-stream",
      // Keys never change content, so downloads can be cached for good.
      cacheControl: "public, max-age=31536000, immutable",
    },
  });

  return json({
    key,
    url: `${url.origin}/files/${encodeKey(key)}`,
    size: object.size,
  });
}

async function download(request: Request, env: Env, key: string) {
  const object = await env.BUCKET.get(key, {
    // Lets video and audio players fetch parts of the file.
    range: request.headers,
    onlyIf: request.headers,
  });
  if (!object) throw new HttpError(404, "File not found");

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("ETag", object.httpEtag);
  headers.set("Accept-Ranges", "bytes");

  // onlyIf matched an If-None-Match / If-Modified-Since: nothing to send.
  if (!("body" in object)) {
    return new Response(null, { status: 304, headers });
  }

  const range = object.range as { offset?: number; length?: number } | undefined;
  if (range && request.headers.has("Range")) {
    const offset = range.offset ?? 0;
    const length = range.length ?? object.size - offset;
    headers.set(
      "Content-Range",
      `bytes ${offset}-${offset + length - 1}/${object.size}`,
    );
    headers.set("Content-Length", String(length));
    return new Response(request.method === "HEAD" ? null : object.body, {
      status: 206,
      headers,
    });
  }

  headers.set("Content-Length", String(object.size));
  return new Response(request.method === "HEAD" ? null : object.body, {
    headers,
  });
}

/** Deletes every object under a prefix, 1000 at a time. */
async function deleteFolder(env: Env, prefix: string) {
  let deleted = 0;
  let cursor: string | undefined;
  do {
    const page = await env.BUCKET.list({ prefix, cursor, limit: 1000 });
    const keys = page.objects.map((o) => o.key);
    if (keys.length > 0) await env.BUCKET.delete(keys);
    deleted += keys.length;
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return deleted;
}

/** Encodes each path segment of a key for use in a URL. */
function encodeKey(key: string) {
  return key.split("/").map(encodeURIComponent).join("/");
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
