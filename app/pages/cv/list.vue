<script setup lang="ts">
import type { Sheet } from '../../../server/lib/sheet-models'
import { agree, toast } from '../../../tools/feedbacksUI'


definePageMeta({
  title: 'Sheets List',
  description: 'Lista dei fogli',
  icon: 'file-text'
})

const { data: sheets, refresh } = await useFetch<Sheet[]>('/api/sheets', {
  default: () => []
})

// FILTRAGGIO
const searchQuery = ref('')
const filteredSheets = computed(() => {
  if (!searchQuery.value) return sheets.value
  return sheets.value.filter(sheet =>
    sheet.title?.toLowerCase().includes(searchQuery.value.toLowerCase())
  )
})

// SELEZIONE MULTIPLA
const multiSelection = {
  selectedSheets: ref<Set<string>>(new Set()),

  toggle(sheetId: string) {
    if (this.selectedSheets.value.has(sheetId)) {
      this.selectedSheets.value.delete(sheetId)
    } else {
      this.selectedSheets.value.add(sheetId)
    }
  },

  isSelected(sheetId: string) {
    return this.selectedSheets.value.has(sheetId)
  },

  clear() {
    this.selectedSheets.value.clear()
  },

  async delete() {
    try {
      const ids = Array.from(this.selectedSheets.value)

      // Titoli dei fogli selezionati (dai dati già caricati)
      const titles = ids.map(id =>
        sheets.value?.find(s => s.id === id)?.title || `Foglio ID: ${id}`
      )

      const titlesList = titles.map(t => `'${t}'`).join(', ')
      const confirmed = await agree.danger(`Sei sicuro di voler eliminare ${titlesList}?`, 'Elimina')
      if (!confirmed) return;

      // Elimina ogni foglio (non esiste endpoint batch)
      await Promise.all(
        ids.map(id => $fetch(`/api/sheets/${id}`, { method: 'DELETE' }))
      )

      this.clear()
      await refresh()
      toast.success('Fogli eliminati')

    } catch (error) {
      console.error('Errore durante l\'eliminazione multipla:', error)
    }
  }
}

async function addSheet() {
  try {
    await $fetch<Sheet>('/api/sheets', {
      method: 'POST',
      body: {
        id: `sheet-${Date.now()}`,
        title: 'Nuovo foglio',
        sections: []
      }
    })

    await refresh()
    toast.success('Foglio creato')

  } catch (error) {
    console.error('Errore durante la creazione del foglio:', error)
  }
}

async function deleteSingleSheet(sheetId: string) {
  try {
    const sheet = sheets.value?.find(s => s.id === sheetId)
    const title = sheet?.title || `Foglio ${sheetId}`

    const confirmed = await agree.danger(`Sei sicuro di voler eliminare '${title}'?`, 'Elimina')
    if (!confirmed) return;

    await $fetch(`/api/sheets/${sheetId}`, {
      method: 'DELETE'
    })
    await refresh()
    toast.success('Foglio eliminato')

  } catch (error) {
    console.error('Errore durante l\'eliminazione:', error)
  }
}

onMounted(()=>{
  document.title = 'Sheets List';
})
</script>

<template>
  <Navbar />
  <section style="min-height: 100vh;">

    <!-- HEADER -->
    <header class="mb-3 text-bg-dark">
      <div class="py-2 container">
        <div class="d-flex justify-content-between align-items-center">
          <h1>Liste di cv</h1>
          <button class="btn btn-primary" @click="()=>addSheet()">
            <i class="bi bi-plus-lg"></i>
            <span class="ms-2 d-none d-md-inline">Aggiungi foglio</span>
          </button>
        </div>
      </div>
    </header>


    <!-- TOOLS -->
    <section id="tools" class="px-2 container">
      <div class="row g-3 justify-content-center">
        <!-- SEARCH -->
        <form @submit.prevent class="col-12 col-md-4">
          <label for="filter-search">Filtra per titolo</label>
    
          <div class="input-group">
            <input id="filter-search"
                  v-model.lazy.trim="searchQuery"
                  type="text"
                  class="form-control"
                  placeholder="Es: Documento prove">
            <button class="btn btn-primary bi bi-search" type="submit"></button>
          </div>
        </form>
    
        <!-- TOOLBAR -->
        <div v-if="multiSelection.selectedSheets.value.size" class="col-12 col-md-4">
          <strong class="d-none d-md-inline">Fogli selezionati</strong>
          <div class="d-flex justify-content-between align-items-center">
            <span>{{ multiSelection.selectedSheets.value.size }} selezionati</span>
            <div class="d-flex gap-2">
              <button class="btn btn-secondary btn-sm" @click="multiSelection.clear" title="Deseleziona tutti">
                <i class="bi bi-x-lg"></i>
              </button>
              <button class="btn btn-danger btn-sm" @click="multiSelection.delete">
                <i class="bi bi-trash"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>


    <!-- SHEET CARDS -->
    <section id="sheets" class="container">
      <div class="py-3 d-flex gap-2 flex-wrap justify-content-center">
        <!-- vuoto -->
        <div v-if="filteredSheets?.length === 0" class="col-12">
          <div class="alert alert-info">
            <i class="bi bi-info-circle"></i>  Nessun foglio trovato
          </div>
        </div>

        <!-- card -->
        <article v-for="sheet in filteredSheets" :key="sheet.id" 
                  class="flex-grow-1" style="min-width: 100px;">
          <div class="text-bg-dark shadow rounded overflow-hidden position-relative">
            <!-- CHECKBOX -->
            <div class="position-absolute top-0 start-0 p-2 z-index-1">
              <input type="checkbox"
                    :checked="multiSelection.isSelected(sheet.id)"
                    @change="multiSelection.toggle(sheet.id)"
                    class="form-check-input"
                    style="transform: scale(1.3);">
            </div>

            <!-- immagine -->
            <a :href="`/cv/${sheet.id}`" class="w-100 d-flex flex-column align-items-center justify-content-center" 
                 style="min-height: 140px;">
              <i class="bi bi-file-earmark-text display-4 mb-2 text-white"></i>
            </a>

            <!-- titolo e azioni -->
            <div class="w-100 position-absolute bottom-0 bg-gradient">
              <div class="d-grid align-items-center" style="grid-template-columns: 1fr auto;">

                <a :href="`/cv/${sheet.id}`" class="ps-3 text-white text-decoration-none text-truncate">
                  <h6 class="m-0">{{ sheet.title }}</h6>
                </a>

                <div class="dropdown">
                  <button class="btn btn-dark bg-transparent" type="button" data-bs-toggle="dropdown">
                    <i class="bi bi-three-dots-vertical"></i>
                  </button>
                  <ul class="p-0 dropdown-menu overflow-hidden">
                    <li>
                      <button class="dropdown-item text-bg-danger"
                              @click="deleteSingleSheet(sheet.id)">
                        <i class="bi bi-trash"></i> Cancella
                      </button>
                    </li>
                  </ul>
                </div>

              </div>
            </div>

          </div>
        </article>
      </div>


    </section>

    
  </section>
</template>

<style scoped>
.bg-gradient {
  background: linear-gradient(to top, #000000cc, transparent) !important;
}
</style>
