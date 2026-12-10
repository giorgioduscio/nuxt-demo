<script setup lang="ts">
import { useCvSheet, useInteractions } from './_cv_component';

defineOptions({
    name: 'ToolButton'
})

const props = defineProps<{ target: number[] }>()
const app = useCvSheet()
const INTERACTIONS = useInteractions()

// apre la modale proporzioni impostando target e funzione di inserimento
// (la modale è definita nella pagina e legge modal_target/modal_function dallo store)
function openInsertModal(where: 'above' | 'below') {
    INTERACTIONS.modal_target = [...props.target]
    INTERACTIONS.modal_function = (columns: string[]) =>
        app.sheet_insert_sibling(props.target, columns, where)
}

const toolbarButtons = computed<{ icon: string, color: string, label: string, onClick: () => any, attributes?: Record<string, string> }[]>(() => {
    return [
        {
            icon: 'bi-trash',
            color: 'btn-outline-danger',
            label: 'Elimina',
            onClick: () => app.sheet_delete(...props.target)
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
            class="position-absolute start-0 z-3 d-print-none" 
            style="top: -40px; max-width: max-content;">
        <div class=" d-flex gap-1 bg-light border shadow rounded">
            <template v-for="_button in toolbarButtons" :key="_button.label">
                <button type="button" 
                        :class="['btn border-0', _button.color]"
                        :title="_button.label"
                        v-bind="_button.attributes ?? {}"
                        @click="_button.onClick()">
                    <i :class="['bi', _button.icon]"></i>
                </button>
            </template>
        </div>
     </div>
</template>
