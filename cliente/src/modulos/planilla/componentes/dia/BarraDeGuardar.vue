<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { CantidadRara } from '../../composables/dia/cantidades-raras';
import type { DestinoEnLasLabores } from '../../composables/dia/usar-avisos-de-captura';
import type { FalloDelEnvio } from '../../composables/dia/fallos-del-envio';
import { diaCorto } from '../../composables/dia/textos-del-dia';

/**
 * Siempre a la vista: cuántos, qué día y qué falta. Sin ventana de confirmación. En celular deja de estar fija mientras
 * se escribe un número, para que el teclado no la ponga encima de la casilla.
 */
defineProps<{
  texto: string;
  /** Con qué comparar la cuenta. */
  nota?: string;
  /** Cantidades en blanco: se puede guardar, pero se dice antes. */
  faltantes?: string | null;
  /** Una cantidad fuera de lo normal: se pregunta una vez. */
  rara?: CantidadRara | null;
  /** La primera labor por hora sin sus horas. */
  faltanHoras?: DestinoEnLasLabores | null;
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
defineEmits<{ guardar: []; comparar: []; ir: [destino: DestinoEnLasLabores]; confirmar: [llave: string] }>();
</script>

<template>
  <div
    class="sticky bottom-0 z-10 space-y-2 max-lg:group-has-[input[inputmode=decimal]:focus]/dia:static rounded-2xl bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ring-1 ring-tierra-200 backdrop-blur dark:bg-tierra-900/95 dark:ring-tierra-700"
  >
    <div role="status">
      <p class="text-sm font-semibold">{{ texto }}</p>
      <p v-if="nota" class="text-sm text-tierra-600 dark:text-tierra-300">{{ nota }}</p>
    </div>
    <p v-if="impide" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ impide }}</p>
    <BotonBase v-if="faltanHoras" variante="secundario" pequeno @click="$emit('ir', faltanHoras)">
      Poner las horas
    </BotonBase>
    <p v-if="faltantes" class="text-sm text-tierra-700 dark:text-tierra-200">{{ faltantes }}</p>
    <div v-if="rara" class="space-y-2 rounded-lg bg-trigo-300/40 p-2 text-sm dark:bg-trigo-500/20" role="alert">
      <p>{{ rara.texto }}</p>
      <div class="flex flex-wrap gap-2">
        <BotonBase variante="secundario" pequeno @click="$emit('confirmar', rara.llave)">Sí, está bien</BotonBase>
        <BotonBase variante="secundario" pequeno @click="$emit('ir', rara)">Corregir</BotonBase>
      </div>
    </div>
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
    <p v-if="sinBorrador" class="text-xs text-tierra-600 dark:text-tierra-300">Sin señal: no cierre esta página.</p>
    <BotonBase class="min-h-12 w-full" :cargando="enviando" :deshabilitado="!!impide" @click="$emit('guardar')">
      {{ correccion ? 'Guardar cambios' : `Guardar ${diaCorto(fecha)}` }}
    </BotonBase>
  </div>
</template>
