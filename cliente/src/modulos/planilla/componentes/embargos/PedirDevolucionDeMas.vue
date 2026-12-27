<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  cuentasDe,
  NOMBRES_DE_CAUSA,
  periodoDe,
  pideLevantamiento,
  type GrupoDeCausa,
} from '../../composables/embargos/retenido-de-mas';
import type { usarRetenidoDeMas } from '../../composables/embargos/usar-retenido-de-mas';

/** Lo devolvible de una causa: se revisa período por período y se pide de una vez. El monto no se escribe. */
const props = defineProps<{ grupo: GrupoDeCausa; pantalla: ReturnType<typeof usarRetenidoDeMas> }>();
const { edicion, errores, enviando, levantamientos } = props.pantalla;
const abierto = computed(() => edicion.value?.causa === props.grupo.causa);
</script>

<template>
  <div class="space-y-2 rounded-xl border border-tierra-200 p-3 dark:border-tierra-700">
    <p class="font-semibold">Le toca al trabajador: {{ formatearMonto(grupo.total) }}</p>
    <p>{{ NOMBRES_DE_CAUSA[grupo.causa] }}</p>
    <ul class="space-y-1">
      <li v-for="linea in grupo.lineas" :key="linea.lineaId">
        {{ periodoDe(linea) }}: {{ cuentasDe(linea) }} Se le devuelven
        <span class="font-semibold tabular-nums">{{ formatearMonto(linea.devolvible) }}</span
        >.
      </li>
    </ul>
    <form v-if="abierto && edicion" class="space-y-3" @submit.prevent="pantalla.solicitar(grupo)">
      <CampoSelector
        v-if="pideLevantamiento(grupo.causa)"
        v-model="edicion.resolucionId"
        etiqueta="Levantamiento del juzgado"
        requerido
        texto-vacio="Elija el levantamiento"
        :opciones="levantamientos"
        :error="errores.resolucionId"
      />
      <CampoTexto
        v-model="edicion.documentoDeRespaldo"
        etiqueta="Papel que demuestra el error"
        requerido
        :longitud-maxima="150"
        ayuda="Por ejemplo: «Oficio 123 del juzgado»."
        :error="errores.documentoDeRespaldo"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Qué pasó"
        requerido
        multilinea
        :longitud-maxima="300"
        :error="errores.motivo"
      />
      <div class="flex flex-wrap justify-end gap-2">
        <BotonBase variante="secundario" @click="pantalla.cancelar">Cancelar</BotonBase>
        <BotonBase tipo="submit" :cargando="enviando">Revisar y pedir</BotonBase>
      </div>
    </form>
    <BotonBase v-else variante="secundario" @click="pantalla.empezar(grupo, levantamientos)">
      Pedir que se devuelvan {{ formatearMonto(grupo.total) }}
    </BotonBase>
  </div>
</template>
