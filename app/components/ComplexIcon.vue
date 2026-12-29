<script setup lang="ts">
defineProps<{
  icons: string[]
}>()
</script>

<template>
  <div class="min-h-30px w-100 h-100  position-relative  d-flex justify-content-center align-items-center">
    <template v-for="icon in icons" :key="icon">
      <i class="position-absolute" :class="['bi', icon]" />
    </template>
  </div>
</template>