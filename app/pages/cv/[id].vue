
<style scoped src="./_cv_component.css"></style>
<script setup lang="ts">
    import { toast, ui_addCopyFeedback } from '~~/tools/feedbacksUI.ts'
    import type { Editor, JSONContent } from '@tiptap/core'
    import { useCvComponent } from './_cv_component'
    import Toolbar from './_Toolbar.vue';

    const { CV, SELECTION, EDITOR, SHARE, HISTORY } = useCvComponent()
    await CV.sheet_load()

    // titolo del documento
    watchEffect(() => {
        if (CV.sheet && document) 
        document.title = `CV - ${CV.sheet.title || ''}`;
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
<Modal id="add-section-modal" title="Aggiungi sezione" class="hide-print">
    <div class="d-flex flex-wrap gap-2 justify-content-center">
        <button v-for="(columns, label) in SELECTION.proportions" :key="label"
                type="button"
                class="btn btn-secondary"
                style="min-width: 80px;"
                data-bs-dismiss="modal"
                @click="SELECTION.proportion_get(label)">
            <div class="small fw-bold">{{ label }}</div>
            <div class="mt-1 d-flex gap-1 justify-content-center">
                <div v-for="(column, i) in columns"
                      :key="i"
                      :class="[column.replace('-sm', ''), 'py-3 bg-light rounded']"></div>
            </div>
        </button>
    </div>
</Modal>

<Modal id="box-modal" :title="EDITOR.box_state.label">
    <!-- DIREZIONI -->
    <div class="py-2 d-flex gap-2 flex-wrap">
        <button v-for="d in EDITOR.box.directions" :key="d.key"
                type="button"
                class="btn btn-dark btn-sm fs-5 flex-grow-1"
                :title="d.label"
                :class="{active: d.value}"
                @click="EDITOR.box_direction(d.key)">
            <i :class="['bi', d.key === 'none' ? 'bi-border' : `bi-border-${d.key}`]" />
        </button>
    </div>
    <!-- GRANDEZZA -->
    <div class="max-w-150px mx-auto input-group border rounded">
        <!-- diminuisce la larghezza -->
        <button class="btn btn-dark" @click="EDITOR.box_weight(-1)">
            <i class="bi bi-dash" />
        </button>
        <!-- attuale valore della larghezza -->
        <input class="form-control border-0 text-center" type="number"
                :value="EDITOR.box.weight"
                min="0" max="5"
                @change="EDITOR.box_weight_set($event)">
        <!-- aumenta la larghezza -->
        <button class="btn btn-dark" @click="EDITOR.box_weight(1)">
            <i class="bi bi-plus-lg" />
        </button>
    </div>
    <!-- COLORI BORDI -->
    <div v-if="EDITOR.box_state.key==='border'" 
        class="py-2 d-flex gap-2 flex-wrap">
        <button v-for="color in EDITOR.box_colors" :key="color.label" 
                :title="color.label"
                :class="[`btn ${color.className} flex-grow-1`, {'active': EDITOR.box.color.includes(color.label)}]"
                @click="EDITOR.box_color(color.label)">
            <i class="bi bi-palette" />
        </button>
    </div>
</Modal>

<!-- modale inserimento icona -->
<IconsModal :on_select="(icon) => EDITOR.icon_insert(icon.icon)" />

<!-- modale inserimento immagine -->
<ImageModal :on_select="(src) => EDITOR.image_insert(src)" />


<!-- nessun contenuto -->
<div v-if="!CV.sheet" class="my-2 mx-auto alert alert-danger"
    style="max-width: max-content;">
    <i class="bi bi-exclamation-triangle"></i>
    Nessun contenuto disponibile
</div>


<section v-if="CV.sheet" @click="SELECTION.coordinates_set()">
    <!-- header -->
    <header class="sticky-top py-2 text-bg-dark hide-print">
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
            <div @click.stop="SELECTION.coordinates_set([_layout_i])" 
                    :class="['position-relative mx-auto my-1', _layout.className, { 'is-selected': SELECTION.is_target(_layout_i) }]" 
                    data-element="layout">

                <!-- 2 PARTI -->
                <template v-for="(_part, _part_i) in _layout.sections" :key="CV.node_id(_part)">
                    <div @click.stop="SELECTION.coordinates_set([_layout_i, _part_i])"  
                        :class="['position-relative mx-auto my-1', _part.className, { 'is-selected': SELECTION.is_target(_layout_i, _part_i) }]" 
                        data-element="part">

                        <!-- 3 PARAGRAFI -->
                        <template v-for="(_paragraph, _paragraph_i) in _part.sections"  :key="CV.node_id(_paragraph)" >
                            <div @click.stop="SELECTION.coordinates_set([_layout_i, _part_i, _paragraph_i])"
                                :data-pid="CV.node_id(_paragraph)"
                                :class="['p-1', 'position-relative', _paragraph.className, { 'is-selected': SELECTION.is_target(_layout_i, _part_i, _paragraph_i) }]"
                                data-element="paragraph">
                                <TiptapEditor  :model-value="_paragraph.text"
                                                :show_toolbar="true"
                                                @update:model-value="(json: JSONContent) => CV.sheet_update([_layout_i, _part_i, _paragraph_i], 'text', json)"
                                                @focus="(e: Editor) => { EDITOR.active_editor_set(e); HISTORY.edit_focus() }" />
                            </div>
                        </template> <!-- 3 PARAGRAFI -->
                    </div>
                </template> <!-- 2 PARTI -->
            </div>
        </template> <!-- 1 LAYOUT -->

        <!-- aggiunta sezione in fondo -->
        <div class="d-flex justify-content-center py-2 hide-print">
            <button type="button"
                    data-bs-toggle="modal"
                    data-bs-target="#add-section-modal"
                    class="btn btn-outline-primary rounded-circle shadow fs-5"
                    aria-label="Aggiungi sezione" title="Aggiungi sezione">
                <i class="bi bi-plus-lg"></i>
            </button>
        </div>
    </main>



    <Toolbar />

</section>
</template>
