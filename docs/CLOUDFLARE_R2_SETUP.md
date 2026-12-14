# Cloudflare R2 Document Storage — Setup & Operations

This guide covers the Cloudflare R2 integration for the Cyethack HRM Portal.
R2 is the **primary storage for every newly uploaded document**; MongoDB stores
metadata only. Existing records are never deleted or rewritten — every document
row remembers the provider that holds its bytes, so a storage migration can run
alongside live data.

---

## 1. Architecture at a glance

```
Browser ──(JWT)──► Express API ──(RBAC + object access check)──► MongoDB metadata
                        │
                        ├── PUT  upload ──────────────► Cloudflare R2 (private bucket)
                        └── GET  /view | /download ───► short-lived presigned GET URL
                                                       (or authenticated byte stream)
```

* **Bytes** live in a private R2 bucket. They are never served from a public URL.
* **MongoDB** stores the document name, category, owner/employee, description,
  MIME type, extension, size, checksum, storage key, uploader and status.
* **Authorization** is always re-checked server-side. Identity and role come
  from the verified JWT — never from the request body.
* **Presigned URLs** expire after `R2_SIGNED_URL_EXPIRY` seconds (default
  `300` = 5 minutes). They are generated only after an access check and are
  never logged.

### Storage providers

`DOCUMENT_STORAGE` selects the provider:

| Value | Behaviour |
| --- | --- |
| `cloudflare-r2` | **Recommended / required for new documents.** All new uploads go to R2. |
| `auto` | Uses R2 when its credentials are present, otherwise falls back (legacy). |
| `local` | Development/tests only — files under `server/uploads`. |
| `google-drive` | Legacy compatibility for pre-existing Drive records. |

Each `Document` row keeps `storageProvider`, so old local/Drive records remain
downloadable after the switch. New uploads use R2.

---

## 2. Cloudflare R2 bucket setup

1. Sign in to the Cloudflare dashboard and open **R2 Object Storage**.
2. Create a bucket named **`cyethackhrstorage`** (the name in this project).
3. Keep **Public access disabled**. All access goes through signed URLs.
   * A public development URL such as
     `https://pub-d6af81b4a744458daf77499254a44956.r2.dev` may be enabled for
     manual testing, but the application never uses it for document bytes.
4. Open **Manage R2 API Tokens → Create API token**:
   * Permissions: **Object Read & Write**.
   * Scope: **Only the `cyethackhrstorage` bucket** (least privilege).
   * Save the **Access Key ID** and **Secret Access Key** — the secret is shown
     once and must be stored only in the backend environment.
5. Note the account ID (`b29a44fdcd4267eddaf9ab05be64a347` in this project) and
   the S3 endpoint:
   `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`.
   The dashboard may show the endpoint with the bucket appended
   (`.../cyethackhrstorage`). Both forms are accepted: the backend normalises the
   endpoint to its origin and sends the bucket separately.

### Optional CORS

Only needed if a browser fetches presigned URLs directly from R2 (for example a
custom PDF viewer). The default UI streams bytes through the API, so CORS is not
required for normal use. If you enable direct browser previews, add a CORS rule
on the bucket:

```json
[
  {
    "AllowedOrigins": ["https://your-portal.example.com"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["Content-Length", "Content-Type", "Content-Disposition"],
    "MaxAgeSeconds": 3600
  }
]
```

---

## 3. Environment variables

Set these in `server/.env` for local development or in the hosting provider's
environment tab for production. A complete example lives in
[`server/.env.example`](../server/.env.example). **Never commit real
credentials.**

