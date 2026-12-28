// Applies pending Prisma migrations. Runs automatically before `npm run dev`,
// `npm start` and on IIS startup (via scripts/start.mjs).
//
// Baseline (one time only, for databases created earlier with `db push`):
// - If prisma/migrations/0_init doesn't exist yet, it is generated from the
//   CURRENT DATABASE (what it already contains), so newer migrations still
//   apply on top of it. On an empty database it is generated from schema.prisma.
// - When a database has tables but no migration history, 0_init is marked as
//   applied only if the database matches 0_init exactly. Otherwise it stops.
// Then `prisma migrate deploy` applies only pending migrations. It is safe to
// run on every start: with nothing pending it does nothing.
//
// Development only (`npm run dev`, which passes --auto-create): after that, it
// compares schema.prisma with the database. If you changed the schema, it writes
// a new migration for the difference and applies it, so you never create
// migrations by hand. Changes that can lose data (dropping a table or column,
// changing a column type) need you to type "yes" first. Production (`npm start`,
// IIS) never creates migrations; it only applies the ones committed from dev.

import { spawnSync } from "node:child_process";
import readline from "node:readline/promises";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const schemaPath = path.join("prisma", "schema.prisma");
const migrationsDir = path.join(root, "prisma", "migrations");
const BASELINE = "0_init";
const baselineFile = path.join(migrationsDir, BASELINE, "migration.sql");
const prismaCli = path.join(root, "node_modules", "prisma", "build", "index.js");

