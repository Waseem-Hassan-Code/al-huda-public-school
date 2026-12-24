/**
 * Model facts for desktop sync, read from Prisma's DMMF so nothing is hard-coded:
 * table name <-> model, the scalar columns to copy, and an order where a table
 * always comes after the tables it points to.
 *
 * Copy of campusly/apps/api/src/sync/model-map.ts (the cloud side).
 * Keep the two identical.
 */

export interface DmmfField {
  name: string;
  kind: string; // scalar | enum | object | unsupported
  type: string;
  isList: boolean;
  relationFromFields?: readonly string[] | null;
  isUpdatedAt?: boolean;
}
export interface DmmfModel {
  name: string;
  dbName: string | null;
  fields: readonly DmmfField[];
}

export interface ModelInfo {
  name: string;
  table: string;
  delegate: string;
  fields: DmmfField[];
  hasUpdatedAt: boolean;
  parents: string[];
}

export class ModelMap {
  readonly byName = new Map<string, ModelInfo>();
  readonly byTable = new Map<string, ModelInfo>();
  /** Parents before children */
  readonly order: ModelInfo[];

  constructor(models: readonly DmmfModel[]) {
    for (const m of models) {
      const fields = m.fields.filter((f) => f.kind === "scalar" || f.kind === "enum");
      if (!fields.some((f) => f.name === "id")) continue;
      const parents = [
        ...new Set(m.fields.filter((f) => f.kind === "object" && f.relationFromFields?.length && f.type !== m.name).map((f) => f.type)),
      ];
      const info: ModelInfo = {
        name: m.name,
        table: m.dbName ?? m.name,
        delegate: m.name.charAt(0).toLowerCase() + m.name.slice(1),
        fields,
        hasUpdatedAt: fields.some((f) => f.name === "updatedAt"),
        parents,
      };
      this.byName.set(m.name, info);
      this.byTable.set(info.table, info);
    }
    this.order = topoSort([...this.byName.values()]);
  }

  rank(model: string): number {
    return this.order.findIndex((m) => m.name === model);
  }

  /** JSON row (dates as text) -> data Prisma accepts. Unknown columns are dropped. */
  fromWire(model: string, row: Record<string, unknown>, jsonNull: unknown): Record<string, unknown> {
    const info = this.byName.get(model);
    if (!info) throw new Error(`Unknown model ${model}`);
    const data: Record<string, unknown> = {};
    for (const f of info.fields) {
      if (!(f.name in row)) continue;
      const v = row[f.name];
      if (v === null || v === undefined) {
        data[f.name] = f.type === "Json" ? jsonNull : null;
      } else if (f.isList) {
        data[f.name] = Array.isArray(v) ? v : typeof v === "string" ? safeJson(v) : v;
      } else if (f.type === "DateTime") {
        data[f.name] = new Date(v as string);
      } else if (f.type === "BigInt") {
        data[f.name] = BigInt(v as string);
      } else if (f.type === "Bytes") {
        data[f.name] = Buffer.from(v as string, "base64");
      } else {
        data[f.name] = v;
      }
    }
    return data;
  }

  /** Prisma row -> plain JSON. */
  toWire(model: string, row: Record<string, unknown>): Record<string, unknown> {
    const info = this.byName.get(model);
    if (!info) throw new Error(`Unknown model ${model}`);
    const out: Record<string, unknown> = {};
    for (const f of info.fields) {
      const v = row[f.name];
      if (v === undefined) continue;
      if (v instanceof Date) out[f.name] = v.toISOString();
      else if (typeof v === "bigint") out[f.name] = v.toString();
      else if (Buffer.isBuffer(v)) out[f.name] = v.toString("base64");
      else if (v !== null && typeof v === "object" && "toFixed" in (v as object) && !Array.isArray(v)) out[f.name] = String(v);
      else out[f.name] = v;
    }
    return out;
  }
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return s;
  }
}

function topoSort(models: ModelInfo[]): ModelInfo[] {
  const byName = new Map(models.map((m) => [m.name, m]));
  const done = new Set<string>();
  const out: ModelInfo[] = [];
  const sorted = [...models].sort((a, b) => a.name.localeCompare(b.name));
  // Repeatedly take every model whose parents are all placed; break cycles alphabetically
  while (out.length < models.length) {
    const ready = sorted.filter((m) => !done.has(m.name) && m.parents.every((p) => done.has(p) || !byName.has(p)));
    const take = ready.length ? ready : [sorted.find((m) => !done.has(m.name))!];
    for (const m of take) {
      done.add(m.name);
      out.push(m);
    }
  }
  return out;
}
