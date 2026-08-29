import { z } from "zod";
import { request, setTokens } from "./client.js";
// Tool schemas — descriptions are surfaced to the LLM, so they are verbose.
export const tools = [
    {
        name: "lipi_login",
        description: "Log in to Lipi with email + password. Caches accessToken + refreshToken for subsequent tools. Call this first if you have no token. Returns user + vault.",
        inputSchema: {
            type: "object",
            properties: {
                email: { type: "string", description: "Lipi account email" },
                password: { type: "string", description: "Account password" },
                apiUrl: {
                    type: "string",
                    description: "Optional Lipi API URL override, e.g. https://lipi-api.bharosilo.com or http://localhost:8080",
                },
            },
            required: ["email", "password"],
        },
        zod: z.object({
            email: z.string().email(),
            password: z.string().min(1),
            apiUrl: z.string().optional(),
        }),
        handler: async (input) => {
            // Use request with skipAuth
            const data = await request("POST", "/v1/auth/login", {
                body: { email: input.email, password: input.password },
                skipAuth: true,
            });
            // Also capture refresh cookie via fetch header — client.ts handles it via Cookie header,
            // but login response sets lipi_refresh; we extract from fetch manually via the client.
            // For now, stash accessToken; refreshToken is set inside client.ts via Set-Cookie parsing on next refresh.
            setTokens({ accessToken: data.accessToken });
            // Fetch /v1/me to confirm vault
            const me = await request("GET", "/v1/me");
            return { login: data, me };
        },
    },
    {
        name: "lipi_list_notes",
        description: "List all notes in the Lipi vault. Returns NoteMeta[] (id, path, name, size, updatedAt). Use tree=true to get a directory tree NoteTree[] for the sidebar.",
        inputSchema: {
            type: "object",
            properties: {
                tree: { type: "boolean", description: "If true, return directory tree instead of flat list" },
            },
            required: [],
        },
        zod: z.object({ tree: z.boolean().optional() }),
        handler: async (input) => {
            const q = input.tree ? "?tree=1" : "";
            return request("GET", `/v1/notes${q}`);
        },
    },
    {
        name: "lipi_read_note",
        description: "Read a single note by id. Returns full Note with content + ETag (updatedAt).",
        inputSchema: {
            type: "object",
            properties: {
                id: { type: "string", description: "Note id (UUID)" },
            },
            required: ["id"],
        },
        zod: z.object({ id: z.string().min(1) }),
        handler: async (input) => request("GET", `/v1/notes/${input.id}`),
    },
    {
        name: "lipi_read_note_by_name",
        description: "Read a note by name/path basename (e.g. '2083-05-12' or 'My Note'). Uses GET /v1/notes-by-name?name=. Handy for [[wikilink]] resolution.",
        inputSchema: {
            type: "object",
            properties: {
                name: { type: "string", description: "Note name or path basename without extension" },
            },
            required: ["name"],
        },
        zod: z.object({ name: z.string().min(1) }),
        handler: async (input) => request("GET", `/v1/notes-by-name?name=${encodeURIComponent(input.name)}`),
    },
    {
        name: "lipi_create_note",
        description: "Create a note at path with content. Idempotent on (user_id, path) — if path exists, returns existing note with 200 instead of 201. Path example: 'daily/2083-05-12.md' or 'My Note.md'.",
        inputSchema: {
            type: "object",
            properties: {
                path: { type: "string", description: "Note path, e.g. 'daily/2083-05-12.md'" },
                content: { type: "string", description: "Markdown content" },
            },
            required: ["path", "content"],
        },
        zod: z.object({ path: z.string().min(1), content: z.string() }),
        handler: async (input) => request("POST", "/v1/notes", { body: { path: input.path, content: input.content } }),
    },
    {
        name: "lipi_update_note",
        description: "Update a note's content. Requires ifMatch = updatedAt from last read (RFC3339Nano, e.g. '2026-08-28T12:00:00.123456789Z' or ETag value). Returns 409 update_conflict if stale — caller should re-read and retry.",
        inputSchema: {
            type: "object",
            properties: {
                id: { type: "string", description: "Note id" },
                content: { type: "string", description: "New markdown content" },
                ifMatch: {
                    type: "string",
                    description: "If-Match header value = updatedAt from GET (RFC3339Nano). Required.",
                },
            },
            required: ["id", "content", "ifMatch"],
        },
        zod: z.object({ id: z.string().min(1), content: z.string(), ifMatch: z.string().min(1) }),
        handler: async (input) => request("PUT", `/v1/notes/${input.id}`, {
            body: { content: input.content },
            ifMatch: input.ifMatch,
        }),
    },
    {
        name: "lipi_rename_note",
        description: "Rename/move a note to a new path. Returns 409 path_taken if target path already exists.",
        inputSchema: {
            type: "object",
            properties: {
                id: { type: "string", description: "Note id" },
                path: { type: "string", description: "New path, e -g. 'archive/Old Name.md'" },
            },
            required: ["id", "path"],
        },
        zod: z.object({ id: z.string().min(1), path: z.string().min(1) }),
        handler: async (input) => request("PATCH", `/v1/notes/${input.id}`, { body: { path: input.path } }),
    },
    {
        name: "lipi_delete_note",
        description: "Delete a note by id. Returns 204 on success.",
        inputSchema: {
            type: "object",
            properties: {
                id: { type: "string", description: "Note id" },
            },
            required: ["id"],
        },
        zod: z.object({ id: z.string().min(1) }),
        handler: async (input) => {
            await request("DELETE", `/v1/notes/${input.id}`);
            return { deleted: true, id: input.id };
        },
    },
    {
        name: "lipi_search",
        description: "Romanized search over the vault. Type romanized Devanagari and find Devanagari hits. Example: 'mero' finds 'मेरो', 'namaste' finds 'नमस्ते'. Also matches literal English. Returns SearchHit[] with path, name, score, snippet. Empty q returns empty array.",
        inputSchema: {
            type: "object",
            properties: {
                q: { type: "string", description: "Search query (romanized or literal)" },
            },
            required: ["q"],
        },
        zod: z.object({ q: z.string() }),
        handler: async (input) => request("GET", `/v1/search?q=${encodeURIComponent(input.q)}`),
    },
];
//# sourceMappingURL=tools.js.map