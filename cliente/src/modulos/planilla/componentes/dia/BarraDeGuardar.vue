<script setup lang="ts">
import { ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { DestinoEnLasLabores } from '../../composables/dia/usar-avisos-de-captura';
import type { FalloDelEnvio } from '../../composables/dia/fallos-del-envio';
import { diaCorto } from '../../composables/dia/textos-del-dia';
import { usarEspacioDeLaBarra } from '../../composables/dia/usar-espacio-de-la-barra';

/**
 * Siempre a la vista y corta: cuántos, qué día y qué impide guardar. Nunca cambia de sitio con el foco: si se moviera
 * entre que el dedo baja y el clic, el toque se perdería.
 */
defineProps<{
  texto: string;
  /** Con qué comparar la cuenta. */
  nota?: string;
  /** Qué hay en los avisos de más arriba. */
  avisos?: string | null;
  /** La primera labor por hora sin sus horas. */
  faltanHoras?: DestinoEnLasLabores | null;
  fecha: string;
  impide: string | null;
  enviando: boolean;
  sinBorrador: boolean;
  /** Por qué no se guardó, cuando no es de una casilla. */
  fallo?: FalloDelEnvio | null;
  correccion?: boolean;
  pideMotivo?: boolean;
}>();
const motivo = defineModel<string>('motivo', { default: '' });
defineEmits<{ guardar: []; comparar: []; ir: [destino: DestinoEnLasLabores]; verAvisos: [] }>();
const barra = ref<HTMLElement | null>(null);
usarEspacioDeLaBarra(barra);
</script>

<template>
  <div
    ref="barra"
    class="sticky bottom-0 z-10 space-y-2 rounded-2xl bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ring-1 ring-tierra-200 backdrop-blur dark:bg-tierra-900/95 dark:ring-tierra-700"
  >
    <div role="status">
      <p class="text-sm font-semibold">{{ texto }}</p>
      <p v-if="nota" class="text-xs text-tierra-600 dark:text-tierra-300">{{ nota }}</p>
    </div>
    <p v-if="impide" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ impide }}</p>
    <div v-if="faltanHoras || avisos" class="flex flex-wrap gap-2">
      <BotonBase v-if="faltanHoras" variante="secundario" pequeno @click="$emit('ir', faltanHoras)">
        Poner las horas
      </BotonBase>
      <BotonBase v-if="avisos" variante="secundario" pequeno @click="$emit('verAvisos')">{{ avisos }}</BotonBase>
    </div>
    <div v-if="fallo" class="space-y-2 text-sm text-red-700 dark:text-red-400" role="alert">
      <p>{{ fallo.mensaje }}</p>
      <BotonBase v-if="fallo.tipo === 'reintentar'" variante="secundario" pequeno @click="$emit('guardar')">
        Reintentar
      </BotonBase>
      <BotonBase v-if="fallo.tipo === 'comparar'" variante="secundario" pequeno @click="$emit('comparar')">
        Abrir y comparar
      </BotonBase>
    </div>
    <CampoTexto
      v-if="pideMotivo"
      :model-value="motivo"
      etiqueta="Motivo del cambio"
      requerido
      :longitud-maxima="300"
      @update:model-value="motivo = String($event ?? '')"
    />
    <p v-if="sinBorrador" class="text-xs text-tierra-600 dark:text-tierra-300">Sin señal: no cierre esta página.</p>
    <BotonBase class="min-h-12 w-full" :cargando="enviando" :deshabilitado="!!impide" @click="$emit('guardar')">
      {{ correccion ? 'Guardar cambios' : `Guardar ${diaCorto(fecha)}` }}
    </BotonBase>
  </div>
</template>
