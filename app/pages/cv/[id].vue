
<style scoped src="./_cv_component.css"></style>
<script setup lang="ts">
    import { toast, ui_addCopyFeedback } from '~~/tools/feedbacksUI.ts'
    import { useCvComponent } from './_cv_component'

    const { CV, INTERACTIONS, SHARE, HISTORY } = useCvComponent()

    // titolo del documento
    watchEffect(() => {
        if (CV.sheet) document.title = `CV - ${CV.sheet.title || ''}`;
    })
    onMounted(()=>{
        toast.warning("Pagina in sviluppo")
        document.addEventListener("click", (e) => {
            ui_addCopyFeedback(e as any)
        })
    })
</script>

<template>
<!-- modale aggiunta sezioni -->
<Modal id="add-section-modal" title="Aggiungi sezione">
    <div class="d-flex flex-wrap gap-2 justify-content-center">
        <button v-for="(columns, label) in INTERACTIONS.column_proportions" :key="label"
                type="button"
                class="btn btn-secondary"
                style="min-width: 80px;"
                data-bs-dismiss="modal"
                @click="INTERACTIONS.on_proportion(label)">
            <div class="small fw-bold">{{ label }}</div>
            <div class="mt-1 d-flex gap-1 justify-content-center">
                <div v-for="(column, i) in columns"
                      :key="i"
                      :class="[column.replace('-sm', ''), 'py-3 bg-light rounded']"></div>
            </div>
        </button>
    </div>
</Modal>


<!-- nessun contenuto -->
<div v-if="!CV.sheet" class="my-2 mx-auto alert alert-danger"
    style="max-width: max-content;">
    <i class="bi bi-exclamation-triangle"></i>
    Nessun contenuto disponibile
</div>


