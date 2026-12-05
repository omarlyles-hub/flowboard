import { vi } from "vitest";

/**
 * An in-memory stand-in for the Supabase client, so tests never touch the real database.
 * It implements just the calls Flowboard makes: `from(table)` with select / insert / update /
 * delete / eq / order / single / maybeSingle, `channel().on().subscribe()`, `removeChannel`, and `auth.*`.
 *
 * Tests drive it through the `fake` singleton: seed rows, read them back, inject failures, fire
 * realtime events (as if another tab changed something), and inspect the recorded calls.
 */

export type Row = Record<string, unknown>;
export type TableName = "boards" | "cards";
type Op = "select" | "insert" | "update" | "delete";
type Result = { data: unknown; error: Error | null };

/** Supabase reports failures as Error objects (PostgrestError extends Error), and the app relies on that. */
function dbError(message: string): Error {
  return Object.assign(new Error(message), { name: "PostgrestError", code: "", details: "", hint: "" });
}
export interface RecordedCall {
  table: TableName;
  op: Op;
  payload: Row | null;
  filters: [string, unknown][];
}
export interface RealtimePayload {
  eventType: "INSERT" | "UPDATE" | "DELETE";
  new?: Row;
  old?: Row;
}
interface Subscription {
  table: string;
  filter?: string;
  callback: (payload: RealtimePayload) => void;
}

export const TEST_USER = { id: "user-1", email: "tester@example.com" };

const uuid = () => crypto.randomUUID();

function defaults(table: TableName): Row {
  const now = new Date().toISOString();
  if (table === "boards") return { id: uuid(), created_at: now, user_id: TEST_USER.id };
  return {
    id: uuid(),
    description: "",
    assignee: "",
    priority: "Medium",
    due_date: null,
    column_id: "backlog",
    created_at: now,
    position: Date.now(),
  };
}

class Query implements PromiseLike<Result> {
  private op: Op = "select";
  private payload: Row | null = null;
  private filters: [string, unknown][] = [];
  private orders: { column: string; ascending: boolean }[] = [];
  private mode: "many" | "single" | "maybe" = "many";
  private returning = false;

  constructor(
    private db: FakeSupabase,
    private table: TableName
  ) {}

  select(_columns?: string) {
    if (this.op === "select") return this;
    this.returning = true; // insert(...).select() returns the written row
    return this;
  }
  insert(row: Row) {
    this.op = "insert";
    this.payload = row;
    return this;
  }
  update(patch: Row) {
    this.op = "update";
    this.payload = patch;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push([column, value]);
    return this;
  }
  order(column: string, options?: { ascending?: boolean }) {
    this.orders.push({ column, ascending: options?.ascending ?? true });
    return this;
  }
  single() {
    this.mode = "single";
    return this;
  }
  maybeSingle() {
    this.mode = "maybe";
    return this;
  }

  then<R1 = Result, R2 = never>(
    onfulfilled?: ((value: Result) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null
  ): Promise<R1 | R2> {
    return Promise.resolve().then(() => this.execute()).then(onfulfilled, onrejected);
  }

  private matches(row: Row) {
    return this.filters.every(([column, value]) => row[column] === value);
  }

  private shape(rows: Row[]): Result {
    const copy = rows.map((r) => ({ ...r }));
    if (this.mode === "many") return { data: copy, error: null };
    if (this.mode === "maybe") return { data: copy[0] ?? null, error: null };
    if (copy.length !== 1) {
      return { data: null, error: dbError("JSON object requested, multiple (or no) rows returned") };
    }
    return { data: copy[0], error: null };
  }

  private execute(): Result {
    this.db.calls.push({ table: this.table, op: this.op, payload: this.payload, filters: [...this.filters] });
    const failure = this.db.takeFailure(this.table, this.op);
    if (failure) return { data: null, error: dbError(failure) };

    const rows = this.db.tables[this.table];
    if (this.op === "select") {
      const found = rows.filter((r) => this.matches(r));
      for (const { column, ascending } of [...this.orders].reverse()) {
        found.sort((a, b) => {
          const x = a[column] as string | number;
          const y = b[column] as string | number;
          const cmp = x < y ? -1 : x > y ? 1 : 0;
          return ascending ? cmp : -cmp;
        });
      }
      return this.shape(found);
    }
    if (this.op === "insert") {
      const row = { ...defaults(this.table), ...this.payload };
      if (rows.some((r) => r.id === row.id)) {
        return { data: null, error: dbError("duplicate key value violates unique constraint") };
      }
      rows.push(row);
      return this.returning ? this.shape([row]) : { data: null, error: null };
    }
    const found = rows.filter((r) => this.matches(r));
    if (this.op === "update") {
      for (const r of found) Object.assign(r, this.payload);
    } else {
      this.db.tables[this.table] = rows.filter((r) => !this.matches(r));
    }
    return this.returning ? this.shape(found) : { data: null, error: null };
  }
}

function createAuth(db: FakeSupabase) {
  return {
    getSession: vi.fn(async () => ({ data: { session: db.session }, error: null })),
    onAuthStateChange: vi.fn((callback: (event: string, session: unknown) => void) => {
      db.authListeners.add(callback);
      return { data: { subscription: { unsubscribe: () => db.authListeners.delete(callback) } } };
    }),
    signInWithPassword: vi.fn(async (_credentials: unknown) => ({ data: {}, error: null as { message: string } | null })),
    signUp: vi.fn(async (_credentials: unknown) => ({
      data: { session: null as unknown },
      error: null as { message: string } | null,
    })),
    signInWithOtp: vi.fn(async (_credentials: unknown) => ({ data: {}, error: null as { message: string } | null })),
    resend: vi.fn(async (_credentials: unknown) => ({ data: {}, error: null as { message: string } | null })),
    resetPasswordForEmail: vi.fn(async (_email: string, _options?: unknown) => ({
      data: {},
      error: null as { message: string } | null,
    })),
    updateUser: vi.fn(async (_attributes: unknown) => ({ data: {}, error: null as { message: string } | null })),
    signOut: vi.fn(async () => {
      db.setSession(null);
      return { error: null };
    }),
  };
}

export class FakeSupabase {
  tables: Record<TableName, Row[]> = { boards: [], cards: [] };
  calls: RecordedCall[] = [];
  session: { user: typeof TEST_USER } | null = null;
  authListeners = new Set<(event: string, session: unknown) => void>();
  private subscriptions = new Set<Subscription>();
  private failures: { table: TableName; op: Op; message: string }[] = [];
  auth = createAuth(this);

