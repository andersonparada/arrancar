<script setup lang="ts">
import { computed, reactive } from 'vue';
import { Ban } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { efectoDeAnular } from '../../composables/pagos-en-caja/anulacion-de-recibo';
import { usarAnulacionDeRecibo } from '../../composables/pagos-en-caja/usar-anulacion-de-recibo';
import VentanaDeAnulacionDeRecibo from './VentanaDeAnulacionDeRecibo.vue';

/** El botón de anular un pago y su ventana; si no se puede, dice por qué. */
const props = defineProps<{ cobroId: string; recibos: number }>();
const emit = defineEmits<{ anulado: [] }>();
const anulacion = reactive(usarAnulacionDeRecibo(props.cobroId, () => emit('anulado')));
const efecto = computed(() =>
  anulacion.datos
    ? efectoDeAnular(anulacion.datos, { recibos: props.recibos, monto: formatearMonto(anulacion.datos.monto) })
    : '',
);
</script>

<template>
  <div v-if="anulacion.datos" class="print:hidden">
    <p v-if="anulacion.razon" class="text-sm text-tierra-600 dark:text-tierra-300">{{ anulacion.razon }}</p>
    <BotonBase v-else variante="peligro" :icono="Ban" @click="anulacion.abierta = true">Anular el pago</BotonBase>
    <VentanaDeAnulacionDeRecibo
      :abierta="anulacion.abierta"
      :efecto="efecto"
      :pide-referencia="anulacion.datos.turnoCerrado && anulacion.datos.salidas.some((s) => !s.esEfectivo)"
      :responsable="anulacion.datos.responsable?.nombre ?? null"
      :enviando="anulacion.anulando"
      :errores="anulacion.errores"
      @anular="anulacion.anular"
      @cerrar="anulacion.abierta = false"
    />
  </div>
</template>
