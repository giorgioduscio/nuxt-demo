
<style scoped src="./_cv_component.css"></style>
<script setup lang="ts">
    import { toast, ui_addCopyFeedback } from '~~/tools/feedbacksUI.ts'
    import ToolButton from './_ToolButton.vue'
    import { useCvComponent } from './_cv_component'
    import { bootstrapIcons } from '~~/tools/bootstrapIcons'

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
                <button type="button" class="px-1 btn btn-dark dropdown-toggle" 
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
            style="max-width: 20cm; min-height: 20cm;"
            @dblclick.stop="INTERACTIONS.on_dblclick([], $event)">  
        <!-- 1 LAYOUT -->
        <template v-for="(_layout, _layout_i) in CV.sheet.sections"  :key="_layout.id">
            <div @click.stop="INTERACTIONS.set_coordinates([_layout_i])" 
                    @dblclick.stop="INTERACTIONS.on_dblclick([_layout_i], $event)"
                    :class="['position-relative mx-auto my-1 text-reset', _layout.className, { 'is-selected': INTERACTIONS.is_target(_layout_i) }]" 
                    data-element="layout">

                <ToolButton :target="[_layout_i]" />
                <h2 class="d-none">{{ _layout.text || '' }}</h2>

                <!-- 2 PARTI -->
                <template v-for="(_part, _part_i) in _layout.sections" :key="_part.id">
                    <div @click.stop="INTERACTIONS.set_coordinates([_layout_i, _part_i])"  
                        @dblclick.stop="INTERACTIONS.on_dblclick([_layout_i, _part_i], $event)"
                        :class="['position-relative mx-auto my-1 text-reset', _part.className, { 'is-selected': INTERACTIONS.is_target(_layout_i, _part_i) }]" 
                        data-element="part">

                        <ToolButton :target="[_layout_i, _part_i]" />
                        <h3 class="d-none">{{ _part.text || '' }}</h3>

                        <!-- 3 SEZIONI -->
                        <template v-for="(_section, _section_i) in _part.sections" :key="_section.id">
                            <div @click.stop="INTERACTIONS.set_coordinates([_layout_i, _part_i, _section_i])" 
                                @dblclick.stop="INTERACTIONS.on_dblclick([_layout_i, _part_i, _section_i], $event)"
                                :class="['position-relative mx-auto my-1 text-reset', _section.className, { 'is-selected': INTERACTIONS.is_target(_layout_i, _part_i, _section_i) }]" 
                                data-element="section">
                                <!-- toolbar -->
                                <ToolButton :target="[_layout_i, _part_i, _section_i]" />
                                <h4 class="d-none">{{ _section.text || '' }}</h4>

                                <!-- 4 PARAGRAFI -->
                                <template v-for="(_paragraph, _paragraph_i) in _section.sections"  :key="_paragraph.id" >
                                    <div @click.stop="INTERACTIONS.set_coordinates([_layout_i, _part_i, _section_i, _paragraph_i])" 
                                        :class="['position-relative mx-auto my-1 text-reset', { 'is-selected': INTERACTIONS.is_target(_layout_i, _part_i, _section_i, _paragraph_i) }]" 
                                        data-element="paragraph">
                                        <!-- toolbar -->
                                        <ToolButton :target="[_layout_i, _part_i, _section_i, _paragraph_i]" />

                                        <div class="d-flex gap-2 align-items-center">
                                            <i v-if="_paragraph.icon" :class="['ms-1 bi', _paragraph.icon]" />
                                            <div :class="['w-100',_paragraph.className]"
                                                 :data-pid="_paragraph.id"
                                                 contenteditable="true"
                                                 @focus="HISTORY.edit_focus()"
                                                 @blur="(e)=> CV.sheet_update([_layout_i, _part_i, _section_i, _paragraph_i], 'text', e)"
                                                 @keydown.enter.exact.prevent="CV.paragraph_enter(_layout_i, _part_i, _section_i, _paragraph_i)">
                                                
                                                {{ _paragraph.text || 'Testo' }}
                                            </div>
                                        </div>
                                    </div>
                                </template> <!-- paragrafi -->
                            </div> 
                        </template> <!-- contenuti colonna -->
                    </div>
                </template> <!-- colonne -->
            </div>
        </template> <!-- sezioni -->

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
        <div class="p-1 mx-auto w-75 text-bg-dark rounded">
            <div class="d-flex gap-2">
                <div class="flex-grow-1">
                    <label for="className">Classe bootstrap</label>
                    <input 
                        v-model="INTERACTIONS.target_node!.className" 
                        @focus="HISTORY.push_state()"
                        type="text" 
                        class="form-control" 
                        id="className"
                        placeholder="es: col-sm-6 col-md-4">
                </div>
                <div class="flex-grow-1">
                    <label for="icon">Icona</label>
                    <select v-model="INTERACTIONS.target_node!.icon" 
                            @focus="HISTORY.push_state()"
                            class="form-select" 
                            id="icon">
                        <option value="" selected>Nessuna icona</option>
                        <option v-for="i in bootstrapIcons" :key="i.name" :value="`bi ${i.icon}`">
                            {{ i.name }}
                        </option>
                    </select>
                </div>
            </div>
        </div>
    </footer>

</section>
</template>
