import { eq } from 'drizzle-orm'
import { db } from '~~/server/db/config'
import { todos } from '~~/server/db/todo-models'
import type { Todo } from "~/pages/todos/_todos_schema"

export default defineEventHandler(async (event) => {
  try {
    const id = getRouterParam(event, 'id')
    const body = await readBody<Todo>(event)
    
    if (!id) {
      throw createError({
        statusCode: 400,
        statusMessage: "ID mancante nell'URL",
      })
    }

    const [updatedTodo] = await db
      .update(todos)
      .set({
        text: body.text,
        completed: body.completed,
      })
      .where(eq(todos.id, parseInt(id)))
      .returning()

    if (!updatedTodo) {
      throw createError({
        statusCode: 404,
        statusMessage: `Todo con ID ${id} non trovato`,
      })
    }

    return updatedTodo
  } catch (e) {
    if (e && typeof e === 'object' && 'statusCode' in e) {
      throw e
    }
    throw createError({
      statusCode: 500,
      statusMessage: "Errore durante l'aggiornamento del todo",
      cause: e,
    })
  }
})
