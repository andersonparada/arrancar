<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { RECUERDE_LA_OTRA_ORDEN } from '../../composables/embargos/avisos-de-la-orden';
import { avisoDeFirmeza, tituloDeResolucion } from '../../composables/embargos/edicion-de-resolucion';
import type { ResolucionDeLaOrden } from '../../servicios/embargos.tipos';

/** La resolución que ordena terminar: solo las registradas en la ficha de esta orden, porque nombrarla no la levanta. */
const props = defineProps<{
  resoluciones: ResolucionDeLaOrden[];
  puedeRegistrar: boolean;
  descuentoId: string;
  error?: string | undefined;
}>();
const emit = defineEmits<{ registrar: [] }>();
const elegida = defineModel<string | null>({ required: true });

const textoDe = (r: ResolucionDeLaOrden): string =>
  r.rigeDesdeLaFecha
    ? `${tituloDeResolucion(r)} (rige desde el ${formatearFecha(r.rigeDesdeLaFecha)})`
    : tituloDeResolucion(r);

const opciones = computed(() => [
  { valor: null, texto: 'Elija la resolución' },
  ...props.resoluciones
    .filter((r) => r.descuentoId === props.descuentoId && (r.sirveParaTerminar || r.rigeDesdeLaFecha))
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
      requerido
      :opciones="opciones"
      :error="error"
      ayuda="La resolución de esta orden que manda dejar de retener; si el propio oficio dice hasta cuándo, regístrelo como levantamiento, con su fecha y destino. Si hay otra orden o dinero retenido, además lo autoriza otra persona."
    />
    <p v-if="resolucion?.tipo === 'reduccion_o_aclaracion'" class="text-sm">{{ RECUERDE_LA_OTRA_ORDEN }}</p>
    <p v-if="aviso" role="alert" class="text-sm text-amber-800 dark:text-amber-200">{{ aviso }}</p>
    <BotonBase v-if="puedeRegistrar" variante="secundario" pequeno @click="emit('registrar')">
      Registrar resolución
    </BotonBase>
  </div>
</template>
