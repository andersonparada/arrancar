<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import {
  botonDeRecargo,
  DONDE_SE_CORRIGE,
  etiquetaDeHoras,
  personasDe,
  SE_PAGA_CUANDO_PASE,
} from '../../composables/dias-en-descanso/dias-en-descanso';
import { usarArregloEnDescanso } from '../../composables/dias-en-descanso/usar-arreglo-en-descanso';
import type { FechaEnDescanso } from '../../servicios/revision.api';

const props = defineProps<{ planillaId: string; fecha: FechaEnDescanso }>();
const emitir = defineEmits<{ cambio: [] }>();
const { edicion, enviando, resolver } = usarArregloEnDescanso(
  props.planillaId,
  () => props.fecha,
  () => emitir('cambio'),
);
const aPagar = computed(() => personasDe(props.fecha, edicion.value, 'pagar_con_recargo').length);
</script>

<template>
  <fieldset class="space-y-2 rounded-xl bg-white p-3 dark:bg-tierra-800">
    <legend class="font-medium">
      {{ formatearFecha(fecha.fecha) }} · {{ fecha.esAsueto ? 'Asueto' : 'Día de descanso' }}
    </legend>
    <div v-for="persona in fecha.personas" :key="persona.trabajadorId" class="flex flex-wrap items-center gap-2">
      <label class="flex min-h-10 flex-1 items-center gap-2">
        <input v-model="edicion.elegidas" type="checkbox" :value="persona.trabajadorId" class="size-4" />
        {{ persona.nombre }}<span v-if="persona.medioAsueto"> (medio asueto: solo la tarde)</span>
      </label>
      <p v-if="persona.seCorrigeEn" class="w-full">{{ DONDE_SE_CORRIGE[persona.seCorrigeEn] }}</p>
      <CampoTexto
        v-else
        v-model="edicion.horas[persona.trabajadorId]"
        :etiqueta="etiquetaDeHoras(persona)"
        tipo="number"
        class="w-32"
      />
    </div>
    <CampoTexto v-model="edicion.motivo" etiqueta="Motivo" :longitud-maxima="300" />
    <p v-if="fecha.todaviaNoLlega">{{ SE_PAGA_CUANDO_PASE }}</p>
    <div class="flex flex-wrap gap-2">
      <BotonBase
        v-if="!fecha.todaviaNoLlega"
        :cargando="enviando"
        :deshabilitado="!aPagar"
        @click="resolver('pagar_con_recargo')"
      >
        {{ botonDeRecargo(aPagar) }}
      </BotonBase>
      <BotonBase variante="secundario" :deshabilitado="enviando || !aPagar" @click="resolver('no_trabajo')">
        No trabajó
      </BotonBase>
    </div>
    <div v-if="!fecha.esAsueto" class="flex flex-wrap items-end gap-2">
      <CampoTexto v-model="edicion.otroDia" etiqueta="Descansó otro día de esa semana" tipo="date" />
      <BotonBase
        variante="secundario"
        :deshabilitado="enviando || !edicion.otroDia || !edicion.elegidas.length"
        @click="resolver('descanso_otro_dia')"
      >
        Descansó ese día
      </BotonBase>
    </div>
  </fieldset>
</template>
