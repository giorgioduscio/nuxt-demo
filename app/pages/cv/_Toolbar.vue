<script setup lang="ts">
import { useCvComponent } from './_cv_component'

const { SELECTION, EDITOR } = useCvComponent()
const { $bootstrap } = useNuxtApp()

// apre la modale via bootstrap JS: data-bs-toggle da solo non funziona perché
// @click.stop sul footer blocca la delegazione sul document
const modal_open = (target?: string) => {
    const el = target && document.querySelector(target)
    if (el) $bootstrap.Modal.getOrCreateInstance(el).show()
}
</script>

<template>
<footer v-if="!!SELECTION.target_node && SELECTION.coordinates.length"
        class="position-fixed bottom-0 start-0 z-2 w-100 hide-print"
        @click.stop>
    <div class="p-1 mx-auto border rounded-top" style="max-width: 20cm; background-color: #333;">
        <div class="d-flex flex-wrap gap-1">
            <template v-for="_group in EDITOR.tool_buttons" :key="_group.label">

                <!-- PULSANTE -->
                <template v-if="_group.type==='buttons'">
                    <button v-for="_button in _group.buttons" :key="_button.label" type="button"
                            class="w-40px btn flex-grow-1 border-0"
                            :class="_button.is_active ? 'btn-light' : (_button.className ?? 'btn-outline-light')"
                            :title="_button.label"
                            v-bind="_button.modal_attributes || {}"
                            @click="modal_open(_button.modal_attributes?.['data-bs-target'])"
                            @mousedown.prevent="_button.run?.()">
                        <ComplexIcon :icons="_button.icons" />
                    </button>
                </template>

                <!-- DROPDOWN -->
                <div v-else class="dropdown flex-grow-1 w-40px">
                    <button class="w-100 h-100 btn btn-sm fs-5 border-0 dropdown-toggle no-icon position-relative"
                            :class="[_group.is_selected ? 'selected' : '', _group.selected_class]"
                            data-bs-toggle="dropdown"
                            type="button"
                            :title="_group.label"
                            @click="EDITOR.dropdown_close($event)">
                        <ComplexIcon :icons="_group.selected_icons || []" />
                    </button>
                    <ul class="dropdown-menu p-1"
                            @click="(_group.type==='select')? SELECTION.close_dropdown($event) : null">
                        <li v-for="_button in _group.buttons" :key="_button.label" >
                            <button type="button" class="btn w-100 rounded-0 text-start d-flex gap-2 align-items-center"
                                    :class="[{ 'selected': _button.is_active }, _button.className || 'btn-dark']"
                                    v-bind="_button.modal_attributes || {}"
                                    @click="modal_open(_button.modal_attributes?.['data-bs-target'])"
                                    @mousedown.prevent="_button.run?.()">
                                <i v-for="_icon in _button.icons" :key="_icon" :class="['bi', _icon]"></i>
                                <span>{{ _button.label }}</span>
                            </button>
                        </li>
                    </ul>
                </div>
                
            </template>
        </div> <!-- flex -->
    </div>
</footer>
</template>
<style scoped>
/* toolbar */
/* testo in grassetto */
.selected {
    transform: scale(1.02);
    text-shadow: 0.3px 0 currentColor, -0.3px 0 currentColor;
    outline: 2px dashed currentColor;
}
</style>
