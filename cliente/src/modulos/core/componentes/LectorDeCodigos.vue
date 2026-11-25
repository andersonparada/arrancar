<script setup lang="ts">
import { Camera, CameraOff } from 'lucide-vue-next';
import { usarLectorDeCodigos } from '../composables/usar-lector-de-codigos';
import BotonBase from './BotonBase.vue';

/**
 * El botón grande «Escanear» con la cámara del teléfono. Emite `leido` con cada código nuevo (barras o QR). Sin
 * cámara o sin lector en el navegador, dice cómo seguir escribiendo el código. Lo usan el conteo de Inventarios y el
 * de Activos fijos.
 */
const props = defineProps<{ deshabilitado?: boolean; pausado?: boolean }>();
const emit = defineEmits<{ leido: [codigo: string] }>();
const lector = usarLectorDeCodigos(
  (codigo) => emit('leido', codigo),
  () => props.pausado === true,
);
const { video, encendido, iniciando, problema, aviso, disponible, encender, apagar } = lector;
</script>

<template>
  <section aria-label="Lector de códigos" class="space-y-2">
    <p v-if="!disponible" role="note" class="rounded-lg bg-tierra-100 px-3 py-2 text-sm dark:bg-tierra-800">
      {{ aviso }}
    </p>
    <template v-else>
      <BotonBase
        v-if="!encendido"
        class="w-full py-4 text-base"
        :icono="Camera"
        :cargando="iniciando"
        :deshabilitado="props.deshabilitado"
        @click="encender"
      >
        Escanear
      </BotonBase>
      <BotonBase v-else class="w-full" variante="secundario" :icono="CameraOff" @click="apagar">
        Apagar la cámara
      </BotonBase>
      <p v-if="encendido && pausado" role="status" class="text-sm text-tierra-600 dark:text-tierra-300">
        Cámara en pausa hasta que anote o cancele esta lectura.
      </p>
      <p v-if="problema" role="alert" class="text-sm text-red-700 dark:text-red-400">{{ problema }}</p>
    </template>
    <video
      v-show="encendido"
      ref="video"
      class="aspect-video w-full rounded-xl bg-black object-cover"
      playsinline
      muted
      aria-label="Vista de la cámara"
    />
  </section>
</template>