// Settings from .env this script needs (Prisma reads the rest itself)
const envFile = existsSync(path.join(root, ".env")) ? readFileSync(path.join(root, ".env"), "utf8") : "";
const fromEnv = (name) => {
  if (process.env[name]) return process.env[name];
  const m = envFile.match(new RegExp(`^\\s*${name}\\s*=\\s*(.*)\\s*$`, "m"));
  return m ? m[1].trim().replace(/^(['"])(.*)\1$/, "$2") : undefined;
};

// Which database the school tables (schema.prisma) are migrated on:
//   one school (old single-school install): DATABASE_URL, as always
//   every school online (MULTI_SCHOOL=1):    none. DATABASE_URL is Campusly's main
//     database, and each school's own database is created and updated by the
//     Campusly API (it copies these migrations). `npm run dev` only writes the new
//     migration when schema.prisma changes, from the difference with the schema as
//     it was at the last migration (no database needed).
const multiSchool = fromEnv("MULTI_SCHOOL")?.trim() === "1";
const schoolDbUrl = multiSchool ? undefined : fromEnv("DATABASE_URL");
// schema.prisma as it was when the newest migration was written
const snapshotFile = path.join(migrationsDir, ".schema-at-last-migration.prisma");

const dbName = (url) => {
  try {
    return decodeURIComponent(new URL(url).pathname.replace(/^\//, "")).toLowerCase();
  } catch {
    return "";
  }
};
const platformDbs = new Set(
  ["campusly_main", dbName(fromEnv("CAMPUSLY_PLATFORM_DATABASE_URL") ?? ""), ...(multiSchool ? [dbName(fromEnv("DATABASE_URL") ?? "")] : [])].filter(Boolean)
);

// Every Prisma call below (including the temporary schema copy used to create a
// missing database) works on that database
if (schoolDbUrl) process.env.DATABASE_URL = schoolDbUrl;

function log(msg) {
  console.log(`[migrate] ${msg}`);
}

function prisma(args, capture = false) {
  const result = spawnSync(process.execPath, [prismaCli, ...args], {
    cwd: root,
    env: process.env,
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
  });
  if (result.error) throw result.error;
  return result;
}

function migrationFolders() {
  if (!existsSync(migrationsDir)) return [];
  return readdirSync(migrationsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

// SQL that would recreate the database exactly as it is right now.
function currentDatabaseSql() {
  const r = prisma(
    ["migrate", "diff", "--from-empty", "--to-schema-datasource", schemaPath, "--script"],
    true
  );
  if (r.status !== 0) {
    // P1003 = the database doesn't exist yet. Treat it as empty: Prisma creates
    // it on the first `migrate resolve` / `migrate deploy`.
    if (/P1003/.test(`${r.stdout}${r.stderr}`)) {
      log("Database doesn't exist yet. It will be created.");
      databaseMissing = true;
      return "";
    }
    throw new Error(`Could not read the database schema:\n${r.stderr}`);
  }
  return r.stdout;
}

let databaseMissing = false;

// Create the (empty) database. `migrate deploy` creates a missing database, so run
// it against a temporary copy of the schema with no migrations next to it.
function createEmptyDatabase() {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "prisma-create-db-"));
  try {
    mkdirSync(path.join(tmp, "migrations"));
    const tmpSchema = path.join(tmp, "schema.prisma");
    copyFileSync(path.join(root, schemaPath), tmpSchema);
    const r = prisma(["migrate", "deploy", "--schema", tmpSchema], true);
    if (r.status !== 0) {
      throw new Error(
        `Could not create the database. Create it yourself (pgAdmin: Databases > Create > Database) ` +
          `and start again.\n${r.stdout}${r.stderr}`
      );
    }
    databaseMissing = false;
    log("Database created.");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

const normalize = (sql) => sql.replace(/--.*$/gm, "").replace(/\s+/g, " ").trim();
const isEmptyDatabase = (sql) => !/CREATE\s+(TABLE|TYPE)/i.test(sql);

function writeLockFile() {
  const schema = readFileSync(path.join(root, schemaPath), "utf8");
  const provider =
    schema.match(/datasource\s+\w+\s*\{[^}]*provider\s*=\s*"(\w+)"/)?.[1] ?? "postgresql";
  writeFileSync(
    path.join(migrationsDir, "migration_lock.toml"),
    `# Please do not edit this file manually\n# It should be added in your version-control system (e.g., Git)\nprovider = "${provider}"\n`,
    "utf8"
  );
}

function createBaseline() {
  const dbSql = currentDatabaseSql();

  if (!isEmptyDatabase(dbSql)) {
    log(`Creating baseline migration ${BASELINE} from the current database...`);
    mkdirSync(path.dirname(baselineFile), { recursive: true });
    writeFileSync(baselineFile, dbSql, "utf8");
  } else {
    // Brand-new empty database: build everything from schema.prisma, and mark
    // the other migrations as applied because schema.prisma already includes them.
    // 0_init is written last, so a failure here leaves nothing half-done.
    log(`Empty database. Creating baseline migration ${BASELINE} from schema.prisma...`);
    const r = prisma(
      ["migrate", "diff", "--from-empty", "--to-schema-datamodel", schemaPath, "--script"],
      true
    );
    if (r.status !== 0) throw new Error(`Could not generate baseline migration:\n${r.stderr}`);
    if (databaseMissing) createEmptyDatabase();
    for (const name of migrationFolders().filter((n) => n !== BASELINE)) {
      if (prisma(["migrate", "resolve", "--applied", name]).status !== 0) {
        throw new Error(`prisma migrate resolve failed for ${name}.`);
      }
    }
    mkdirSync(path.dirname(baselineFile), { recursive: true });
    writeFileSync(baselineFile, r.stdout, "utf8");
  }
  writeLockFile();
  log(`Created prisma/migrations/${BASELINE}. Commit the prisma/migrations folder to git.`);
}

// Database has tables but no migration history (it was created with `db push`).
function baselineExistingDatabase() {
  log("Database has tables but no migration history (it was created with `db push`).");
  const matches = normalize(currentDatabaseSql()) === normalize(readFileSync(baselineFile, "utf8"));
  if (!matches) {
    throw new Error(
      `This database does not match prisma/migrations/${BASELINE}, so it can't be marked ` +
        `as applied safely. Bring the database in line with the schema that ${BASELINE} ` +
        `describes, or mark the migrations it already contains with ` +
        `\`npx prisma migrate resolve --applied <name>\`, then start the app again.`
    );
  }
  log(`Database matches ${BASELINE}. Marking it as already applied...`);
  if (prisma(["migrate", "resolve", "--applied", BASELINE]).status !== 0) {
    throw new Error("prisma migrate resolve failed.");
  }
}

function migrationAlreadyInBaseline(name) {
  const migrationPath = path.join(migrationsDir, name, "migration.sql");
  if (!existsSync(migrationPath) || !existsSync(baselineFile)) return false;
  const migrationSql = normalize(readFileSync(migrationPath, "utf8"));
  const baselineSql = normalize(readFileSync(baselineFile, "utf8"));
  if (!migrationSql) return false;
  if (baselineSql.includes(migrationSql)) return true;
  return objectsInBaseline(readFileSync(migrationPath, "utf8"), readFileSync(baselineFile, "utf8"));
}

/**
 * Same question by what the migration makes, when the text differs (0_init was made
 * from a database that already had it): every table, index and added column it
 * creates is already in the baseline. Anything else in it (data changes) means no.
 */
function objectsInBaseline(migration, baselineText) {
  const baseline = baselineText.replace(/\r\n/g, "\n");
  const sql = migration.replace(/\r\n/g, "\n").replace(/--.*$/gm, "");
  const tableBody = (t) => {
    const m = baseline.match(new RegExp(`CREATE TABLE "${t}" \\(([\\s\\S]*?)\\n\\);`));
    return m ? m[1] : null;
  };
  const statements = sql.split(";").map((x) => x.trim()).filter(Boolean);
  if (!statements.length) return false;
  for (const st of statements) {
    let m;
    if ((m = st.match(/^CREATE TABLE (?:IF NOT EXISTS )?"(\w+)"/i))) {
      if (!tableBody(m[1])) return false;
    } else if ((m = st.match(/^CREATE (?:UNIQUE )?INDEX (?:IF NOT EXISTS )?"(\w+)"/i))) {
      if (!baseline.includes(`"${m[1]}"`)) return false;
    } else if ((m = st.match(/^ALTER TABLE "(\w+)"\s+([\s\S]*)$/i))) {
      const body = tableBody(m[1]);
      if (!body) return false;
      const parts = m[2].split(/,\s*(?=ADD |ALTER )/i);
      for (const part of parts) {
        const col = part.match(/^ADD COLUMN (?:IF NOT EXISTS )?"(\w+)"/i);
        const fk = part.match(/^ADD CONSTRAINT "(\w+)"/i);
        const optional = part.match(/^ALTER COLUMN "(\w+)" DROP NOT NULL$/i);
        if (col) {
          if (!new RegExp(`^\\s*"${col[1]}"\\s`, "m").test(body)) return false;
        } else if (optional) {
          const line = body.match(new RegExp(`^\\s*"${optional[1]}"\\s.*$`, "m"));
          if (!line || /NOT NULL/i.test(line[0])) return false;
        } else if (fk) {
          if (!baseline.includes(`"${fk[1]}"`)) return false;
        } else return false;
      }
    } else return false;
  }
  return true;
}

// SQL needed to bring the database in line with schema.prisma ("" when in sync)
function pendingSchemaChanges() {
  const r = prisma(
    ["migrate", "diff", "--from-schema-datasource", schemaPath, "--to-schema-datamodel", schemaPath,
     "--script", "--exit-code"],
    true
  );
  if (r.status === 0) return "";
  if (r.status === 2) return r.stdout;
  throw new Error(`Could not compare schema.prisma with the database:\n${r.stderr}`);
}

// Statements that can delete data or fail on existing rows
const RISKY = [
  [/DROP TABLE\s+"?([\w.]+)"?/gi, (m) => `drops table ${m[1]}`],
  [/DROP COLUMN\s+"?(\w+)"?/gi, (m) => `drops column ${m[1]}`],
  [/ALTER COLUMN\s+"?(\w+)"?\s+(?:SET DATA\s+)?TYPE/gi, (m) => `changes the type of column ${m[1]}`],
  [/ALTER COLUMN\s+"?(\w+)"?\s+SET NOT NULL/gi, (m) => `makes column ${m[1]} required (fails if rows are empty)`],
  [/DROP TYPE\s+"?(\w+)"?/gi, (m) => `drops enum ${m[1]}`],
  [/CREATE UNIQUE INDEX/gi, () => "adds a unique constraint (fails if existing rows have duplicates)"],
];

function riskyChanges(sql) {
  // A unique index on a table created in this same migration is safe (the table is empty)
  const created = new Set([...sql.matchAll(/CREATE TABLE\s+"?([\w.]+)"?/gi)].map((m) => m[1]));
  const checked = sql.replace(/CREATE UNIQUE INDEX\s+"?[\w.]+"?\s+ON\s+"?([\w.]+)"?[^;]*;/gi, (stmt, table) =>
    created.has(table) ? "" : stmt
  );
  const found = [];
  for (const [re, describe] of RISKY) for (const m of checked.matchAll(re)) found.push(describe(m));
  return [...new Set(found)];
}

function migrationName(sql) {
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  const tables = [...sql.matchAll(/(?:CREATE TABLE|ALTER TABLE|DROP TABLE)\s+"?(\w+)"?/gi)].map((m) => m[1]);
  const hint = [...new Set(tables)].slice(0, 3).join("_").toLowerCase().replace(/[^a-z0-9_]/g, "") || "schema";
  return `${stamp}_auto_${hint}`;
}

async function confirm(question) {
  if (!process.stdin.isTTY) return false;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(question)).trim().toLowerCase() === "yes";
  } finally {
    rl.close();
  }
}

// Asks before a change that can lose data; throws if not confirmed
async function confirmRisks(sql) {
  const risks = riskyChanges(sql);
  if (risks.length) {
    log("WARNING: this change can lose data or fail on existing rows:");
    for (const r of risks) log(`  - ${r}`);
    log("Note: renaming a field or model looks like drop + add, which deletes that data.");
    const ok = await confirm('[migrate] Type "yes" to create and apply this migration: ');
    if (!ok) {
      if (!process.stdin.isTTY) {
        throw new Error(
          "Schema change can lose data, so it was not applied automatically and the app was not started. " +
            "Run `npm run db:deploy -- --auto-create` in a terminal on this PC and type yes, then start the app again."
        );
      }
      throw new Error(
        "Schema change not applied. Undo it in schema.prisma, or run `npm run dev` again and type yes. " +
          "To keep data on a rename, create the migration by hand: `npm run db:migrate -- --create-only --name rename_x`, " +
          "edit the SQL to use RENAME, then start again."
      );
    }
  }
}

/**
 * MULTI_SCHOOL: write the migration for what changed in schema.prisma since the
 * last one, comparing the two schema files (no database). The Campusly API applies
 * it to every school's database on its next start.
 */
async function migrationFromSnapshot() {
  if (!existsSync(prismaCli)) throw new Error("Prisma CLI not found in node_modules. Run `npm install` first.");
  if (!existsSync(snapshotFile)) {
    mkdirSync(migrationsDir, { recursive: true });
    copyFileSync(path.join(root, schemaPath), snapshotFile);
    log("Saved schema.prisma as the starting point: the next change to it gets its own migration.");
    return;
  }
  const r = prisma(["migrate", "diff", "--from-schema-datamodel", path.relative(root, snapshotFile), "--to-schema-datamodel", schemaPath, "--script"], true);
  if (r.status !== 0) throw new Error(`Could not compare schema.prisma with the last migration:\n${r.stderr}`);
  const sql = r.stdout ?? "";
  if (!sql.replace(/--.*$/gm, "").trim()) {
    log("School tables: no new changes in schema.prisma.");
    return;
  }
  log("schema.prisma changed since the last migration.");
  await confirmRisks(sql);
  const name = migrationName(sql);
  mkdirSync(path.join(migrationsDir, name), { recursive: true });
  writeFileSync(path.join(migrationsDir, name, "migration.sql"), sql, "utf8");
  copyFileSync(path.join(root, schemaPath), snapshotFile);
  log(`Created migration prisma/migrations/${name}. The Campusly API applies it to every school's database when it next starts.`);
}

async function autoCreateMigration() {
  const sql = pendingSchemaChanges();
  if (!sql.trim()) return;

  log("schema.prisma has changes that aren't in the database yet.");
  await confirmRisks(sql);

  const name = migrationName(sql);
  mkdirSync(path.join(migrationsDir, name), { recursive: true });
  writeFileSync(path.join(migrationsDir, name, "migration.sql"), sql, "utf8");
  log(`Created migration prisma/migrations/${name} (kept on this PC only, not in git).`);

  const deploy = prisma(["migrate", "deploy"], true);
  process.stdout.write(deploy.stdout ?? "");
  if (deploy.status !== 0) {
    process.stderr.write(deploy.stderr ?? "");
    throw new Error(
      `Migration ${name} failed. Fix the problem (or delete that folder and adjust schema.prisma), then start again.`
    );
  }
}

export async function runMigrations({ autoCreate = false } = {}) {
  if (multiSchool) {
    // No school database here: the Campusly API keeps every school's database up to date
    if (autoCreate) await migrationFromSnapshot();
    else log("Skipped: school databases are created and updated by the Campusly API.");
    return;
  }
  if (!schoolDbUrl) {
    log("Skipped: DATABASE_URL is not set.");
    return;
  }
  // Never put school tables into Campusly's main database
  if (platformDbs.has(dbName(schoolDbUrl))) {
    log(`Skipped: "${dbName(schoolDbUrl)}" is Campusly's main database, which has no school tables.`);
    return;
  }
  log(`School tables: database "${dbName(schoolDbUrl)}"`);
  if (!existsSync(prismaCli)) {
    throw new Error("Prisma CLI not found in node_modules. Run `npm install` first.");
  }

  if (!existsSync(baselineFile)) createBaseline();

  log("Applying pending migrations (prisma migrate deploy)...");
  let deploy = prisma(["migrate", "deploy"], true);
  process.stdout.write(deploy.stdout ?? "");

  if (deploy.status !== 0 && /P3005/.test(`${deploy.stdout}${deploy.stderr}`)) {
    baselineExistingDatabase();
    deploy = prisma(["migrate", "deploy"], true);
    process.stdout.write(deploy.stdout ?? "");
  }

  if (deploy.status !== 0) {
    const details = `${deploy.stdout}${deploy.stderr}`;
    const alreadyApplied = migrationFolders()
      .filter((name) => name !== BASELINE)
      .filter((name) => migrationAlreadyInBaseline(name));

    // P3009: an earlier start stopped on the same thing and left it marked as failed
    if (alreadyApplied.length && /42P07|already exists|P3009/i.test(details)) {
      for (const name of alreadyApplied) {
        log(`Migration ${name} is already included in ${BASELINE}. Marking it as applied.`);
        const resolve = prisma(["migrate", "resolve", "--applied", name], true);
        process.stdout.write(resolve.stdout ?? "");
        // P3008: already recorded as applied, nothing to do
        if (resolve.status !== 0 && !/P3008/.test(`${resolve.stdout}${resolve.stderr}`)) {
          process.stderr.write(resolve.stderr ?? "");
          throw new Error(`Could not resolve ${name} as already applied.`);
        }
      }
      deploy = prisma(["migrate", "deploy"], true);
      process.stdout.write(deploy.stdout ?? "");
    }
  }

  if (deploy.status !== 0) {
    process.stderr.write(deploy.stderr ?? "");
    throw new Error("Database migration failed. The app was not started.");
  }

  if (autoCreate) await autoCreateMigration();
  log("Database is up to date.");
}

// Allow running directly: `node scripts/migrate.mjs [--auto-create]`
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    await runMigrations({ autoCreate: process.argv.includes("--auto-create") });
  } catch (err) {
    console.error(`[migrate] ${err.message}`);
    process.exit(1);
  }
}
