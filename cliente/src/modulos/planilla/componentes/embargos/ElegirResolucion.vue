<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { DE_OTRA_ORDEN, RECUERDE_LA_OTRA_ORDEN } from '../../composables/embargos/avisos-de-la-orden';
import { avisoDeFirmeza, tituloDeResolucion } from '../../composables/embargos/edicion-de-resolucion';
import type { ResolucionDeLaOrden } from '../../servicios/embargos.tipos';

/** La resolución que ordena terminar. Se ofrecen las que el servidor dice que sirven. */
const props = defineProps<{
  resoluciones: ResolucionDeLaOrden[];
  /** El servidor respondió que sin ella no se puede terminar. */
  requerida: boolean;
  puedeRegistrar: boolean;
  /** La orden que se termina, para decir qué resolución se anotó en otra. */
  descuentoId: string;
}>();
const emit = defineEmits<{ registrar: [] }>();
const elegida = defineModel<string | null>({ required: true });

function textoDe(r: ResolucionDeLaOrden): string {
  const notas = [
    r.rigeDesdeLaFecha ? `rige desde el ${formatearFecha(r.rigeDesdeLaFecha)}` : '',
    r.descuentoId === props.descuentoId ? '' : DE_OTRA_ORDEN,
  ].filter(Boolean);
  return notas.length ? `${tituloDeResolucion(r)} (${notas.join('; ')})` : tituloDeResolucion(r);
}

const opciones = computed(() => [
  { valor: null, texto: 'Sin resolución registrada' },
  ...props.resoluciones
    .filter(({ sirveParaTerminar, rigeDesdeLaFecha }) => sirveParaTerminar || rigeDesdeLaFecha)
    .map((r) => ({ valor: r.id, texto: textoDe(r), deshabilitada: !r.sirveParaTerminar }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
]);
const resolucion = computed(() => props.resoluciones.find(({ id }) => id === elegida.value) ?? null);
const aviso = computed(() => avisoDeFirmeza('terminar', resolucion.value));
</script>

<template>
  <div class="space-y-2">
    <CampoSelector
      v-model="elegida"
      etiqueta="Resolución que lo respalda"
      :requerido="requerida"
      :opciones="opciones"
      :error="requerida && !elegida ? 'Elija la resolución, o regístrela primero.' : undefined"
      ayuda="Elija lo que comunicó el juzgado. Es obligatoria si la persona tiene otra orden o dinero retenido; en ese caso, además, lo autoriza otra persona."
    />
    <p v-if="resolucion?.tipo === 'reduccion_o_aclaracion'" class="text-sm">{{ RECUERDE_LA_OTRA_ORDEN }}</p>
    <p v-if="aviso" role="alert" class="text-sm text-amber-800 dark:text-amber-200">{{ aviso }}</p>
    <BotonBase v-if="puedeRegistrar" variante="secundario" pequeno @click="emit('registrar')">
      Registrar resolución
    </BotonBase>
  </div>
</template>
