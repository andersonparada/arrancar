<script setup lang="ts">
import { computed } from 'vue';
import { MapPin, Pause, Spline } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { TEXTO_DE_CALIDAD, type CalidadDeSenal, type Lectura } from '../../composables/dibujos/captura';

/** La señal del GPS y los botones de marcar: grandes, para usarlos de pie y al sol. */
const props = defineProps<{
  calidad: CalidadDeSenal;
  lectura: Lectura | null;
  restan: number;
  marcadas: number;
  puedeCerrar: boolean;
  problemas: (string | null)[];
  /** Con un corte sin resolver en el lado curvo no se marca. */
  bloqueado: boolean;
}>();
const emit = defineEmits<{ marcar: [esElCierre: boolean]; cancelar: []; pausar: [] }>();

const noSirve = computed(() => props.bloqueado || ['sin_senal', 'inservible'].includes(props.calidad));
const precision = computed(() => (props.lectura ? ` (±${Math.round(props.lectura.precisionM)} m)` : ''));
</script>

<template>
  <section class="space-y-3" aria-label="Marcar esquinas">
    <p class="text-base font-semibold" role="status">{{ TEXTO_DE_CALIDAD[calidad] }}{{ precision }}</p>
    <p
      v-for="problema in problemas.filter(Boolean)"
      :key="problema!"
      role="alert"
      class="text-sm text-red-700 dark:text-red-300"
    >
      {{ problema }}
    </p>

    <div v-if="restan > 0" class="space-y-2 rounded-lg p-3 ring-1 ring-campo-600">
      <p class="text-center text-lg" aria-live="polite">No se mueva: faltan {{ restan }} segundos</p>
      <BotonBase variante="secundario" class="w-full" @click="emit('cancelar')">Cancelar esta esquina</BotonBase>
    </div>
    <div v-else class="grid gap-2 sm:grid-cols-2">
      <BotonBase :icono="MapPin" class="min-h-16 w-full" :deshabilitado="noSirve" @click="emit('marcar', false)">
        Marcar esquina {{ marcadas + 1 }}
      </BotonBase>
      <BotonBase
        v-if="puedeCerrar"
        :icono="Spline"
        variante="secundario"
        class="min-h-16 w-full"
        :deshabilitado="noSirve"
        @click="emit('marcar', true)"
      >
        Cerrar en la primera esquina
      </BotonBase>
    </div>
    <slot />
    <BotonBase variante="fantasma" :icono="Pause" @click="emit('pausar')">Pausar (apaga la ubicación)</BotonBase>
  </section>
</template>
