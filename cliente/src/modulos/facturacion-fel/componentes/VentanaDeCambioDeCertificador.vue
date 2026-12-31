<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  consecuenciasDelCambio,
  impedimentoDelCambio,
  opcionesDeDestino,
  TITULOS_DEL_CAMBIO,
} from '../composables/cambio-de-certificador';
import type { ModoDeCambio } from '../composables/edicion-de-conexion';
import type { Conexion, SituacionDelCambio } from '../servicios/conexiones.api';

/** Antes de dejar un certificador se lee qué va a pasar con las formas y con lo pendiente. */
const props = defineProps<{
  conexion: Conexion | null;
  modo: ModoDeCambio;
  situacion: SituacionDelCambio | null;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const emit = defineEmits<{ confirmar: []; cerrar: [] }>();
const nuevaId = defineModel<string | null>({ required: true });
const impedimento = computed(() =>
  props.situacion ? impedimentoDelCambio(props.modo, props.situacion, nuevaId.value) : null,
);
const consecuencias = computed(() => {
  if (!props.situacion) return [];
  const de = { nuevaId: nuevaId.value, anterior: props.conexion?.nombre ?? '' };
  return consecuenciasDelCambio(props.modo, props.situacion, de);
});
function confirmar(): void {
  if (props.situacion && !impedimento.value) emit('confirmar');
}
</script>

<template>
  <VentanaModal :abierta="!!conexion" :titulo="TITULOS_DEL_CAMBIO[modo]" @cerrar="emit('cerrar')">
    <p v-if="!situacion" role="status" class="text-sm">Revisando qué cambiaría…</p>
    <form v-else id="cambio-de-certificador" class="flex flex-col gap-3" @submit.prevent="confirmar">
      <CampoSelector
        v-if="modo === 'cambiar_certificador' && situacion.destinos.length"
        v-model="nuevaId"
        etiqueta="Conexión nueva"
        :opciones="opcionesDeDestino(situacion)"
        :error="errores.nuevaId"
        requerido
      />
      <ul v-if="!impedimento" class="list-disc space-y-1 pl-5 text-sm break-words">
        <li v-for="frase in consecuencias" :key="frase">{{ frase }}</li>
      </ul>
      <p
        v-else
        role="status"
        class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100"
      >
        {{ impedimento }}
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="cambio-de-certificador"
        :cargando="enviando"
        :deshabilitado="!situacion || !!impedimento"
      >
        {{ TITULOS_DEL_CAMBIO[modo] }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