<section v-if="CV.sheet" @click="INTERACTIONS.set_coordinates()">
    <!-- header -->
    <header class="sticky-top py-2 text-bg-dark">
        <div class="px-0 container d-flex align-items-center">
            <NuxtLink to="/cv/list" class="px-2 btn btn-dark" title="Indietro">
                <i class="bi bi-chevron-left"></i>
            </NuxtLink>
            

            <h2 class="d-none">{{ CV.sheet?.title || ""}}</h2>
            <div class="flex-grow-1">
                <label for="sheet-title" class="d-none">Titolo</label>
                <input  id="sheet-title"
                        class="px-1 form-control text-bg-dark border-0 rounded-0 border-bottom" 
                        v-model.trim="CV.sheet.title"
                        @focus="HISTORY.push_state()"
                        style="max-width: 200px;"/>
            </div>

            <!-- pulsanti HISTORY -->
            <div class="ms-2 d-flex gap-1">
                <button type="button" class="px-2 btn btn-dark" 
                        :disabled="!HISTORY.can_undo"
                        @click="HISTORY.undo_execute()"
                        title="Undo">
                    <i class="bi bi-arrow-90deg-down 45deg"></i>
                </button>
                <button type="button" class="px-2 btn btn-dark" 
                        :disabled="!HISTORY.can_redo"
                        @click="HISTORY.redo_execute()"
                        title="Redo">
                    <i class="bi bi-arrow-90deg-right 45deg"></i>
                </button>
            </div>

            <!-- pulsanti SHARED -->
            <div class="ms-auto dropdown">
                <button type="button" class="px-1 btn btn-dark dropdown-toggle no-icon" 
                        data-bs-toggle="dropdown" aria-expanded="false"
                        title="Opzioni">
                    <i class="bi bi-three-dots-vertical"></i>
                </button>
                <ul class="dropdown-menu">
                    <li v-for="_button in SHARE.buttons" :key="_button.label">
                        <button type="button" 
                                :class="['dropdown-item', _button.className]"
                                @click="_button.action()" 
                                v-bind="_button.attributes">
                            <i :class="['me-1', _button.icon]"/> 
                            <span>{{_button.label}}</span>
                        </button>
                    </li>
                </ul>
            </div>
            
        </div>
    </header>
    

    
    <!-- contenuto -->
    <main class="p-0 mx-auto text-bg-light shadow" 
            style="max-width: 20cm; min-height: 20cm;">  
        <!-- 1 LAYOUT -->
        <template v-for="(_layout, _layout_i) in CV.sheet.sections"  :key="CV.node_id(_layout)">
            <div @click.stop="INTERACTIONS.set_coordinates([_layout_i])" 
                    :class="['position-relative mx-auto my-1 text-reset', _layout.className, { 'is-selected': INTERACTIONS.is_target(_layout_i) }]" 
                    data-element="layout">

                <!-- 2 PARTI -->
                <template v-for="(_part, _part_i) in _layout.sections" :key="CV.node_id(_part)">
                    <div @click.stop="INTERACTIONS.set_coordinates([_layout_i, _part_i])"  

                        :class="['position-relative mx-auto my-1 text-reset', _part.className, { 'is-selected': INTERACTIONS.is_target(_layout_i, _part_i) }]" 
                        data-element="part">

                        <!-- 3 PARAGRAFI -->
                        <template v-for="(_paragraph, _paragraph_i) in _part.sections"  :key="CV.node_id(_paragraph)" >
                            <div @click.stop="INTERACTIONS.set_coordinates([_layout_i, _part_i, _paragraph_i])"
                                :data-pid="CV.node_id(_paragraph)"
                                :class="['position-relative text-reset', { 'is-selected': INTERACTIONS.is_target(_layout_i, _part_i, _paragraph_i) }]"
                                data-element="paragraph">
                                <TiptapEditor  :model-value="_paragraph.text"
                                                :show_toolbar="true"
                                                @update:model-value="(json) => CV.sheet_update([_layout_i, _part_i, _paragraph_i], 'text', json)"
                                                @focus="(e) => { INTERACTIONS.set_active_editor(e); HISTORY.edit_focus() }" />
                            </div>
                        </template> <!-- 3 PARAGRAFI -->
                    </div>
                </template> <!-- 2 PARTI -->
            </div>
        </template> <!-- 1 LAYOUT -->

        <!-- aggiunta sezione in fondo -->
        <div class="d-flex justify-content-center py-2">
            <button type="button"
                    data-bs-toggle="modal"
                    data-bs-target="#add-section-modal"
                    class="btn btn-outline-primary rounded-circle shadow fs-5"
                    aria-label="Aggiungi sezione" title="Aggiungi sezione">
                <i class="bi bi-plus-lg"></i>
            </button>
        </div>
    </main>



    <!-- BOTTOMBAR -->
    <footer v-if="!!INTERACTIONS.target_node && INTERACTIONS.node_coordinates.length" 
            class="position-fixed bottom-0 start-0 z-2 w-100"
            @click.stop>
        <div class="p-1 mx-auto text-bg-dark border rounded-top" style="max-width: 20cm;">
            <div class="d-flex gap-1">
                <template v-for="group in INTERACTIONS.grouped_tool_buttons" :key="group.label">
                    <!-- PULSANTE -->
                    <template v-if="group.buttons.length === 1">
                        <button v-for="b in group.buttons" :key="b.label" type="button"
                                class="btn border-0"
                                :class="b.is_active ? 'btn-light' : (b.className ?? 'btn-outline-light')"
                                :title="b.label"
                                :disabled="b.requires_editor !== false && !INTERACTIONS.active_editor"
                                @mousedown.prevent="INTERACTIONS.run_tool_button(b)">
                            <i :class="['bi', b.icon]"></i>
                        </button>
                    </template>
                    <!-- DROPDOWN -->
                    <div v-else class="dropdown">
                        <button class="btn btn-outline-light border-0 dropdown-toggle no-icon"
                                data-bs-toggle="dropdown" 
                                type="button" 
                                :title="group.label"
                                @click="INTERACTIONS.close_dropdowns($event)">
                            <i :class="['bi', group.icon]"></i>
                        </button>
                        <ul class="dropdown-menu">
                            <li v-for="b in group.buttons" :key="b.label">
                                <button type="button" class="dropdown-item"
                                        :class="{ active: b.is_active }"
                                        :disabled="b.requires_editor !== false && !INTERACTIONS.active_editor"
                                        @mousedown.prevent="INTERACTIONS.run_tool_button(b)">
                                    <i :class="['me-1 bi', b.icon]"></i>
                                    {{ b.label }}
                                </button>
                            </li>
                        </ul>
                    </div>
                </template>
            </div>
        </div>
    </footer>

</section>
</template>
