import { eq } from 'drizzle-orm'
import { db } from '~~/server/db/config'
import { todos } from '~~/server/db/todo-models'

export default defineEventHandler(async (event) => {
  try {
    const id = getRouterParam(event, 'id')
    if (!id) {
      throw createError({
        statusCode: 400,
        statusMessage: "ID mancante nell'URL",
      })
    }

    const deleted = await db
      .delete(todos)
      .where(eq(todos.id, parseInt(id)))
      .returning()

    if (deleted.length === 0) {
      throw createError({
        statusCode: 404,
        statusMessage: `Todo con ID ${id} non trovato`,
      })
    }

    return { success: true, message: `Todo con ID ${id} eliminato` }
  } catch (e) {
    if (e && typeof e === 'object' && 'statusCode' in e) {
      throw e
    }
    throw createError({
      statusCode: 500,
      statusMessage: "Errore durante l'eliminazione del todo",
      cause: e,
    })
  }
})