| Variable | Required | Description |
| --- | --- | --- |
| `DOCUMENT_STORAGE` | yes | `cloudflare-r2` (primary). |
| `R2_ACCOUNT_ID` | yes | Cloudflare account ID. |
| `R2_ACCESS_KEY_ID` | yes | R2 API token access key. |
| `R2_SECRET_ACCESS_KEY` | yes | R2 API token secret (backend only). |
| `R2_BUCKET_NAME` | yes | `cyethackhrstorage`. |
| `R2_ENDPOINT` | yes | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` (a trailing bucket path is accepted and stripped). |
| `R2_REGION` | no | `auto` (default). |
| `R2_SIGNED_URL_EXPIRY` | no | Presigned URL lifetime in seconds, `1–604800`, default `300`. |
| `UPLOAD_MAX_MB` | no | Maximum upload size in MB, default `10`. |
| `UPLOAD_ALLOWED_MIME` | no | Extra comma-separated MIME types (only if you intentionally extend the allowlist). |
| `UPLOAD_RATE_MAX` | no | Uploads allowed per window per user, default `30`. |
| `UPLOAD_RATE_WINDOW_MIN` | no | Upload rate-limit window in minutes, default `15`. |

Shared requirements: `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`,
`CORS_ORIGINS` / `RENDER_EXTERNAL_URL`, and the usual access/refresh token TTLs.
In production `R2_ENDPOINT` must be HTTPS and use a public hostname.

Verification without writing data:

```bash
node server/scripts/check-r2.js              # config + signed-URL generation
node server/scripts/check-r2.js --roundtrip  # also PUT/GET/DELETE a tiny probe
```

---

## 4. Data model (MongoDB metadata only)

The unified `server/models/Document.js` schema stores:

| Field | Notes |
| --- | --- |
| `title` | Display name (`documentName` alias in JSON). |
| `category` | Document category (`documentCategory` alias). Includes company folder ids. |
| `owner` / `employee` | References to the existing `Employee` collection. |
| `scope` | `personal` \| `company` \| `hr_only`. |
| `visibility` | `private` \| `hr` \| `all`. |
| `description` | Optional free text (max 1000 chars). |
| `originalName` | Safe original filename. |
| `mimeType` | Validated content type. |
| `fileExtension` | Lower-case extension (`pdf`, `docx`, `jpg`, …). |
| `size` | Bytes (`fileSize` alias in JSON). |
| `storageKey` / `r2Key` | Object key — **stripped from every API response**. |
| `storageProvider` | `cloudflare-r2` for new uploads. |
| `bucketName` | Internal bucket bookkeeping — stripped from responses. |
| `checksum` | SHA-256 of the bytes — stripped from responses. |
| `uploadStatus` | `active` \| `missing` \| `deleted` (`status` + `isDeleted` aliases). |
| `verified`, `verifiedBy`, `verifiedAt` | HR verification workflow (`isVerified` alias). |
| `referenceId` | Public handle `DOC-YYYY-NNNNNN`. |
| `uploadedBy`, `uploaderRole` | Uploader identity/role snapshot. |
| `createdAt` / `updatedAt` | Timestamps (`uploadDate` alias = `createdAt`). |

Indexes include `uploadStatus + createdAt`, `owner`, `employee`,
`employee + category`, `r2Key` (sparse), `driveFileId` (sparse) and
`relatedModel + relatedId`.

**Object key format** (UUID-scoped, path-traversal safe):

```
documents/<Mongo ObjectId>-<sanitised-filename>
documents/<employeeId>/<Mongo ObjectId>-<sanitised-filename>   (employee portal)
migrated/<original-relative-path>                              (one-time migration)
```

Only `[A-Za-z0-9._/-]` is allowed in keys, and `..` is removed.

---

## 5. API reference

All routes require `Authorization: Bearer <access token>`. Permissions and
object-level access are enforced on the server.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/documents` | List documents visible to the caller (role-scoped). |
| `POST` | `/api/documents` | Upload (`multipart/form-data`, field `file`). Rate-limited. |
| `GET` | `/api/documents/:id/view` | Short-lived **presigned inline URL** (R2). |
| `GET` | `/api/documents/:id/download` | Authenticated byte stream; `?download=1` = attachment, `?redirect=1` = 302 to a presigned URL (R2). |
| `GET` | `/api/documents/:id/url` | Alias of `/view`. |
| `GET` | `/api/documents/reference/:referenceId/download` | Download by public reference. |
| `PUT` | `/api/documents/:id/verify` | HR/Admin verification. |
| `DELETE` | `/api/documents/:id` | Archive the record (soft delete). |
| `GET` | `/api/employee-documents/my` | Caller's own personal documents. |
| `GET` | `/api/employee-documents/:id/view` | Presigned inline URL (personal document). |
| `GET` | `/api/employee-documents/:id/download` | Download a personal document. |
| `DELETE` | `/api/employee-documents/:id` | Archive a personal document. |

