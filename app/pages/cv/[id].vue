<script setup lang="ts">
import type { Sheet } from '~~/server/lib/sheet-models.ts'
import ToolButton from './_ToolButton.vue'
import { toast } from '~~/tools/feedbacksUI.ts'

// Recupera l'ID dalla route
const route = useRoute()
const id = route.params.id as string
const GDPR_TEXT = 'Autorizzo il trattamento dei miei dati personali presenti nel CV ai sensi del Decreto Legislativo 30 giugno 2003, n. 196 "Codice in materia di protezione dei dati personali" e dell\'art. 13 del GDPR (Regolamento UE 2016/679).'

// READ
const {data: sheet} = useFetch<Sheet>(`/api/sheets/${id}`, { deep: true })
// helper: trova un elemento specifico nella gerarchia sheet.
// scorre TUTTE le coords: coords = percorso completo dell'elemento
// (coords vuote → ritorna la root sheet)
function findElement(...coords: number[]) {
    if(!sheet.value) return console.error('Sheet not found')

    let el: any = sheet.value
    for (const i of coords) {
        el = el?.sections?.[i]
        if (!el) return console.error('Percorso non valido:', coords)
    }
    return el
}
// CREATE
// coords = indici per scendere la gerarchia (layout > part > section > paragraph).
// l'ultimo numero è la posizione di inserimento: -1 → in cima (unshift), altrimenti splice(index, 0, node)
function sheet_create(...coords: number[]) {
    if(!coords.length) return console.error('Nessuna coordinata passata')

    // genitore = path senza l'ultimo indice (quello di inserimento)
    const target = findElement(...coords.slice(0, -1))
    if (!target) return

    const node = {
        id: crypto.randomUUID(),
        className: '',
        role: '',
        icon: '',
        type: '',
        ...(coords.length > 1 ? { text: '' } : {}),
        sections: [],
    }

    const index = coords[coords.length - 1]!
    if (index === undefined) return console.error('Indice non valido')
    if (index < 0) target.sections.unshift(node)
    else target.sections.splice(index, 0, node)
}
// DELETE
// stessa logica delle coords di sheet_create: gli indici arrivano fino al genitore,
// l'ultimo indica l'elemento da rimuovere
function sheet_delete(...coords: number[]) {
    if(!coords.length) return console.error('Nessuna coordinata passata')

    // genitore = path senza l'ultimo indice (quello dell'elemento da eliminare)
    const target = findElement(...coords.slice(0, -1))
    if (!target) return

    const index = coords[coords.length - 1]!
    target.sections.splice(index, 1)
}

// UPDATE
function sheet_update(coords: number[], key: 'className' | 'role' | 'icon' | 'type' | 'text', e: Event) {
    if(!coords.length) return console.error('Nessuna coordinata passata')

    console.log('update');
    
    const input = e.currentTarget as HTMLTextAreaElement
    const newValue = input.value || ''

    // genitore = path senza l'ultimo indice (quello dell'elemento da aggiornare)
    const target = findElement(...coords.slice(0, -1))
    if (!target) return console.error("Livello gerarchico non trovato");

    const index = coords[coords.length - 1]!
    const element = target.sections[index]
    if (!element) return console.error('Elemento non trovato:', coords)
    element[key] = newValue
    toast.success('Elemento aggiornato')
}

watchEffect(()=>{
    if (sheet.value) {
        document.title = `CV - ${sheet.value.title || ''}`
        console.log(sheet.value)
    }
})
</script>

<template>
<section class="pb-5 container" style="max-width: 20cm; min-height: 20cm;">

    <!-- nessun contenuto -->
    <div v-if="!sheet" class="alert alert-danger">Nessun contenuto disponibile</div>
    
    <div v-else class="p-3 text-bg-light shadow">  
        <!-- aggiunta layout -->
        <button class="my-1 mx-auto w-75 d-block btn btn-outline-secondary" 
                @click="()=> sheet_create(-1)">
            <i class="bi bi-plus-lg"></i>
        </button>

        <!-- layout -->
        <template v-for="(_layout, _layout_i) in sheet.sections"  :key="_layout.id">
            <div :class="_layout.className+' element'">
                <h2 class="d-none">{{ _layout.text || '' }}</h2>

                <!-- aggiunta parte -->
                <ToolButton 
                    :sheet_create="()=> sheet_create(_layout_i, -1)" 
                    :sheet_delete="()=> sheet_delete(_layout_i)"
                />
                
                <!-- 1) PARTI -->
                <template v-for="(_part, _part_i) in _layout.sections" 
                    :key="_part.id">
                    <div :class="_part.className+' element'">
                        <h3 class="d-none">{{ _part.text || '' }}</h3>

                        <!-- aggiunta sezione -->
                        <ToolButton 
                            :sheet_create="()=> sheet_create(_layout_i, _part_i, -1)" 
                            :sheet_delete="()=> sheet_delete(_layout_i, _part_i)"
                        />

                        <!-- 2) SEZIONI -->
                        <template v-for="(_section, _section_i) in _part.sections" 
                            :key="_section.id">
                            <div :class="_section.className+' element'">
                                <h4 class="d-none">{{ _section.text || '' }}</h4>

                                <!-- aggiunta sezione -->
                                <ToolButton 
                                    :sheet_create="()=> sheet_create(_layout_i, _part_i, _section_i, -1)" 
                                    :sheet_delete="()=> sheet_delete(_layout_i, _part_i, _section_i)"
                                />

                                <!-- 3) PARAGRAFI -->
                                <template v-for="(_paragraph, _paragraph_i) in _section.sections"  :key="_paragraph.id" >
                                    <div :class="_paragraph.className+' element'">
                                        <textarea class="form-control" 
                                             @change="(e)=> sheet_update([_layout_i, _part_i, _section_i, _paragraph_i], 'text', e)"
                                             placeholder="Inserisci il testo..."
                                             :value="_paragraph.text || ''">
                                        </textarea>
                                    </div>

                                    <!-- aggiunta paragrafo -->
                                    <ToolButton 
                                        :sheet_create="()=> sheet_create(_layout_i, _part_i, _section_i, _paragraph_i + 1)" 
                                        :sheet_delete="()=> sheet_delete(_layout_i, _part_i, _section_i, _paragraph_i)"
                                    />
                                </template> <!-- paragrafi -->
                            </div> 

                            <!-- aggiunta sezione -->
                            <ToolButton :sheet_create="()=> sheet_create(_layout_i, _part_i, _section_i + 1)" />
                        </template> <!-- sezioni -->
                    </div>

                    <!-- aggiunta parte -->
                    <ToolButton :sheet_create="()=> sheet_create(_layout_i, _part_i + 1)" />
                </template> <!-- parti -->
            </div>
        
            <!-- aggiunta layout -->
            <ToolButton :sheet_create="()=> sheet_create(_layout_i + 1)" />
        </template> <!-- layout -->
    </div>

    <pre>{{ JSON.stringify(sheet?.sections, null, 2)
        .replaceAll('"', '')
        .replaceAll(",", "")
        .replaceAll("[", "")
        .replaceAll("]", "")
        .replaceAll("{", "")
        .replaceAll("}", "")
    }}</pre>

</section>
</template>
<style scoped>
.element {
    position: relative;
    min-height: 30px;
    background-color: #88888833;
}
.element:hover{
    outline: 2px dashed #000;
}
</style>