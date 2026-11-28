import { desc } from 'drizzle-orm'
import { db } from '~~/server/db/config'
import { todos } from '~~/server/db/todo-models'

export default defineEventHandler(async (event) => {
  try {
    const result = await db
      .select()
      .from(todos)
      .orderBy(desc(todos.createdAt))
    return result
  } catch (e) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Errore durante il recupero dei todos',
      cause: e
    })
  }
})
