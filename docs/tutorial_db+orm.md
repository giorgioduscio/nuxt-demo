Ecco i **passaggi minimi** per aggiungere **PostgreSQL + Drizzle ORM + Valibot** a un progetto Nuxt esistente usando **Docker**:

---

### **1. Installa le dipendenze**

```bash
npm install drizzle-orm drizzle-valibot pg valibot
npm install -D drizzle-kit @types/pg dotenv
```

- `drizzle-orm` + `pg`: query SQL type-safe
- `drizzle-valibot`: generazione schemi Valibot dalle tabelle
- `drizzle-kit`: migrazioni e snapshot
- `valibot`: validazione dati

---

### **2. Configura `drizzle.config.ts`**

Crea il file nella root del progetto:

```ts
// drizzle.config.ts
import 'dotenv/config'
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: ['./server/db/todo-models.ts'],
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
})
```

---

### **3. Configura `.env`**

Aggiungi la stringa di connessione (in Docker viene sovrascritta dall'`environment` di compose):

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/nuxt_db"
```

> *Nota*: `postgres:postgres` è user:password di default. `nuxt_db` è il nome del database.

---

### **4. Crea `server/db/todo-models.ts`**

Definisci le tabelle in TypeScript (un file per modello):

```ts
// server/db/todo-models.ts
import { pgTable, serial, text, boolean, timestamp } from 'drizzle-orm/pg-core'

export const todos = pgTable('Todo', {
  id: serial('id').primaryKey(),
  text: text('text').notNull(),
  completed: boolean('completed').notNull().default(false),
  createdAt: timestamp('createdAt', { precision: 3 }).notNull().defaultNow(),
})
```

---

### **5. Crea `server/db/config.ts`**

Client di connessione:

```ts
// server/db/config.ts
import { Pool } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'

import { todos } from './todo-models'

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

export const db = drizzle(pool, { schema: { todos } })
```

---

### **6. (Opzionale) Aggiungi schemi Valibot in `todo-models.ts`**

Gli schemi si generano dalla tabella e vivono nello stesso file del modello:

```ts
// server/db/todo-models.ts
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-valibot'

export const TodoInsertSchema = createInsertSchema(todos)
export const TodoSelectSchema = createSelectSchema(todos)
export const TodoUpdateSchema = createUpdateSchema(todos)
```

---

### **7. Configura `docker-compose.yaml`**

Assicurati che il servizio DB esista e che l'app abbia `DATABASE_URL`:

```yaml
services:
  nuxt-vue-db:
    image: postgres:15
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: nuxt_db
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  nuxt-vue-app:
    # ...
    environment:
      - DATABASE_URL=postgresql://postgres:postgres@nuxt-vue-db:5432/nuxt_db
    depends_on:
      nuxt-vue-db:
        condition: service_healthy
```

---

### **8. Avvia PostgreSQL con Docker**

```bash
docker compose up -d
```

---

### **9. Genera ed esegui le migrazioni**

```bash
# Genera i file SQL in drizzle/ dallo schema TypeScript
npm run db:generate

# Applica le migrazioni al database
npm run db:migrate
```

Aggiungi gli script a `package.json` se non presenti:

```json
{
  "scripts": {
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:studio": "drizzle-kit studio"
  }
}
```

> *Nota*: Drizzle **non ha un client da generare** — i tipi TypeScript derivano direttamente dallo schema. `db:generate` produce solo SQL.

---

### **10. Verifica la connessione**

Crea un endpoint API di test in `server/api/test.get.ts`:

```ts
// server/api/test.get.ts
import { db } from '~~/server/db/config'
import { todos } from '~~/server/db/todo-models'

export default defineEventHandler(async () => {
  const result = await db.select().from(todos)
  return { todos: result, message: "DB connesso!" }
})
```

- Avvia Nuxt: `npm run dev`
- Visita `http://localhost:3000/api/test`. Dovresti vedere:
  ```json
  { "todos": [], "message": "DB connesso!" }
  ```

---

### **11. Comandi utili per Docker**

| Comando | Descrizione |
|---------|-------------|
| `docker compose down` | Ferma i container (i dati restano nel volume). |
| `docker compose down -v` | **Cancella anche i volumi** (perdita dati!). |
| `docker compose exec nuxt-vue-db psql -U postgres -d nuxt_db` | Accedi al DB via CLI. |
| `docker compose exec nuxt-vue-app npm run db:migrate` | Applica le migrazioni dentro il container. |
| `docker compose exec nuxt-vue-app npm run db:studio` | Apre Drizzle Studio. |

---

### **12. Note importanti**

1. **Variabili d'ambiente in produzione**: usa il nome del servizio Docker (`nuxt-vue-db`), non `localhost`:
   ```env
   DATABASE_URL="postgresql://postgres:postgres@nuxt-vue-db:5432/nuxt_db"
   ```

2. **Se esegui i comandi in locale** (fuori Docker), `DATABASE_URL` deve puntare a `localhost:5432`.

3. **Drizzle in sviluppo vs produzione**:
   - In **sviluppo**: `npm run db:push` per sincronizzare velocemente, oppure `db:generate` + `db:migrate`.
   - In **produzione**: solo `npm run db:migrate` (le migrazioni SQL sono versionate in `drizzle/`).

4. **Il database esistente**: se il DB ha già tabelle create da altri tool, allinea prima lo stato o resetta lo schema.

---

### **Riepilogo comandi**

```bash
# 1. Installa le dipendenze
npm install drizzle-orm drizzle-valibot pg valibot
npm install -D drizzle-kit @types/pg dotenv

# 2. Configura drizzle.config.ts, .env e server/db/*

# 3. Avvia PostgreSQL
docker compose up -d

# 4. Genera ed applica le migrazioni
npm run db:generate
npm run db:migrate

# 5. Avvia Nuxt
npm run dev
```
