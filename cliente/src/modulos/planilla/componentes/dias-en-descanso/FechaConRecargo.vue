<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { DONDE_SE_CORRIGE, seVuelvenComunes } from '../../composables/dias-en-descanso/dias-en-descanso';
import { usarVueltaADiaComun } from '../../composables/dias-en-descanso/usar-arreglo-en-descanso';
import type { FechaConRecargos } from '../../servicios/revision.api';

const props = defineProps<{ planillaId: string; fecha: FechaConRecargos; puede: boolean }>();
const emitir = defineEmits<{ cambio: [] }>();
const { enviando, volver } = usarVueltaADiaComun(
  props.planillaId,
  () => props.fecha,
  () => emitir('cambio'),
);
const cuantas = computed(() => seVuelvenComunes(props.fecha).length);
</script>

<template>
  <div class="space-y-2 rounded-xl bg-white p-3 dark:bg-tierra-800">
    <p class="font-medium">{{ formatearFecha(fecha.fecha) }}</p>
    <ul class="space-y-1">
      <li v-for="persona in fecha.personas" :key="persona.trabajadorId">
        {{ persona.nombre }}: {{ persona.horas }} horas con recargo
        <span v-if="persona.seCorrigeEn" class="block">{{ DONDE_SE_CORRIGE[persona.seCorrigeEn] }}</span>
      </li>
    </ul>
    <BotonBase v-if="puede && cuantas" :cargando="enviando" @click="volver">
      {{ cuantas === 1 ? 'Volver día común' : `Volver día común a las ${cuantas}` }}
    </BotonBase>
  </div>
</template>
