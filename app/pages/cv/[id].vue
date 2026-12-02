<script setup lang="ts">
import { useCvMain } from './_cv_main'
import CvToolbar from './_toolbar.vue'

const app = new useCvMain()
const { isPreview, GDPR_TEXT } = app

onMounted(() => {
  document.title = `CV - ${app.sheet.value?.title || 'Caricamento...'}`
  console.log(app.sheet.value)
})
</script>

<template>
<section class="pb-5 container" style="max-width: 20cm; min-height: 20cm;">

    <!-- TOOLBAR -->
    <!-- <CvToolbar :is-preview="isPreview" :cv-id="$route.params.id as string"/> -->

    <!-- nessun contenuto -->
    <div v-if="!app.sheet.value" class="alert alert-danger">Nessun contenuto disponibile</div>
    
    <div v-else class="p-3 text-bg-light shadow">  
        <!-- layout -->
        <div v-for="_layout in app.sheet.value.sections" :key="_layout.id" :class="_layout.className">
            <h2 class="d-none">{{ _layout.role || '' }}</h2>

            <!-- parti -->
            <div v-for="_part in _layout.sections" :key="_part.id" :class="_part.className">
                <h3 class="d-none">{{ _part.text || '' }}</h3>

                <!-- sezioni -->
                <div v-for="_section in _part.sections" :key="_section.id" :class="_section.className">
                    <h4 class="d-none">{{ _section.text || '' }}</h4>
                    <div v-if="_section.text && !_section.text.startsWith(':')">{{ _section.text || '' }}</div>

                    <!-- paragrafi -->
                    <div v-for="_paragraph in _section.sections" :key="_paragraph.id" :class="_paragraph.className">
                        <div>{{ _paragraph.text || '' }}</div>
                    </div>
                </div>
                <!-- sezioni -->
            </div>
            <!-- parti -->
        </div>
        <!-- layout -->
    </div>

</section>
</template>