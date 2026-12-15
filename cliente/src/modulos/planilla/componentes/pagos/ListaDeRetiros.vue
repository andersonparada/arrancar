<script setup lang="ts">
import { HandCoins } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDeLaTarjetaDeRetiro, numeroDelRetiro } from '../../composables/pagos/detalles-de-pago';
import { NOMBRES_DE_ESTADO_DE_RETIRO } from '../../composables/pagos/textos-de-pagos';
import type { Retiro } from '../../servicios/pagos.tipos';

/** Las tarjetas de los retiros de efectivo; cada una lleva a su ficha. */
defineProps<{ retiros: Retiro[]; hayFiltro: boolean }>();
</script>

<template>
  <EstadoVacio
    v-if="!retiros.length"
    :icono="HandCoins"
    :titulo="hayFiltro ? 'Ningún retiro coincide' : 'Todavía no hay retiros'"
    :descripcion="
      hayFiltro
        ? 'Pruebe con otro estado.'
        : 'Un retiro es el efectivo que se saca del banco para pagar jornales; después se reparte entre los recibos.'
    "
  />
  <ul v-else class="grid gap-3 md:grid-cols-2" aria-live="polite">
    <li v-for="retiro in retiros" :key="retiro.id">
      <TarjetaDeRegistro
        :titulo="`Retiro ${numeroDelRetiro(retiro)}`"
        :detalles="detallesDeLaTarjetaDeRetiro(retiro)"
        permiso="planilla.pagos.ver"
        :insignia="NOMBRES_DE_ESTADO_DE_RETIRO[retiro.estado]"
        :destino="{ name: 'planilla.retiros.ficha', params: { retiroId: retiro.id } }"
      />
    </li>
  </ul>
</template>
