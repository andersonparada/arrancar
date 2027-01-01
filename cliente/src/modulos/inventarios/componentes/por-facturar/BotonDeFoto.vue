<script setup lang="ts">
import { useId } from 'vue';
import { Camera, Eye } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { ACEPTAR_PDF_O_FOTO } from '@/modulos/core/utilidades/documentos';

/** Ver la foto del vale y tomarla o cambiarla. */
defineProps<{ tieneFoto: boolean; puedeSubir: boolean; subiendo: boolean }>();
const emit = defineEmits<{ ver: []; elegir: [archivo: File] }>();
const id = useId();

function alElegir(evento: Event): void {
  const campo = evento.target as HTMLInputElement;
  const archivo = campo.files?.[0];
  campo.value = '';
  if (archivo) emit('elegir', archivo);
}
</script>

<template>
  <BotonBase v-if="tieneFoto" variante="secundario" :icono="Eye" @click="emit('ver')">Ver la foto</BotonBase>
  <span v-if="puedeSubir" v-permiso="'inventarios.entradas-por-facturar.crear'" class="contents">
    <input :id="id" type="file" :accept="ACEPTAR_PDF_O_FOTO" class="peer sr-only" @change="alElegir" />
    <label
      :for="id"
      class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-tierra-300 px-3 text-sm font-medium peer-focus-visible:outline-2 peer-focus-visible:outline-campo-500 dark:border-tierra-600"
    >
      <Camera class="size-4" aria-hidden="true" />
      {{ subiendo ? 'Subiendo…' : tieneFoto ? 'Cambiar la foto' : 'Subir la foto del vale' }}
    </label>
  </span>
</template>
