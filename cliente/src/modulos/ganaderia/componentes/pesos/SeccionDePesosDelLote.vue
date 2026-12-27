<script setup lang="ts">
import { reactive } from 'vue';
import { cabezasPropuestas } from '../../composables/pesos/edicion-de-pesaje-de-lote';
import { usarPesosDelLote } from '../../composables/pesos/usar-pesos-del-lote';
import PesosDelLote from './PesosDelLote.vue';
import VentanaDePesajeDeLote from './VentanaDePesajeDeLote.vue';

/** Los pesos del lote en su ficha: avance del plan, gráfica, pesajes y la ventana de pesar el lote. */
const props = defineProps<{ loteId: string; cabezas: number; porCabezas: boolean }>();
const p = usarPesosDelLote(props.loteId);
const ventana = reactive(p.ventana);
</script>

<template>
  <PesosDelLote
    :historial="p.historial.value"
    :unidad="p.unidad.unidad.value"
    :mostrar="p.unidad.mostrar"
    @pesar="ventana.abrir(cabezasPropuestas(cabezas, porCabezas))"
    @corregir="(pesaje) => ventana.abrir(cabezas, pesaje)"
    @eliminar="p.eliminar"
  />
  <VentanaDePesajeDeLote
    v-model="ventana.edicion"
    :errores="ventana.errores"
    :enviando="ventana.enviando"
    :unidad="p.unidad.unidad.value"
    :cabezas-del-lote="cabezas"
    @cerrar="ventana.edicion.abierta = false"
    @guardar="ventana.guardar"
  />
</template>