  /** The object the app sees as `supabase`. */
  client = {
    from: (table: TableName) => new Query(this, table),
    channel: (_name: string) => {
      const pending: Subscription[] = [];
      const channel = {
        on: (_type: string, filter: { table: string; filter?: string }, callback: Subscription["callback"]) => {
          pending.push({ table: filter.table, filter: filter.filter, callback });
          return channel;
        },
        subscribe: () => {
          pending.forEach((s) => this.subscriptions.add(s));
          return channel;
        },
        _subscriptions: pending,
      };
      return channel;
    },
    removeChannel: (channel: { _subscriptions?: Subscription[] }) => {
      channel._subscriptions?.forEach((s) => this.subscriptions.delete(s));
      return Promise.resolve("ok");
    },
    // Looked up on each call, so reset() can swap in fresh mock functions.
    get auth() {
      return fake.auth;
    },
  };

  /** Back to an empty database, signed out, no failures. Call before every test. */
  reset() {
    this.tables = { boards: [], cards: [] };
    this.calls = [];
    this.session = null;
    this.authListeners.clear();
    this.subscriptions.clear();
    this.failures = [];
    this.auth = createAuth(this);
  }

  seed(table: TableName, rows: Row[]) {
    this.tables[table].push(...rows.map((r) => ({ ...defaults(table), ...r })));
  }
  rows(table: TableName): Row[] {
    return this.tables[table].map((r) => ({ ...r }));
  }
  row(table: TableName, id: string): Row | undefined {
    return this.rows(table).find((r) => r.id === id);
  }
  callsFor(table: TableName, op: Op) {
    return this.calls.filter((c) => c.table === table && c.op === op);
  }

  /** The next `op` on `table` fails with this message (the database "rejects" it). */
  failNext(table: TableName, op: Op, message = "Simulated database error") {
    this.failures.push({ table, op, message });
  }
  takeFailure(table: TableName, op: Op): string | null {
    const i = this.failures.findIndex((f) => f.table === table && f.op === op);
    return i === -1 ? null : this.failures.splice(i, 1)[0].message;
  }

  /** Pretend another browser tab changed a row: delivers a realtime event to matching subscribers. */
  emit(table: TableName, payload: RealtimePayload) {
    for (const s of this.subscriptions) {
      if (s.table !== table) continue;
      if (s.filter && payload.new) {
        const [column, rest] = s.filter.split("=eq.");
        if (String(payload.new[column]) !== rest) continue;
      }
      s.callback(payload);
    }
  }

  /** Sign a user in or out and tell the app, the way Supabase's auth listener does. */
  setSession(user: typeof TEST_USER | null) {
    this.session = user ? { user } : null;
    this.authListeners.forEach((cb) => cb(user ? "SIGNED_IN" : "SIGNED_OUT", this.session));
  }
}

export const fake = new FakeSupabase();
