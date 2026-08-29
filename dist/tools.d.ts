import { z } from "zod";
export declare const tools: readonly [{
    readonly name: "lipi_login";
    readonly description: "Log in to Lipi with email + password. Caches accessToken + refreshToken for subsequent tools. Call this first if you have no token. Returns user + vault.";
    readonly inputSchema: {
        readonly type: "object";
        readonly properties: {
            readonly email: {
                readonly type: "string";
                readonly description: "Lipi account email";
            };
            readonly password: {
                readonly type: "string";
                readonly description: "Account password";
            };
            readonly apiUrl: {
                readonly type: "string";
                readonly description: "Optional Lipi API URL override, e.g. https://lipi-api.bharosilo.com or http://localhost:8080";
            };
        };
        readonly required: readonly ["email", "password"];
    };
    readonly zod: z.ZodObject<{
        email: z.ZodString;
        password: z.ZodString;
        apiUrl: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    readonly handler: (input: {
        email: string;
        password: string;
    }) => Promise<{
        login: {
            user: unknown;
            accessToken: string;
        };
        me: {
            user: unknown;
            vault: unknown;
        };
    }>;
}, {
    readonly name: "lipi_list_notes";
    readonly description: "List all notes in the Lipi vault. Returns NoteMeta[] (id, path, name, size, updatedAt). Use tree=true to get a directory tree NoteTree[] for the sidebar.";
    readonly inputSchema: {
        readonly type: "object";
        readonly properties: {
            readonly tree: {
                readonly type: "boolean";
                readonly description: "If true, return directory tree instead of flat list";
            };
        };
        readonly required: readonly [];
    };
    readonly zod: z.ZodObject<{
        tree: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strip>;
    readonly handler: (input: {
        tree?: boolean;
    }) => Promise<unknown>;
}, {
    readonly name: "lipi_read_note";
    readonly description: "Read a single note by id. Returns full Note with content + ETag (updatedAt).";
    readonly inputSchema: {
        readonly type: "object";
        readonly properties: {
            readonly id: {
                readonly type: "string";
                readonly description: "Note id (UUID)";
            };
        };
        readonly required: readonly ["id"];
    };
    readonly zod: z.ZodObject<{
        id: z.ZodString;
    }, z.core.$strip>;
    readonly handler: (input: {
        id: string;
    }) => Promise<unknown>;
}, {
    readonly name: "lipi_read_note_by_name";
    readonly description: "Read a note by name/path basename (e.g. '2083-05-12' or 'My Note'). Uses GET /v1/notes-by-name?name=. Handy for [[wikilink]] resolution.";
    readonly inputSchema: {
        readonly type: "object";
        readonly properties: {
            readonly name: {
                readonly type: "string";
                readonly description: "Note name or path basename without extension";
            };
        };
        readonly required: readonly ["name"];
    };
    readonly zod: z.ZodObject<{
        name: z.ZodString;
    }, z.core.$strip>;
    readonly handler: (input: {
        name: string;
    }) => Promise<unknown>;
}, {
    readonly name: "lipi_create_note";
    readonly description: "Create a note at path with content. Idempotent on (user_id, path) — if path exists, returns existing note with 200 instead of 201. Path example: 'daily/2083-05-12.md' or 'My Note.md'.";
    readonly inputSchema: {
        readonly type: "object";
        readonly properties: {
            readonly path: {
                readonly type: "string";
                readonly description: "Note path, e.g. 'daily/2083-05-12.md'";
            };
            readonly content: {
                readonly type: "string";
                readonly description: "Markdown content";
            };
        };
        readonly required: readonly ["path", "content"];
    };
    readonly zod: z.ZodObject<{
        path: z.ZodString;
        content: z.ZodString;
    }, z.core.$strip>;
    readonly handler: (input: {
        path: string;
        content: string;
    }) => Promise<unknown>;
}, {
    readonly name: "lipi_update_note";
    readonly description: "Update a note's content. Requires ifMatch = updatedAt from last read (RFC3339Nano, e.g. '2026-08-28T12:00:00.123456789Z' or ETag value). Returns 409 update_conflict if stale — caller should re-read and retry.";
    readonly inputSchema: {
        readonly type: "object";
        readonly properties: {
            readonly id: {
                readonly type: "string";
                readonly description: "Note id";
            };
            readonly content: {
                readonly type: "string";
                readonly description: "New markdown content";
            };
            readonly ifMatch: {
                readonly type: "string";
                readonly description: "If-Match header value = updatedAt from GET (RFC3339Nano). Required.";
            };
        };
        readonly required: readonly ["id", "content", "ifMatch"];
    };
    readonly zod: z.ZodObject<{
        id: z.ZodString;
        content: z.ZodString;
        ifMatch: z.ZodString;
    }, z.core.$strip>;
    readonly handler: (input: {
        id: string;
        content: string;
        ifMatch: string;
    }) => Promise<unknown>;
}, {
    readonly name: "lipi_rename_note";
    readonly description: "Rename/move a note to a new path. Returns 409 path_taken if target path already exists.";
    readonly inputSchema: {
        readonly type: "object";
        readonly properties: {
            readonly id: {
                readonly type: "string";
                readonly description: "Note id";
            };
            readonly path: {
                readonly type: "string";
                readonly description: "New path, e -g. 'archive/Old Name.md'";
            };
        };
        readonly required: readonly ["id", "path"];
    };
    readonly zod: z.ZodObject<{
        id: z.ZodString;
        path: z.ZodString;
    }, z.core.$strip>;
    readonly handler: (input: {
        id: string;
        path: string;
    }) => Promise<unknown>;
}, {
    readonly name: "lipi_delete_note";
    readonly description: "Delete a note by id. Returns 204 on success.";
    readonly inputSchema: {
        readonly type: "object";
        readonly properties: {
            readonly id: {
                readonly type: "string";
                readonly description: "Note id";
            };
        };
        readonly required: readonly ["id"];
    };
    readonly zod: z.ZodObject<{
        id: z.ZodString;
    }, z.core.$strip>;
    readonly handler: (input: {
        id: string;
    }) => Promise<{
        deleted: boolean;
        id: string;
    }>;
}, {
    readonly name: "lipi_search";
    readonly description: "Romanized search over the vault. Type romanized Devanagari and find Devanagari hits. Example: 'mero' finds 'मेरो', 'namaste' finds 'नमस्ते'. Also matches literal English. Returns SearchHit[] with path, name, score, snippet. Empty q returns empty array.";
    readonly inputSchema: {
        readonly type: "object";
        readonly properties: {
            readonly q: {
                readonly type: "string";
                readonly description: "Search query (romanized or literal)";
            };
        };
        readonly required: readonly ["q"];
    };
    readonly zod: z.ZodObject<{
        q: z.ZodString;
    }, z.core.$strip>;
    readonly handler: (input: {
        q: string;
    }) => Promise<unknown>;
}];
//# sourceMappingURL=tools.d.ts.map