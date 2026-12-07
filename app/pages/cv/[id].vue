<!-- FUNZIONAMENTO PAGINA
questo è quello che deve vedere l'utente
1. all'inizio del documento (anche quando il documento è vuoto) e alla fine, deve mostrare un pulsante rotondo con '+'
2. premendo il pulsante mostra altri pulsanti (dropdown) delle proporzioni delle colonne (Singola, Doppia, Tripla, Aside sinistra, Aside destra, Quarti)
3. premendo uno di questi pulsanti, viene inserita una nuova sezione con le colonne della proporzione selezionata, e un primissimo input per ogni colonna

-->
<script setup lang="ts">
import ToolButton from './_ToolButton.vue'
import { useCvSheet, COLUMN_PROPORTIONS } from './_cv_component'

// Recupera l'ID dalla route
const route = useRoute()
const id = route.params.id as string

const {
    sheet,
    addSectionTop,
    addSectionBottom,
    sheet_delete,
    sheet_update,
    paragraph_enter,
} = useCvSheet(id)

watchEffect(()=>{
    if (sheet.value) document.title = `CV - ${sheet.value.title || ''}`
})

// aggiorna la pseudo-label mentre si scrive (contenteditable non ha un vero input)
function toggleEmpty(e: Event) {
    const el = e.currentTarget as HTMLElement
    el.classList.toggle('is-empty', !el.textContent)
}

</script>

<template>
<section class="pb-5 container" style="max-width: 20cm; min-height: 20cm;">

    <!-- nessun contenuto -->
    <div v-if="!sheet" class="alert alert-danger">Nessun contenuto disponibile</div>
    
    <div v-else class="p-3 text-bg-light shadow">  
        <!-- aggiunta sezione in cima -->
        <ToolButton
            :proportions="COLUMN_PROPORTIONS"
            :sheet_create_section="addSectionTop"
        />

        <!-- sezioni -->
        <template v-for="(_layout, _layout_i) in sheet.sections"  :key="_layout.id">
            <div :class="_layout.className" data-element="layout">
                <div data-toolbar class="d-print-none">
                    <button type="button" class="btn btn-sm btn-danger" title="Elimina" aria-label="Elimina" @click="sheet_delete(_layout_i)">
                        <i class="bi bi-trash"></i>
                    </button>
                </div>
                <h2 class="d-none">{{ _layout.text || '' }}</h2>

                <!-- colonne -->
                <template v-for="(_part, _part_i) in _layout.sections" 
                    :key="_part.id">
                    <div :class="_part.className" data-element="part">
                        <div data-toolbar class="d-print-none">
                            <button type="button" class="btn btn-sm btn-danger" title="Elimina" aria-label="Elimina" @click="sheet_delete(_layout_i, _part_i)">
                                <i class="bi bi-trash"></i>
                            </button>
                        </div>
                        <h3 class="d-none">{{ _part.text || '' }}</h3>

                        <!-- contenuti colonna -->
                        <template v-for="(_section, _section_i) in _part.sections" 
                            :key="_section.id">
                            <div :class="_section.className" data-element="section">
                                <div data-toolbar class="d-print-none">
                                    <button type="button" class="btn btn-sm btn-danger" title="Elimina" aria-label="Elimina" @click="sheet_delete(_layout_i, _part_i, _section_i)">
                                        <i class="bi bi-trash"></i>
                                    </button>
                                </div>
                                <h4 class="d-none">{{ _section.text || '' }}</h4>

                                <!-- paragrafi -->
                                <template v-for="(_paragraph, _paragraph_i) in _section.sections"  :key="_paragraph.id" >
                                    <div :class="_paragraph.className" data-element="paragraph">
                                        <div data-toolbar class="d-print-none">
                                            <button type="button" class="btn btn-sm btn-danger" title="Elimina" aria-label="Elimina" @click="sheet_delete(_layout_i, _part_i, _section_i, _paragraph_i)">
                                                <i class="bi bi-trash"></i>
                                            </button>
                                        </div>
                                        <div class="form-control"
                                             :class="{ 'is-empty': !_paragraph.text?.length }"
                                             data-placeholder="Inserisci il testo..."
                                             :data-pid="_paragraph.id"
                                             contenteditable="true"
                                             @blur="(e)=> sheet_update([_layout_i, _part_i, _section_i, _paragraph_i], 'text', e)"
                                             @input="toggleEmpty"
                                             @keydown.enter.exact.prevent="paragraph_enter(_layout_i, _part_i, _section_i, _paragraph_i)">
                                            {{ _paragraph.text || '' }}
                                        </div>
                                    </div>
                                </template> <!-- paragrafi -->
                            </div> 
                        </template> <!-- contenuti colonna -->
                    </div>
                </template> <!-- colonne -->
            </div>
        </template> <!-- sezioni -->

        <!-- aggiunta sezione in coda -->
        <ToolButton
            v-if="sheet.sections?.length"
            :proportions="COLUMN_PROPORTIONS"
            :sheet_create_section="addSectionBottom"
        />
    </div>

</section>
</template>
<style scoped src="./_cv_style.css"></style>