### Upload

```bash
curl -X POST https://your-portal.example.com/api/documents \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@offer-letter.pdf" \
  -F "title=Offer Letter" \
  -F "category=Contract" \
  -F "description=Signed offer letter" \
  -F "owner=<employee ObjectId>" \
  -F "visibility=private"
```

Accepted types: **PDF, DOC, DOCX, XLS, XLSX, JPG/JPEG, PNG** (the legacy
employee-document route also accepts GIF). The uploader validates **extension,
declared MIME type and magic bytes** before anything is written to R2.

Successful response (storage internals stripped):

```json
{
  "document": {
    "_id": "…",
    "title": "Offer Letter",
    "referenceId": "DOC-2026-000123",
    "category": "Contract",
    "fileExtension": "pdf",
    "size": 182344,
    "uploadStatus": "active",
    "storageProvider": "cloudflare-r2"
  }
}
```

### View (presigned URL)

```bash
curl https://your-portal.example.com/api/documents/<id>/view \
  -H "Authorization: Bearer $TOKEN"
```

```json
{
  "url": "https://b29a44….r2.cloudflarestorage.com/cyethackhrstorage/documents/…?X-Amz-Expires=300&…",
  "expiresIn": 300,
  "provider": "cloudflare-r2",
  "mimeType": "application/pdf",
  "filename": "offer-letter.pdf"
}
```

The URL is generated only after the caller passes the object-level access check.
It expires quickly and grants `GET` on that single object only.

### Download

* Default: bytes stream through the API (works with the existing blob client).
* `?download=1`: `Content-Disposition: attachment`.
* `?redirect=1` (R2 only): `302` to a short-lived presigned URL so the browser
  can fetch directly from R2.

### Delete

```bash
curl -X DELETE https://your-portal.example.com/api/documents/<id> \
  -H "Authorization: Bearer $TOKEN"
```

Deletion is an archive (`uploadStatus: "deleted"`, `deletedAt` set). Retained
categories (payslips, contracts, ID proofs, manuals, policies, company records)
keep their bytes; standard categories have their R2 object removed. Every
action is written to the audit log.

---

## 6. Frontend behaviour

The existing UI is reused — no redesign:

* **Upload** — the Documents page upload modal sends `FormData` to
  `POST /api/documents`, shows per-file progress/status, surfaces safe errors
  and refreshes the register after success (`officialUploadDocument`).
* **View** — `openDocumentView()` calls `/api/documents/:id/view`, opens the
  short-lived presigned URL, and falls back to the authenticated blob stream for
  legacy records or blocked popups.
* **Download** — `fetchDocumentBlob()` streams the file through the API and
  saves it with the server-suggested filename.
* **Delete** — HR/Admin see a Delete action; the UI confirms, calls
  `DELETE /api/documents/:id`, audits the action and refreshes the list.
* **Metadata** — name, category/folder, owner, upload date, status, description,
  size and public reference are shown in the row detail panel.
* **Workspace pages** — Employee, Manager and HR document workspaces use the
  authenticated `/api/employee-documents` endpoints; `/my` resolves the caller's
  own record server-side.

---

## 7. Security controls

* Private bucket; no public ACLs, no permanent links.
* Every document route is behind `authenticate`; identity/role/permissions are
  derived from the JWT, never from the request body.
* Object-level checks block IDOR (cross-employee private documents → `403`).
* Short-lived presigned GET URLs (default 5 minutes), scoped to one object.
* Size cap (`UPLOAD_MAX_MB`), MIME allowlist and magic-byte + extension checks.
* Server-generated object keys (Mongo ObjectId + sanitised filename) prevent
  collisions and path traversal.
* Upload rate limiting per authenticated user (`UPLOAD_RATE_MAX` /
  `UPLOAD_RATE_WINDOW_MIN`).
* Audit log entries for upload, view, download URL issue, verify and delete.
* API responses strip `storageKey`, `r2Key`, `driveFileId`, `driveFolderId`,
  `bucketName` and `checksum`.
* Credentials and presigned URLs are never logged; only the object reference is
  recorded in audit descriptions.
