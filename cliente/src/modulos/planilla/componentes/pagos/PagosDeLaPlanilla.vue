<script setup lang="ts">
import { Banknote, HandCoins } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDeLaTarjetaDePago, numeroDelPago } from '../../composables/pagos/detalles-de-pago';
import { NOMBRES_DE_ESTADO_DE_PAGO } from '../../composables/pagos/textos-de-pagos';
import type { Pago } from '../../servicios/pagos.tipos';

/** Los pagos de una planilla aprobada y cuántos recibos faltan por pagar, con el atajo para pagarlos. */
defineProps<{ planillaId: string; pagos: Pago[]; porPagar: number; puedePagar: boolean }>();
</script>

<template>
  <div class="space-y-3">
    <p v-if="porPagar" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
      {{ porPagar === 1 ? 'Falta pagar 1 recibo.' : `Faltan por pagar ${porPagar} recibos.` }}
      <RouterLink
        v-if="puedePagar"
        :to="{ name: 'planilla.planillas.pagar', params: { planillaId } }"
        class="ml-1 inline-flex items-center gap-1 font-medium underline"
      >
        <HandCoins class="size-4" aria-hidden="true" />Pagar ahora
      </RouterLink>
    </p>
    <EstadoVacio
      v-if="!pagos.length"
      :icono="Banknote"
      titulo="Todavía no hay pagos"
      :descripcion="
        puedePagar
          ? 'Use «Pagar ahora»: elija los recibos y cómo se pagan (transferencia, cheques o efectivo).'
          : 'Cuando se pague esta planilla, cada pago aparecerá aquí.'
      "
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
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
  </div>
</template>
