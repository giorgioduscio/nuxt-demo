<script setup lang="ts">
defineProps<{
    id: string
    title?: string
    size?: 'modal-sm' | 'modal-lg' | 'modal-xl'
}>()
</script>

<template>
    <div class="modal fade" :id="id" tabindex="-1" :aria-labelledby="`${id}-title`" aria-hidden="true">
        <div class="modal-dialog" :class="size">
            <div class="modal-content">
                <div v-if="title || $slots.header" class="modal-header">
                    <h5 class="modal-title" :id="`${id}-title`"><slot name="header">{{ title }}</slot></h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Chiudi"></button>
                </div>
                <div class="modal-body">
                    <slot />
                </div>
                <div v-if="$slots.footer" class="modal-footer">
                    <slot name="footer" />
                </div>
            </div>
        </div>
    </div>
</template>
