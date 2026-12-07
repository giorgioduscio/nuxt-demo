<script setup lang="ts">
defineOptions({
    name: 'ToolButton'
})
const props = defineProps<{
    upper_button?: (...coords: number[]) => void,
    sheet_create?: (...coords: number[]) => void,
    sheet_delete?: (...coords: number[]) => void,
    proportions?: Record<string, readonly string[]>,
    sheet_create_section?: (proportion: string) => void
}>()
</script>
<template>
    <!-- sezione a colonne -->
    <div v-if="props.proportions" class="d-flex justify-content-center py-2 d-print-none">
        <div class="dropdown">
            <button type="button" class="btn btn-primary rounded-circle shadow" data-bs-toggle="dropdown"
                    aria-label="Aggiungi sezione" title="Aggiungi sezione">
                <i class="bi bi-plus-lg"></i>
            </button>

            <ul class="dropdown-menu">
                <li v-for="(columns, proportion) in props.proportions" :key="proportion">
                    <button type="button" class="dropdown-item"
                            @click="() => props.sheet_create_section?.(proportion)">
                        {{ proportion }}
                    </button>
                </li>
            </ul>
        </div>
    </div>

    <!-- absolute container -->
    <div v-if="!props.proportions" data-absolute-container class="position-absolute top-0 end-0 z-1 d-print-none">
        <!-- pulsante aggiungi -->
        <button v-if="props.upper_button" class="my-1 w-100 d-block btn btn-outline-secondary" 
                @click="()=> props.upper_button!()">
            <i class="bi bi-plus-lg"></i>
        </button>

        <!-- dropdown -->
        <div v-else class="dropdown ">
            <button type="button" data-bs-toggle="dropdown"
                    class="btn btn-sm btn-secondary rounded-0 opacity-75">
                <i class="bi bi-three-dots-vertical"></i>
            </button>
            
            <ul class="dropdown-menu p-0 overflow-hidden">
                <li v-if="props.sheet_create">
                    <button class="btn btn-success"
                            @click="() => props.sheet_create!()"
                            title="Aggiungi">
                        <i class="bi bi-plus-lg"></i>
                        Aggiungi
                    </button>
                </li>
                <li v-if="props.sheet_delete">
                    <button class="btn btn-danger" 
                            @click="()=> props.sheet_delete!()"
                            title="Rimuovi">
                        <i class="bi bi-trash"></i>
                        Rimuovi
                    </button>
                </li>
            </ul>
        </div>
    </div>
</template>

<style>
/* il pulsante toggle è visibile solo quando il genitore [data-element] diretto
   è l'elemento più profondo sotto il cursore */
[data-element] > [data-absolute-container] > .dropdown > button {
    visibility: hidden;
}
[data-element]:hover:not(:has([data-element]:hover)) > [data-absolute-container] > .dropdown > button {
    visibility: visible;
}

.dropdown-menu .btn {
    width: 100%;
    border-radius: 0 !important;
}
</style>