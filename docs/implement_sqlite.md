# Implementazione SQLite per Nuxt + Drizzle ORM

**Perché SQLite?**
- Non richiede Docker
- Database locale (file)
- Perfetto per sviluppo
- Nessuna configurazione complessa
- Funziona subito

---

## Passo 1: Installa dipendenze SQLite

```bash
npm install better-sqlite3
```

**NOTA:** Se ricevi errori di build, esegui:
```bash
npm install --build-from-source better-sqlite3
```

`drizzle-orm` e `drizzle-kit` sono già installati.

---

## Passo 2: Crea lo schema SQLite

SQLite usa `sqlite-core` invece di `pg-core`. Crea un file separato, ad esempio `server/db/schema.sqlite.ts`:

```ts
// server/db/schema.sqlite.ts
import { sqliteTable, integer, text } from 'drizzle-orm/sqlite-core'

export const todos = sqliteTable('Todo', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  text: text('text').notNull(),
  completed: integer('completed', { mode: 'boolean' }).notNull().default(false),
})
```

> **Nota:** In SQLite non esistono tipi `serial`, `timestamp` o `boolean` nativi come in PostgreSQL: usa `integer` con `mode: 'boolean'` per i booleani e `integer`/`text` per le date (di solito timestamp come numero o ISO string).

---

## Passo 3: Modifica `drizzle.config.ts`

Cambia dialetto e credenziali:

```ts
// drizzle.config.ts
import 'dotenv/config'
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: './server/db/schema.sqlite.ts', // <-- file SQLite
  out: './drizzle',
  dialect: 'sqlite',                        // <-- era 'postgresql'
  dbCredentials: {
    url: 'file:./dev.db',                   // <-- file locale
  },
})
```

---

## Passo 4: Modifica il client `server/db/config.ts`

Usa l'adapter `better-sqlite3` e punta allo schema SQLite:

```ts
// server/db/config.ts
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'

import * as schema from './schema.sqlite'

const sqlite = new Database('dev.db')

export const db = drizzle(sqlite, { schema })
```

---

## Passo 5: Rimuovi DATABASE_URL

SQLite non usa variabili d'ambiente per la connessione. Puoi:
- Rimuovere `DATABASE_URL` da `docker-compose.yaml` (se non serve più Postgres)
- Opzionalmente fermare il servizio DB: `docker compose stop nuxt-vue-db`

---

## Passo 6: Genera ed esegui la migrazione iniziale

```bash
# Genera il file SQL in drizzle/
npm run db:generate -- --name init

# Applica la migrazione (crea dev.db)
npm run db:migrate
```

Questo creerà:
- File `dev.db` nella root del progetto
- Migrazione in `drizzle/`

In alternativa, per sviluppo rapido:

```bash
npm run db:push
```

---

## Passo 7: Aggiorna .gitignore

Il `.gitignore` del progetto ignora già i file `*.db` e `*.db-journal`. Verifica che ci siano queste righe:

```gitignore
# Database locali (SQLite)
*.db
*.db-journal
```

Se vuoi tenere traccia del DB di test, puoi fare eccezione:

```gitignore
*.db
*.db-journal
!dev.db
```

---

## Passo 8: Verifica funzionamento

Avvia l'applicazione:

```bash
npm run dev
```

Le query Drizzle funzionano allo stesso modo: cambia solo l'adapter (`better-sqlite3` invece di `node-postgres`) e lo schema (`sqlite-core` invece di `pg-core`).

---

## Tornare a PostgreSQL (produzione)

Quando sei pronto per la produzione:

1. Ripristina `drizzle.config.ts` con `dialect: 'postgresql'` e `schema` che punta ai file `server/db/*-models.ts`
2. Ripristina `server/db/config.ts` con `drizzle-orm/node-postgres` e `DATABASE_URL`
3. Genera le migrazioni PostgreSQL: `npm run db:generate && npm run db:migrate`
4. I dati SQLite **non** si trasferiscono automaticamente: esporta/importa manualmente o riparti da zero

---

## Riepilogo comandi

```bash
# 1. Installa dipendenze
npm install better-sqlite3

# 2. Crea server/db/schema.sqlite.ts (sqlite-core)

# 3. Modifica drizzle.config.ts (dialect: 'sqlite', url: 'file:./dev.db')

# 4. Modifica server/db/config.ts (better-sqlite3)

# 5. Genera ed esegui migrazione
npm run db:generate -- --name init
npm run db:migrate

# 6. Avvia app
npm run dev
```

---

## Vantaggi di questa configurazione

✅ **Nessun Docker richiesto** per il database  
✅ **Database locale** - facile backup e debug  
✅ **Nessuna configurazione complessa**  
✅ **Funziona subito** dopo l'installazione  
✅ **Perfetto per sviluppo** e testing  
✅ **Migrazione semplice** a PostgreSQL per produzione
