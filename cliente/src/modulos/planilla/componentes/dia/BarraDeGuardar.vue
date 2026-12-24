<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { FalloDelEnvio } from '../../composables/dia/fallos-del-envio';
import { diaCorto } from '../../composables/dia/textos-del-dia';

/** Siempre a la vista: cuántos, qué día y qué falta. Sin ventana de confirmación. */
defineProps<{
  texto: string;
  fecha: string;
  impide: string | null;
  enviando: boolean;
  sinBorrador: boolean;
  /** Lo que el servidor no aceptó, diciendo de quién es. */
  rechazos?: string[];
  /** Por qué no se guardó, cuando no es de una casilla. */
  fallo?: FalloDelEnvio | null;
  correccion?: boolean;
  pideMotivo?: boolean;
}>();
const motivo = defineModel<string>('motivo', { default: '' });
defineEmits<{ guardar: []; comparar: [] }>();
</script>

<template>
  <div
    class="sticky bottom-0 z-10 space-y-2 rounded-2xl bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ring-1 ring-tierra-200 backdrop-blur dark:bg-tierra-900/95 dark:ring-tierra-700"
  >
    <p class="text-sm font-semibold" role="status">{{ texto }}</p>
    <p v-if="impide" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ impide }}</p>
    <ul v-if="rechazos?.length" class="max-h-32 overflow-y-auto text-sm text-red-700 dark:text-red-400" role="alert">
      <li v-for="rechazo in rechazos" :key="rechazo">No se guardó. {{ rechazo }}</li>
    </ul>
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
    <p v-if="sinBorrador" class="text-xs text-tierra-600 dark:text-tierra-300">Borrador sin guardar.</p>
    <BotonBase class="min-h-12 w-full" :cargando="enviando" :deshabilitado="!!impide" @click="$emit('guardar')">
      {{ correccion ? 'Guardar cambios' : `Guardar ${diaCorto(fecha)}` }}
    </BotonBase>
  </div>
</template>
