<script setup lang="ts">
import { bootstrapIcons, bootstrapIconCategories } from '~~/tools/bootstrapIcons'

type IconEntry = (typeof bootstrapIcons)[number]

const props = defineProps<{
    on_select: (icon: IconEntry) => void
}>()

// filtro locale: categoria attiva + match sul nome icona (es. 'star', 'telephone')
const search_input = ref('')
const active_category = ref('') // '' = tutte le categorie

// icone filtrate per categoria e testo di ricerca
const list = computed(() => {
    const query = search_input.value.trim().toLowerCase()
    return bootstrapIcons.filter(i =>
        (!active_category.value || i.category === active_category.value) &&
        (!query || i.name.includes(query))
    )
})

// raggruppa le icone filtrate per categoria (con una categoria attiva → un solo gruppo)
const list_grouped = computed(() => {
    const groups = new Map<string, IconEntry[]>()
    for (const icon of list.value) {
        const group = groups.get(icon.category) ?? []
        group.push(icon)
        groups.set(icon.category, group)
    }
    const label = (slug: string) =>
        bootstrapIconCategories.find(c => c.slug === slug)?.label ?? slug
    return [...groups.entries()].map(([slug, icons]) => ({ slug, label: label(slug), icons }))
})

// conteggio icone per categoria (badge della nav, come sul sito ufficiale)
const category_counts = computed(() => {
    const counts: Record<string, number> = {}
    for (const icon of bootstrapIcons) {
        if (icon.category) counts[icon.category] = (counts[icon.category] ?? 0) + 1
    }
    return counts
})

function select(icon: IconEntry) {
    props.on_select(icon)
}
</script>

<template>
<Modal id="icons-modal" title="Inserisci icona" size="modal-xl">
    <section class="row">
        <!-- HEADER -->
        <header class="col-12 border rounded">
            <div class="d-flex align-items-center">
                <label for="search_input" class="bi bi-search" />
                <input  v-model="search_input"
                        type="search"
                        class="form-control border-0"
                        id="search_input"
                        name="search_input"
                        placeholder="Cerca icona..."
                />
            </div>
        </header>
        
        <!-- CATEGORIE -->
        <nav class="col-auto d-none d-md-block custom-scroll" aria-label="Categorie icone">
            <!-- Tutte -->
            <button type="button" 
                    class="w-100 btn btn-link d-flex align-items-center justify-content-between gap-2"
                    :class="{ active: active_category === '' }"
                    @click.prevent="active_category = ''">
                <span>Tutte</span>
                <span class="badge rounded-pill bg-secondary">{{ bootstrapIcons.length }}</span>
            </button>
            <!-- Categorie -->
            <button v-for="c in bootstrapIconCategories" :key="c.slug"
                    type="button"
                    class="w-100 btn btn-link d-flex align-items-center justify-content-between gap-2"
                    :class="{ active: active_category === c.slug }"
                    @click.prevent="active_category = c.slug">
                <span>{{ c.label }}</span>
                <span class="badge rounded-pill bg-secondary">{{ category_counts[c.slug] ?? 0 }}</span>
            </button>
        </nav>


        <!-- MAIN -->
        <main v-if="!list_grouped.length" class="col alert alert-warning">
            <div class="d-grid gap-2 cols-auto-1fr">
                <i class="bi bi-exclamation-triangle"/>
                Nessuna icona trovata
            </div>
        </main>

        <main v-else class="col custom-scroll">
            <template v-for="_group in list_grouped" :key="_group.slug">
                <h6 class="my-3">{{ _group.label }} ({{ category_counts[_group.slug] ?? 0 }})</h6>
                
                <div class="flexible-grid gap-1">
                    <button v-for="_icon in _group.icons" :key="_icon.name"
                            type="button"
                            class="px-1 btn btn-dark btn-sm"
                            :title="_icon.name"
                            data-bs-dismiss="modal"
                            @click="select(_icon)">
                        <div :class="['bi fs-2', _icon.icon]" />
                        <div class="small font-italic">{{ _icon.name }}</div>
                    </button>
                </div>
            </template>
        </main>
    </section>
</Modal>
</template>

<style scoped>
.custom-scroll {
    overflow-y: auto;
    overflow-x: hidden;
    max-height: 60vh;
}
</style>