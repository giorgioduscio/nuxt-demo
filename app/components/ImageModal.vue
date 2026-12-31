<script setup lang="ts">
const props = defineProps<{
    on_select: (src: string) => void
}>()

// src scelta: dataURL se viene da file, URL così com'è se incollato
const src = ref('')

// proporzioni selezionabili: null = auto (nessun taglio)
const ratios = [
    { label: 'Auto',   value: null,  css: '' },
    { label: '1:1',    value: 1,     css: '1 / 1' },
    { label: '1.5:1',  value: 1.5,   css: '3 / 2' },
    { label: '1:1.5',  value: 2 / 3, css: '2 / 3' },
    { label: '1:2',    value: 0.5,   css: '1 / 2' },
    { label: '2:1',    value: 2,     css: '2 / 1' },
]
const ratio = ref<number | null>(null)

// versione ritagliata del src (async: attende caricamento immagine + canvas)
const cropped = ref('')
const cropping = ref(false)
watch([src, ratio], async () => {
    cropped.value = ''
    if (!src.value) { cropping.value = false; return }
    if (ratio.value === null) { cropped.value = src.value; return }
    cropping.value = true
    try {
        cropped.value = await crop_center(src.value, ratio.value)
    } catch {
        // URL esterno senza CORS: canvas sporco → si usa l'immagine originale
        cropped.value = src.value
    } finally {
        cropping.value = false
    }
})

// legge il file selezionato e lo converte in data URL (niente upload:
// il dato vive nel JSON del paragrafo in memoria e si perde al reload)
function file_change(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => { src.value = reader.result as string }
    reader.readAsDataURL(file)
}

function load_image(url: string) {
    return new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image()
        // crossOrigin solo per URL http(s): i dataURL sono già locali
        if (/^https?:\/\//.test(url)) img.crossOrigin = 'anonymous'
        img.onload = () => resolve(img)
        img.onerror = () => reject(new Error('Immagine non caricabile'))
        img.src = url
    })
}

// ritaglio centrale al rapporto indicato: canvas → nuovo dataURL jpeg
async function crop_center(url: string, ratio: number): Promise<string> {
    const img = await load_image(url)
    const w = img.naturalWidth, h = img.naturalHeight
    let sx = 0, sy = 0, sw = w, sh = h
    if (w / h > ratio) {           // troppo larga: taglio i lati
        sh = h; sw = h * ratio; sx = (w - sw) / 2
    } else {                       // troppo alta: taglio sopra/sotto
        sw = w; sh = w / ratio; sy = (h - sh) / 2
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(sw)
    canvas.height = Math.round(sh)
    canvas.getContext('2d')!.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.92)
}

function select() {
    const result = cropped.value || src.value
    if (!result) return
    props.on_select(result)
}
</script>

<template>
<Modal id="image-modal" title="Inserisci immagine" size="modal-lg">
    <section class="d-flex flex-column gap-2">
        <!-- HEADER -->
        <header>
            <!-- file locale → dataURL -->
            <label for="update-file">Carica file</label>
            <input type="file" accept="image/*" 
                    class="mb-3 form-control"
                    @change="file_change" 
                    id="update-file" name="update-file" />
            <!-- URL esterno -->
            <label for="via-url">Inserisci url</label>
            <input v-model="src" 
                    type="text" 
                    class="form-control"
                    placeholder="Es: https://imgs.search.brave.com/yAQ-jSCdELZS..." 
                    id="via-url" name="via-url" />
        </header>

        <!-- proporzioni: radio button con anteprima del rapporto -->
        <div class="d-flex flex-wrap gap-2" role="radiogroup" aria-label="Proporzioni">
            <button v-for="_ratio in ratios" :key="_ratio.label" type="button"
                    class="flex-grow-1 btn btn-outline-light"
                    :class="{ active: ratio === _ratio.value }"
                    :style="{ opacity: ratio === _ratio.value ? 1 : 0.55 }"
                    :title="_ratio.label"
                    @click="ratio = _ratio.value">
                <div class="mx-auto rounded bg-light border"
                     :style="{ height: '30px', aspectRatio: _ratio.css || '1' }" />
                <strong class="small text-center">{{ _ratio.label }}</strong>
            </button>
        </div>

        <div v-if="src || cropped" class="text-center">
            <img :src="cropped || src" class="img-fluid rounded" style="max-height: 200px;" alt="Anteprima" />
        </div>

        <!-- FOOTER -->
        <footer class="d-flex justify-content-end">
            <button type="button" class="btn btn-primary"
                    :disabled="!src || cropping"
                    data-bs-dismiss="modal"
                    @click="select()">Inserisci</button>
        </footer>
    </section>
</Modal>
</template>
