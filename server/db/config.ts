import { Pool } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'

import { todos } from './todo-models'
import { sheets } from './sheet-models'

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

export const db = drizzle(pool, {
  schema: { todos, sheets },
})
