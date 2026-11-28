# Procedura: creare una pagina completa (DB → Backend → Frontend)

Questa guida descrive il flusso completo per aggiungere una nuova sezione all'applicazione, usando come esempio una pagina **"articoli"** con CRUD completo.

Lo stack coinvolto:

- **Database**: PostgreSQL (Docker) + Drizzle ORM
- **Validazione**: Valibot (schemi generati da `drizzle-valibot`)
- **Backend**: Nitro (`server/api/` in Nuxt)
- **Frontend**: Vue 3 + file-based routing (`app/pages/`)

---

## 1. Database — `server/db/article-models.ts`

Aggiungi la tabella Drizzle. I nomi delle tabelle seguono la convenzione esistente (PascalCase tra virgolette):

```ts
import { pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core'

export const articles = pgTable('Article', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  content: text('content'),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
})
```

Genera ed applica la migrazione:

```bash
npm run db:generate -- --name add_articles
npm run db:migrate
```

> In Docker: `docker compose exec nuxt-vue-app npm run db:generate -- --name add_articles` e poi `db:migrate`.

---

## 2. Validators Valibot — stesso file `server/db/article-models.ts`

Gli schemi si generano automaticamente dalla tabella:

```ts
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-valibot'

export const ArticleInsertSchema = createInsertSchema(articles)
export const ArticleSelectSchema = createSelectSchema(articles)
export const ArticleUpdateSchema = createUpdateSchema(articles)
```

Per regole custom (es. `v.pipe(schema, v.minLength(3))`), passa un override come secondo argomento di `createInsertSchema`.

---

## 3. Backend — `server/api/articles/`

Nitro usa **file-based routing**: il percorso del file diventa l'URL dell'endpoint.

| File | Endpoint | Metodo |
|---|---|---|
| `server/api/articles/index.get.ts` | `/api/articles` | GET (lista) |
| `server/api/articles/index.post.ts` | `/api/articles` | POST (crea) |
| `server/api/articles/[id].get.ts` | `/api/articles/:id` | GET (dettaglio) |
| `server/api/articles/[id].put.ts` | `/api/articles/:id` | PUT (aggiorna) |
| `server/api/articles/[id].delete.ts` | `/api/articles/:id` | DELETE |

### Import comuni

```ts
import { eq, desc } from 'drizzle-orm'
import { db } from '~~/server/db/config'
import { articles } from '~~/server/db/article-models'
```

### `index.get.ts` — lista

```ts
import { desc } from 'drizzle-orm'
import { db } from '~~/server/db/config'
import { articles } from '~~/server/db/article-models'

export default defineEventHandler(async () => {
  return db
    .select()
    .from(articles)
    .orderBy(desc(articles.createdAt))
})
```

### `index.post.ts` — crea (con validazione Valibot)

```ts
import { parse } from 'valibot'
import { db } from '~~/server/db/config'
import { articles } from '~~/server/db/article-models'
import { ArticleInsertSchema } from '~~/server/db/article-models'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const data = parse(ArticleInsertSchema, body) // lancia errore se non valido

  const [article] = await db
    .insert(articles)
    .values(data)
    .returning()

  return article
})
```

### `[id].put.ts` — aggiorna

```ts
import { eq } from 'drizzle-orm'
import { db } from '~~/server/db/config'
import { articles } from '~~/server/db/article-models'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: "ID mancante nell'URL" })
  }

  const body = await readBody(event)

  const [article] = await db
    .update(articles)
    .set({ title: body.title, content: body.content })
    .where(eq(articles.id, Number(id)))
    .returning()

  if (!article) {
    throw createError({ statusCode: 404, statusMessage: `Articolo ${id} non trovato` })
  }

  return article
})
```

### `[id].delete.ts` — elimina

```ts
import { eq } from 'drizzle-orm'
import { db } from '~~/server/db/config'
import { articles } from '~~/server/db/article-models'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: "ID mancante nell'URL" })
  }

  const deleted = await db
    .delete(articles)
    .where(eq(articles.id, Number(id)))
    .returning()

  if (deleted.length === 0) {
    throw createError({ statusCode: 404, statusMessage: `Articolo ${id} non trovato` })
  }

  return { success: true, message: `Articolo ${id} eliminato` }
})
```

> **Alternativa veloce**: per un CRUD standard puoi usare `CrudGenerator` (`server/_crud_generator.ts`) con un plugin in `server/plugins/` — vedi `sheet-actions.ts` come esempio. Gestisce create/readAll/readOne/update/delete, ricerca `?q=` e serializzazione JSON in ~20 righe di configurazione.

---

## 4. Frontend — `app/pages/articles/`

Anche qui vale il file-based routing:

- `app/pages/articles/index.vue` → `/articles` (lista)
- `app/pages/articles/[id].vue` → `/articles/123` (dettaglio)
- `app/pages/articles/new.vue` → `/articles/new` (form creazione, opzionale)

### `index.vue` — lista con fetch e delete

```vue
<script setup lang="ts">
const { data: articles, refresh } = await useFetch('/api/articles')

async function remove(id: number) {
  await $fetch(`/api/articles/${id}`, { method: 'DELETE' })
  refresh()
}
</script>

<template>
  <div class="container py-4">
    <h1>Articoli</h1>
    <NuxtLink to="/articles/new" class="btn btn-primary mb-3">Nuovo articolo</NuxtLink>
    <ul class="list-group">
      <li v-for="a in articles" :key="a.id" class="list-group-item d-flex justify-content-between">
        <NuxtLink :to="`/articles/${a.id}`">{{ a.title }}</NuxtLink>
        <button class="btn btn-sm btn-danger" @click="remove(a.id)">Elimina</button>
      </li>
    </ul>
  </div>
</template>
```

### `new.vue` — form di creazione

```vue
<script setup lang="ts">
const form = reactive({ title: '', content: '' })

async function save() {
  await $fetch('/api/articles', { method: 'POST', body: form })
  navigateTo('/articles')
}
</script>

<template>
  <div class="container py-4">
    <h1>Nuovo articolo</h1>
    <form @submit.prevent="save">
      <input v-model="form.title" class="form-control mb-2" placeholder="Titolo" required />
      <textarea v-model="form.content" class="form-control mb-2" placeholder="Contenuto"></textarea>
      <button class="btn btn-primary" type="submit">Salva</button>
    </form>
  </div>
</template>
```

Per validazione form più strutturata, vedi i pattern usati in `app/pages/todos/` (`_todos_schema.ts` con Valibot) e `app/pages/cv/`.

---

## 5. Verifica

```bash
npm run dev
# poi apri http://localhost:3000/articles
```

In Docker:

```bash
docker compose up -d
# API su http://localhost:3000/api/articles
```

---

## Riepilogo checklist

- [ ] Tabella + schemi Valibot in `server/db/article-models.ts` (registrare il file in `drizzle.config.ts` e `server/db/config.ts`)
- [ ] `npm run db:generate` + `npm run db:migrate`
- [ ] Endpoint in `server/api/<nome>/`
- [ ] Pagine in `app/pages/<nome>/`
- [ ] Test manuale del CRUD
