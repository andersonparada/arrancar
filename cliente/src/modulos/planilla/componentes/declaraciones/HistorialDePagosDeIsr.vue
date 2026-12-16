<script setup lang="ts">
import { Landmark } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDelPagoDeIsr, tituloDeLaDeclaracion } from '../../composables/declaraciones/detalles-de-declaracion';
import { NOMBRES_DE_ESTADO_DE_PAGO_DE_ISR } from '../../composables/declaraciones/textos-de-declaraciones';
import type { PagoDeIsr } from '../../servicios/declaraciones.tipos';

/** Los pagos de ISR que ya se hicieron a la SAT, vigentes y anulados; el más reciente primero. */
defineProps<{ pagos: PagoDeIsr[] }>();
const emit = defineEmits<{ ver: [mes: string] }>();
</script>

<template>
  <EstadoVacio
    v-if="!pagos.length"
    :icono="Landmark"
    titulo="Todavía no se ha pagado ISR"
    descripcion="Los pagos que haga a la SAT desde aquí quedarán en esta lista."
  />
  <ul v-else class="grid gap-3 md:grid-cols-2">
    <li v-for="pago in pagos" :key="pago.id" class="space-y-1">
      <TarjetaDeRegistro
        :titulo="tituloDeLaDeclaracion(pago.mes)"
        :detalles="detallesDelPagoDeIsr(pago)"
        permiso="planilla.declaraciones.ver"
        :insignia="NOMBRES_DE_ESTADO_DE_PAGO_DE_ISR[pago.estado]"
        solo-lectura
      />
      <button type="button" class="text-sm font-medium underline" @click="emit('ver', pago.mes)">
        Ver este mes arriba
      </button>
    </li>
  </ul>
</template>
