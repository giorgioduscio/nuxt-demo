import { boolean, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-valibot'

export const todos = pgTable('Todo', {
  id: serial('id').primaryKey(),
  text: text('text').notNull(),
  completed: boolean('completed').notNull().default(false),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
})

export const TodoInsertSchema = createInsertSchema(todos)
export const TodoSelectSchema = createSelectSchema(todos)
export const TodoUpdateSchema = createUpdateSchema(todos)
