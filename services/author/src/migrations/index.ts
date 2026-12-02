import { sql } from "../utils/db.js";

interface Migration {
  version: string;
  up: () => Promise<unknown>;
}

const migrations: Migration[] = [
  {
    version: "001_initial_blog_tables",
    up: async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS blogs(
          id SERIAL PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          description VARCHAR(255) NOT NULL,
          blogcontent TEXT NOT NULL,
          image VARCHAR(255) NOT NULL,
          category VARCHAR(255) NOT NULL,
          author VARCHAR(255) NOT NULL,
          create_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS comments(
          id SERIAL PRIMARY KEY,
          comment VARCHAR(255) NOT NULL,
          userid VARCHAR(255) NOT NULL,
          username VARCHAR(255) NOT NULL,
          blogid VARCHAR(255) NOT NULL,
          create_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS savedblogs(
          id SERIAL PRIMARY KEY,
          userid VARCHAR(255) NOT NULL,
          blogid VARCHAR(255) NOT NULL,
          create_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;
    },
  },
  {
    version: "002_blog_query_indexes",
    up: async () => {
      await sql`CREATE INDEX IF NOT EXISTS blogs_create_at_idx ON blogs (create_at DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS blogs_category_create_at_idx ON blogs (category, create_at DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS comments_blogid_create_at_idx ON comments (blogid, create_at DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS savedblogs_userid_create_at_idx ON savedblogs (userid, create_at DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS savedblogs_blogid_idx ON savedblogs (blogid)`;
    },
  },
  {
    version: "003_story_workflow_and_metadata",
    up: async () => {
      await sql`ALTER TABLE blogs ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'published'`;
      await sql`ALTER TABLE blogs ADD COLUMN IF NOT EXISTS tags JSONB NOT NULL DEFAULT '[]'::jsonb`;
      await sql`ALTER TABLE blogs ADD COLUMN IF NOT EXISTS read_time_minutes INTEGER NOT NULL DEFAULT 1`;
      await sql`CREATE INDEX IF NOT EXISTS blogs_status_create_at_idx ON blogs (status, create_at DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS blogs_author_status_create_at_idx ON blogs (author, status, create_at DESC)`;
    },
  },
  {
    version: "004_cache_invalidation_outbox",
    up: async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS cache_invalidation_outbox(
          event_id VARCHAR(64) PRIMARY KEY,
          keys JSONB NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          next_attempt_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          delivered_at TIMESTAMP,
          last_error VARCHAR(500)
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS cache_invalidation_outbox_pending_idx ON cache_invalidation_outbox (next_attempt_at) WHERE delivered_at IS NULL`;
    },
  },
];

export async function runMigrations() {
  await sql`
    CREATE TABLE IF NOT EXISTS schema_migrations(
      version VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `;

  const applied = await sql`SELECT version FROM schema_migrations`;
  const appliedVersions = new Set(applied.map((row) => String(row.version)));

  for (const migration of migrations) {
    if (appliedVersions.has(migration.version)) continue;
    await migration.up();
    await sql`INSERT INTO schema_migrations (version) VALUES (${migration.version})`;
    console.log(`Applied database migration ${migration.version}`);
  }
}
