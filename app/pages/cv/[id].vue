
<style scoped src="./_cv_style.css"></style>
<script setup lang="ts">
import ToolButton from './_ToolButton.vue'
import { useCvSheet, useInteractions } from './_cv_component'
import { bootstrapIcons } from '~~/tools/bootstrapIcons'

const app = useCvSheet()
const INTERACTIONS = useInteractions()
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
                      :class="[column, 'py-3 bg-light rounded']"></div>
            </div>
        </button>
    </div>
</Modal>


<section @click="INTERACTIONS.set_coordinates()" >
    <!-- nessun contenuto -->
    <div v-if="!app.sheet" class="alert alert-danger">Nessun contenuto disponibile</div>
    
    <main v-else class="p-0 mx-auto bg-light shadow" 
            style="max-width: 20cm; min-height: 20cm;"
            @dblclick.stop="INTERACTIONS.on_dblclick([], $event)">  
        <!-- layouts -->
        <template v-for="(_layout, _layout_i) in app.sheet.sections"  :key="_layout.id">
            <div @click.stop="INTERACTIONS.set_coordinates([_layout_i])" 
                    @dblclick.stop="INTERACTIONS.on_dblclick([_layout_i], $event)"
                    :class="['position-relative mx-auto my-1 text-reset', _layout.className, { 'is-selected': INTERACTIONS.is_target(_layout_i) }]" 
                    data-element="layout">

                <ToolButton :target="[_layout_i]" />
                <h2 class="d-none">{{ _layout.text || '' }}</h2>

                <!-- parti/colonne -->
                <template v-for="(_part, _part_i) in _layout.sections" :key="_part.id">
                    <div @click.stop="INTERACTIONS.set_coordinates([_layout_i, _part_i])"  
                        @dblclick.stop="INTERACTIONS.on_dblclick([_layout_i, _part_i], $event)"
                        :class="['position-relative mx-auto my-1 text-reset', _part.className, { 'is-selected': INTERACTIONS.is_target(_layout_i, _part_i) }]" 
                        data-element="part">

                        <ToolButton :target="[_layout_i, _part_i]" />
                        <h3 class="d-none">{{ _part.text || '' }}</h3>

                        <!-- contenuti colonna -->
                        <template v-for="(_section, _section_i) in _part.sections" :key="_section.id">
                            <div @click.stop="INTERACTIONS.set_coordinates([_layout_i, _part_i, _section_i])" 
                                @dblclick.stop="INTERACTIONS.on_dblclick([_layout_i, _part_i, _section_i], $event)"
                                :class="['position-relative mx-auto my-1 text-reset', _section.className, { 'is-selected': INTERACTIONS.is_target(_layout_i, _part_i, _section_i) }]" 
                                data-element="section">
                                <!-- toolbar -->
                                <ToolButton :target="[_layout_i, _part_i, _section_i]" />
                                <h4 class="d-none">{{ _section.text || '' }}</h4>

                                <!-- paragrafi -->
                                <template v-for="(_paragraph, _paragraph_i) in _section.sections"  :key="_paragraph.id" >
                                    <div @click.stop="INTERACTIONS.set_coordinates([_layout_i, _part_i, _section_i, _paragraph_i])" 
                                        :class="['position-relative mx-auto my-1 text-reset', _paragraph.className, { 'is-selected': INTERACTIONS.is_target(_layout_i, _part_i, _section_i, _paragraph_i) }]" 
                                        data-element="paragraph">
                                        <!-- toolbar -->
                                        <ToolButton :target="[_layout_i, _part_i, _section_i, _paragraph_i]" />

                                        <div class="d-flex gap-2 align-items-center">
                                            <i :class="['ms-1 bi', _paragraph.icon]"></i>
                                            <div class="form-control"
                                                 :data-pid="_paragraph.id"
                                                 contenteditable="true"
                                                 @blur="(e)=> app.sheet_update([_layout_i, _part_i, _section_i, _paragraph_i], 'text', e)"
                                                 @keydown.enter.exact.prevent="app.paragraph_enter(_layout_i, _part_i, _section_i, _paragraph_i)">
                                                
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
                        type="text" 
                        class="form-control" 
                        id="className"
                        placeholder="es: col-sm-6 col-md-4">
                </div>
                <div class="flex-grow-1">
                    <label for="icon">Icona</label>
                    <select v-model="INTERACTIONS.target_node!.icon" 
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
