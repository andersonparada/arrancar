<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { LineaEnFormulario } from '../composables/edicion-de-partida';
import type { OpcionDeSelector } from '../composables/opciones-de-partida';
import FilaDeLinea from './FilaDeLinea.vue';

/** Las líneas de la partida; «Agregar línea» trae ya el monto que falta para cuadrar. */
defineProps<{
  cuentas: OpcionDeSelector[];
  terceros: OpcionDeSelector[];
  conTerceros: boolean;
  centros: OpcionDeSelector[];
  conCentros: boolean;
  pideCentro: (cuentaId: string | null) => boolean;
  pideTercero: (cuentaId: string | null) => boolean;
  errores: string[];
}>();
const emit = defineEmits<{ agregar: []; quitar: [clave: string] }>();
const lineas = defineModel<LineaEnFormulario[]>({ required: true });
</script>

<template>
  <section aria-labelledby="titulo-de-lineas" class="space-y-3">
    <h2 id="titulo-de-lineas" class="text-lg font-semibold">Líneas</h2>
    <ul
      v-if="errores.length"
      class="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-300"
      role="alert"
    >
      <li v-for="(mensaje, orden) in errores" :key="`${orden}-${mensaje}`">{{ mensaje }}</li>
    </ul>
    <ol class="space-y-3">
      <FilaDeLinea
        v-for="(linea, indice) in lineas"
        :key="linea.clave"
        v-model="lineas[indice]!"
        :numero="indice + 1"
        :cuentas="cuentas"
        :terceros="terceros"
        :con-terceros="conTerceros"
        :pide-tercero="pideTercero(linea.cuentaId)"
        :centros="centros"
        :con-centros="conCentros"
        :pide-centro="pideCentro(linea.cuentaId)"
        :puede-quitar="lineas.length > 2"
        @quitar="emit('quitar', linea.clave)"
      />
    </ol>
    <BotonBase variante="secundario" :icono="Plus" @click="emit('agregar')">Agregar línea</BotonBase>
  </section>
</template>
