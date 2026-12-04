<script setup lang="ts">
defineOptions({
    name: 'ToolButton'
})
const props = defineProps<{
    sheet_create: (...coords: number[]) => void,
    sheet_delete?: (...coords: number[]) => void
}>()
</script>
<template>
    <div class="d-flex gap-2 justify-content-center align-items-center print-hide">
        <button :class="`btn btn-sm btn-outline-secondary rounded-circle`"
                @click="() => props.sheet_create()"
                title="Aggiungi">
            <i class="bi bi-plus-lg"></i>
        </button>
        
        <button v-if="props.sheet_delete" 
                class="ms-auto btn btn-sm btn-danger" 
                @click="()=> props.sheet_delete!()"
                title="Rimuovi">
            <i class="bi bi-trash"></i>
        </button>
    </div>
</template>