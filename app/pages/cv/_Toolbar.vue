<script setup lang="ts">
import { useCvComponent } from './_cv_component'

const { SELECTION, EDITOR } = useCvComponent()
</script>

<template>
<!-- BOTTOMBAR -->
    <footer v-if="!!SELECTION.target_node && SELECTION.coordinates.length"
            class="position-fixed bottom-0 start-0 z-2 w-100"
            @click.stop>
        <div class="p-1 mx-auto border rounded-top" style="max-width: 20cm; background-color: #333;">
            <div class="d-flex">
                <template v-for="_group in EDITOR.tool_buttons" :key="_group.label">

                    <!-- PULSANTE -->
                    <template v-if="_group.type==='buttons'">
                        <button v-for="_button in _group.buttons" :key="_button.label" type="button"
                                class="btn border-0 rounded-0"
                                :class="_button.is_active ? 'btn-light' : (_button.className ?? 'btn-outline-light')"
                                :title="_button.label"
                                :disabled="_button.disabled"
                                @mousedown.prevent="_button.run?.()">
                            <i :class="['bi', _button.icon]"></i>
                        </button>
                    </template>

                    <!-- DROPDOWN -->
                    <div v-else class="dropdown">
                        <button class="btn btn-sm fs-5 border-0 rounded-0 dropdown-toggle no-icon"
                                :class="_group.is_selected ?'selected' :''"
                                data-bs-toggle="dropdown"
                                type="button"
                                :title="_group.label"
                                @click="EDITOR.dropdown_close($event)">
                            <!-- usa l'icona selezionata, altrimenti quella di default;
                                 la className del bottone attivo (es. text-bg-*) va sull'icona -->
                            <i  :class="['bi', _group.selected_icon]" />
                        </button>
                        <ul class="dropdown-menu p-1">
                            <li v-for="_button in _group.buttons" :key="_button.label" @click="SELECTION.close_dropdown($event)">
                                <button type="button" class="btn w-100 rounded-0"
                                        :class="[{ active: _button.is_active }, _button.className]"
                                        :disabled="_button.disabled"
                                        @mousedown.prevent="_button.run?.()">
                                    <i :class="['me-1 bi', _button.icon]"></i>
                                    {{ _button.label }}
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
.selected,
.dropdown-item.active {
    background: none !important;
    transform: scale(1.05);
    text-shadow: 0.3px 0 currentColor, -0.3px 0 currentColor;
    outline: 2px dashed currentColor;
}
</style>
