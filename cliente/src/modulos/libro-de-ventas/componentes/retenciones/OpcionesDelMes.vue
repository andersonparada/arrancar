<script setup lang="ts">
import { computed, useId } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDePeriodo } from '../../composables/documentos/filtros-de-documentos';
import { sinMesesAnterioresALaFactura } from '../../composables/retenciones/acciones-de-retencion';
import {
  MAXIMO_DEL_MOTIVO_DEL_PERIODO,
  type EdicionDeConstancia,
} from '../../composables/retenciones/edicion-de-constancia';
import type { EleccionDelMes } from '../../composables/retenciones/planes-del-mes';
import { conEleccion, preguntaDelMes, primerMesPosible } from '../../composables/retenciones/pregunta-del-mes';
import { TEXTOS_DEL_MES as textos } from '../../textos-del-mes-de-la-retencion';

/** En qué mes se resta el IVA de la constancia: lo dice, o lo pregunta si hay más de una salida (LV-9). */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeConstancia>({ required: true });

const nombre = useId();
const pregunta = computed(() => preguntaDelMes(edicion.value));
const otroMes = computed(() => edicion.value.eleccion === 'otro');
const meses = computed(() =>
  sinMesesAnterioresALaFactura(
    opcionesDePeriodo(new Date(), edicion.value.periodo),
    primerMesPosible(edicion.value) || null,
  ),
);
const escoger = (eleccion: EleccionDelMes | null): void => {
  edicion.value = conEleccion(edicion.value, eleccion);
};
/** El selector de «otro mes» vuelve a pasar por la elección: puede cambiar el motivo que se sugiere. */
const escogerMes = (periodo: string): void => {
  edicion.value = conEleccion({ ...edicion.value, periodo }, 'otro');
};
</script>

<template>
  <p v-if="!pregunta" class="text-sm text-tierra-600 dark:text-tierra-300">{{ textos.sinFecha }}</p>
  <fieldset v-else class="space-y-2">
    <legend class="sr-only">{{ textos.leyenda }}</legend>
    <p
      class="text-sm"
      :class="
        edicion.declarado
          ? 'rounded-lg bg-trigo-300/40 p-3 font-medium text-tierra-900 dark:bg-trigo-500/20 dark:text-trigo-300'
          : 'text-tierra-700 dark:text-tierra-200'
      "
      role="status"
    >
      {{ pregunta.texto }}
    </p>

    <label
      v-for="opcion in pregunta.opciones"
      :key="opcion.valor"
      class="flex gap-3 rounded-lg p-3 text-sm ring-1 ring-tierra-200 has-checked:bg-campo-50 has-checked:ring-campo-600 has-disabled:text-tierra-500 dark:ring-tierra-700 dark:has-checked:bg-tierra-800"
    >
      <input
        type="radio"
        class="mt-0.5 size-4 shrink-0"
        :name="nombre"
        :value="opcion.valor"
        :checked="pregunta.marcada === opcion.valor"
        :disabled="opcion.deshabilitada"
        @change="escoger(opcion.valor)"
      />
      <span class="min-w-0 break-words">{{ opcion.texto }}</span>
    </label>
    <p v-if="errores.mesElegido" class="text-sm font-medium text-red-700 dark:text-red-400" role="alert">
      {{ errores.mesElegido }}
    </p>

    <div class="flex flex-wrap gap-2">
      <BotonBase v-if="!otroMes" variante="fantasma" pequeno @click="escoger('otro')">{{
        textos.elegirOtro
      }}</BotonBase>
      <BotonBase v-else variante="fantasma" pequeno @click="escoger(null)">{{ textos.volver }}</BotonBase>
      <BotonBase v-if="pregunta.hayBloqueados" variante="fantasma" pequeno @click="edicion.declarado = null">
        {{ textos.yaReabri }}
      </BotonBase>
    </div>
    <CampoSelector
      v-if="otroMes"
      :model-value="edicion.periodo"
      :etiqueta="textos.mes"
      requerido
      :opciones="[{ valor: '', texto: textos.escoja }, ...meses]"
      :error="errores.periodoDeAplicacion"
      @update:model-value="escogerMes(String($event))"
    />
    <p v-if="otroMes && pregunta.bloqueo" class="text-sm font-medium text-red-700 dark:text-red-400" role="alert">
      {{ pregunta.bloqueo }}
    </p>

    <ul v-if="pregunta.notas.length" class="space-y-1 text-xs text-tierra-600 dark:text-tierra-300" role="status">
      <li v-for="nota in pregunta.notas" :key="nota">{{ nota }}</li>
    </ul>
    <CampoTexto
      v-if="pregunta.motivo.visible"
      v-model="edicion.motivoDelPeriodo"
      :etiqueta="textos.motivo"
      :requerido="pregunta.motivo.obligatorio"
      multilinea
      contar
      :longitud-maxima="MAXIMO_DEL_MOTIVO_DEL_PERIODO"
      :error="errores.motivoDelPeriodo"
    />
  </fieldset>
</template>