* Safe, generic error messages — no bucket names, keys or SDK details.

---

## 8. Testing

```bash
cd server
npm test                 # full suite
npm run test:docs        # documents API + provider seam tests
npm run test:docs-live   # real storage run (needs configured credentials)
```

The documents suite uses `mongodb-memory-server` and the local provider by
default, so it runs without R2 credentials. It covers upload/download/view
authorization, IDOR, MIME/extension/magic-byte validation, oversize rejection,
duplicate detection, retention/soft delete, verification and metadata leakage.

To exercise R2 specifically:

1. Set `DOCUMENT_STORAGE=cloudflare-r2` and all `R2_*` variables.
2. Run `node server/scripts/check-r2.js --roundtrip`.
3. Log in as an employee, upload a PDF, open **View**, then **Download**.
4. Confirm the object appears under `documents/` in the bucket and that the
   bucket is private.
5. Delete a standard-category document and confirm the object is gone; delete a
   retained category and confirm the bytes remain.

---

## 9. Deployment checklist

1. Create the bucket and a bucket-scoped R2 API token.
2. Add `R2_*`, `DOCUMENT_STORAGE=cloudflare-r2`, `UPLOAD_*` and the existing
   secrets to the hosting environment (never to a committed file).
3. Ensure `R2_ENDPOINT` is HTTPS and uses the public account endpoint.
4. Deploy the backend; confirm `GET /api/health` is `ok`.
5. Run `node server/scripts/check-r2.js` from the deployment environment.
6. Upload a test document, then view and download it.
7. Verify the bucket remains private and the presigned URL expires (~5 min).
8. Monitor the audit log for `document.upload`, `document.view`,
   `document.download` and `document.delete` entries.

---

## 10. Migrating existing files (optional)

Pre-existing documents keep working because each record stores its provider.
To copy legacy local files into R2:

```bash
node server/scripts/migrate-uploads-to-r2.js            # copy only + report
node server/scripts/migrate-uploads-to-r2.js --delete-local
```

Objects are written under `migrated/<relative-path>`. The safe default copies
without deleting; `--delete-local` removes a local file only after the R2 put and
an existence check succeed. Run `node server/scripts/reconcile-storage.js` to
find metadata rows whose bytes are missing or orphaned objects.

---

## 11. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `503 Document storage is not configured` | Missing R2 env vars | Set all `R2_*` values and restart. |
| `SignatureDoesNotMatch` / `403` from R2 | Wrong secret or token scope | Recreate the API token with Object Read & Write on the bucket. |
| `NoSuchBucket` | Wrong `R2_BUCKET_NAME` | Use the exact bucket name (`cyethackhrstorage`). |
| Uploads double the bucket path | Endpoint included the bucket **and** a bucket was sent separately | Use the account endpoint; the backend strips a single trailing bucket segment, but do not add more path segments. |
| `R2_ENDPOINT must be the S3 API endpoint … not the public r2.dev URL` | The public development URL was used as the S3 endpoint | Use `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`; keep the `*.r2.dev` host only for manual browser testing. |
| `400 Unsupported file type` | MIME not in the allowlist | Use PDF/DOC/DOCX/XLS/XLSX/JPG/JPEG/PNG (or extend `UPLOAD_ALLOWED_MIME` deliberately). |
| `400 extension does not match` | Renamed/misleading file | The filename extension must agree with the real content type. |
| `413` | File exceeds `UPLOAD_MAX_MB` | Increase the limit or upload a smaller file. |
| `403` on view/download | No object-level access | Check ownership, visibility and HR/team scope. |
| Presigned URL `403` after a while | URL expired | Request a fresh `/view` URL (default 5 minutes). |
| Uploads still go to local disk | `DOCUMENT_STORAGE=local` | Set `DOCUMENT_STORAGE=cloudflare-r2` and restart. |
| `npm test` cannot download MongoDB | First-run `mongodb-memory-server` download blocked | Allow the binary download or pre-install it. |

For deeper diagnostics:

```bash
node server/scripts/check-r2.js --roundtrip   # R2 write/read/delete
node server/scripts/check-storage.js          # Drive + MongoDB (legacy)
node server/scripts/reconcile-storage.js      # metadata ↔ object reconciliation
```
