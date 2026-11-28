import { pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-valibot'

export const sheets = pgTable('Sheet', {
  id: serial('id').primaryKey(),
  docId: text('docId').notNull().unique(),
  title: text('title').notNull(),
  sections: text('sections').notNull(),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { precision: 3 })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
})

export const SheetInsertSchema = createInsertSchema(sheets)
export const SheetSelectSchema = createSelectSchema(sheets)
export const SheetUpdateSchema = createUpdateSchema(sheets)
