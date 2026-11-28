import { parse } from 'valibot'
import { db } from '~~/server/db/config'
import { todos } from '~~/server/db/todo-models'
import { TodoSchema } from "~/pages/todos/_todos_schema"

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event)
    const validated = parse(TodoSchema, body)

    const [newTodo] = await db
      .insert(todos)
      .values({
        text: validated.text,
        completed: false,
      })
      .returning()

    return newTodo
  } catch (e) {
    if (e instanceof Error) {
      throw createError({ statusCode: 400, message: e.message })
    }
    throw e
  }
})
