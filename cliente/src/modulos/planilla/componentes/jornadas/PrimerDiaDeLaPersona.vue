<script setup lang="ts">
import { computed } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { ParteEnEdicion } from '../../composables/jornadas/edicion-de-reparto';
import type { DatosParaLasAltas } from '../../servicios/jornadas.api';

/** Desde cuándo trabaja quien se da de alta: el día de la jornada o, explicándolo, uno anterior. */
const props = defineProps<{
  datos: Pick<DatosParaLasAltas, 'fecha' | 'vigenteDesde'> | null;
  errores: Record<string, string>;
  /** Desde «El día de la cuadrilla», donde no se habla de jornadas. */
  delDia?: boolean;
}>();
/** La parte del reparto o la persona del día: basta con lo que aquí se escribe. */
const parte = defineModel<Pick<ParteEnEdicion, 'primerDia' | 'motivoDelPrimerDia'>>({ required: true });
const primerDia = computed({
  get: () => parte.value.primerDia || (props.datos?.fecha ?? ''),
  set: (valor: string | number | null) => (parte.value.primerDia = String(valor ?? '')),
});
const comoSePaga = computed(() =>
  props.delDia ? 'cada día se paga cuando se anota.' : 'cada día se paga con su jornada repartida.',
);
const esAnterior = computed(() => Boolean(props.datos) && primerDia.value < props.datos!.fecha);
</script>

<template>
  <div v-if="datos" class="space-y-2">
    <CampoTexto
      v-model="primerDia"
      etiqueta="Primer día que trabajó"
      tipo="date"
      :maximo="datos.fecha"
      :error="errores.primerDia"
      :ayuda="`Anotar un día anterior no lo paga: ${comoSePaga} Antes del ${formatearFecha(datos.vigenteDesde)} (inicio de la cuadrilla), regístrela en Trabajadores.`"
    />
    <CampoTexto
      v-if="esAnterior"
      v-model="parte.motivoDelPrimerDia"
      :etiqueta="delDia ? 'Por qué empezó antes de este día' : 'Por qué empezó antes de esta jornada'"
      requerido
      :longitud-maxima="300"
      :error="errores.motivoDelPrimerDia"
    />
  </div>
</template>
