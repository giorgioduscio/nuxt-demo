<script setup lang="ts">
import { useCvComponent } from './_cv_component';

defineOptions({
    name: 'ToolButton'
})

const props = defineProps<{ target: number[] }>()
const { CV, INTERACTIONS } = useCvComponent()

// apre la modale proporzioni impostando target e funzione di inserimento
// (la modale è definita nella pagina e legge modal_target/modal_function dallo store)
function openInsertModal(where: 'above' | 'below') {
    INTERACTIONS.modal_target = [...props.target]
    INTERACTIONS.modal_function = (columns: string[]) =>
        CV.sheet_insert_sibling(props.target, columns, where)
}

const toolbarButtons = computed<{ icon: string, color: string, label: string, onClick: () => any, attributes?: Record<string, string> }[]>(() => {
    return [
        {
            icon: 'bi-arrow-90deg-up',
            color: 'btn-outline-secondary',
            label: 'Sali',
            onClick: () => {
                // seleziona il genitore (un livello sopra il target)
                INTERACTIONS.set_coordinates(props.target.slice(0, -1))
                // togli il focus DOM dall'eventuale input del vecchio elemento
                ;(document.activeElement as HTMLElement | null)?.blur()
            }
        },
        {
            icon: 'bi-trash',
            color: 'btn-outline-danger',
            label: 'Elimina',
            onClick: () => CV.sheet_delete(...props.target)
        },
        {
            icon: 'bi-arrow-bar-up',
            color: 'btn-outline-primary',
            label: 'Aggiungi riga sopra',
            onClick: () => openInsertModal('above'),
            attributes: {
                'data-bs-toggle': 'modal',
                'data-bs-target': '#add-section-modal'
            }
        },
        {
            icon: 'bi-arrow-bar-down',
            color: 'btn-outline-primary',
            label: 'Aggiungi riga sotto',
            onClick: () => openInsertModal('below'),
            attributes: {
                'data-bs-toggle': 'modal',
                'data-bs-target': '#add-section-modal'
            }
        },
    ]
})
</script>
<template>
    <!-- TOOLBAR -->
     <div v-if="props.target.length"  
            data-toolbar 
            @click.stop
            class="position-absolute start-0 d-print-none" 
            style="top: -37px; max-width: max-content;">
        <div class=" d-flex gap-1 bg-light border shadow rounded">
            <template v-for="_button in toolbarButtons" :key="_button.label">
                <button type="button" 
                        :class="['btn border-0', _button.color]"
                        :title="_button.label"
                        v-bind="_button.attributes ?? {}"
                        @click.stop="_button.onClick()">
                    <i :class="['bi', _button.icon]"></i>
                </button>
            </template>
        </div>
     </div>
</template>
