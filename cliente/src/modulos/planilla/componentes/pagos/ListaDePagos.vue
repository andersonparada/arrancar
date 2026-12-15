<script setup lang="ts">
import { Banknote } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDeLaTarjetaDePago, numeroDelPago } from '../../composables/pagos/detalles-de-pago';
import { NOMBRES_DE_ESTADO_DE_PAGO } from '../../composables/pagos/textos-de-pagos';
import type { Pago } from '../../servicios/pagos.tipos';

/** Las tarjetas de los pagos; cada una lleva a su ficha. */
defineProps<{ pagos: Pago[]; hayFiltro: boolean }>();
</script>

<template>
  <EstadoVacio
    v-if="!pagos.length"
    :icono="Banknote"
    :titulo="hayFiltro ? 'Ningún pago coincide' : 'Todavía no hay pagos'"
    :descripcion="
      hayFiltro ? 'Pruebe con otro estado.' : 'Los pagos se hacen desde la ficha de una planilla aprobada, con «Pagar».'
    "
  />
  <ul v-else class="grid gap-3 md:grid-cols-2" aria-live="polite">
    <li v-for="pago in pagos" :key="pago.id">
      <TarjetaDeRegistro
        :titulo="`Pago ${numeroDelPago(pago)}`"
        :detalles="detallesDeLaTarjetaDePago(pago)"
        permiso="planilla.pagos.ver"
        :insignia="NOMBRES_DE_ESTADO_DE_PAGO[pago.estado]"
        :destino="{ name: 'planilla.pagos.ficha', params: { pagoId: pago.id } }"
      />
    </li>
  </ul>
</template>
