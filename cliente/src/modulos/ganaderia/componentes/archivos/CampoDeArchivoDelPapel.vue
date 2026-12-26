<script setup lang="ts">
import { Camera, FileUp, X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { ACEPTAR_PDF_O_FOTO, formatearTamano } from '@/modulos/core/utilidades/documentos';
import { ACEPTAR_FOTO } from '../../composables/archivos/reglas-de-archivos';
import BotonParaElegirArchivo from './BotonParaElegirArchivo.vue';

/** El archivo opcional que se guarda junto con un papel nuevo: elegido del equipo o fotografiado. */
defineProps<{ error?: string }>();
const archivo = defineModel<File | null>({ required: true });
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-medium">Foto o PDF del papel (opcional)</legend>
    <p v-if="archivo" class="flex items-center justify-between gap-2 text-sm">
      <span class="min-w-0 break-words">{{ archivo.name }} · {{ formatearTamano(archivo.size) }}</span>
      <BotonBase variante="fantasma" pequeno :icono="X" @click="archivo = null">No adjuntarlo</BotonBase>
    </p>
    <div class="flex flex-wrap gap-2">
      <span class="hidden pointer-coarse:contents">
        <BotonParaElegirArchivo
          camara
          :aceptar="ACEPTAR_FOTO"
          etiqueta="Tomar foto"
          :icono="Camera"
          @elegir="archivo = $event"
        />
      </span>
      <BotonParaElegirArchivo
        :aceptar="ACEPTAR_PDF_O_FOTO"
        etiqueta="Elegir archivo"
        :icono="FileUp"
        @elegir="archivo = $event"
      />
    </div>
    <p v-if="error" role="alert" class="text-sm font-medium text-red-700 dark:text-red-400">{{ error }}</p>
  </fieldset>
</template>
