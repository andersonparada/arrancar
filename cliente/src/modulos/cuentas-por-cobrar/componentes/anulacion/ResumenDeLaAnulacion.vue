<script setup lang="ts">
import { computed } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { destinoDeLosPagos } from '../../composables/anulacion-de-venta';
import {
  resumenDeLaAnulacion,
  type ModoDeAnulacion,
} from '../../composables/factura-electronica/anulacion-certificada';
import { nombreDeLaVenta } from '../../composables/venta-con-factura/detalles-de-factura';
import type { DatosParaAnularVenta, Venta } from '../../servicios/ventas.api';

/** Lo que va a pasar al anular, y por qué no se puede, antes de escribir el motivo y las credenciales. */
const props = defineProps<{
  venta: Venta;
  previos: DatosParaAnularVenta | null;
  razon: string | null;
  modo: ModoDeAnulacion;
}>();
const conFactura = computed(() => !!props.venta.factura && !props.venta.facturaElectronica);
const pasos = computed(() =>
  props.modo === 'directa' ? [] : resumenDeLaAnulacion(props.venta.facturaElectronica!, props.modo),
);
</script>

<template>
  <div class="space-y-3">
    <p class="rounded-lg bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-200" role="note">
      <template v-if="modo === 'terminar'">Se terminará de anular </template>
      <template v-else>Se anulará </template>
      <strong>{{ nombreDeLaVenta(venta) }}</strong> por
      <strong class="tabular-nums">{{ formatearMonto(venta.total) }}</strong
      >. <template v-if="conFactura">Deja también de estar anotada para el IVA</template>
      <template v-else>Conserva su número</template
      ><template v-if="venta.clienteId">, se anulan su deuda y sus recibos</template> y no se puede deshacer.
    </p>
    <ul v-if="pasos.length" class="list-disc space-y-1 pl-5 text-sm">
      <li v-for="paso in pasos" :key="paso">{{ paso }}</li>
    </ul>
    <p v-if="venta.facturaElectronica && modo === 'directa'" class="text-sm font-medium">
      Su factura no ha salido y ya no se pedirá. Para anularla debe haber vuelto toda la mercadería.
    </p>
    <p v-if="!previos" role="status" class="text-sm">Revisando la venta…</p>
    <p v-else-if="razon" role="alert" class="text-sm text-red-700 dark:text-red-400">{{ razon }}</p>
    <template v-else>
      <p v-for="aviso in previos.certificada?.avisos" :key="aviso" role="note" class="text-sm font-medium">
        {{ aviso }}
      </p>
      <div v-if="!previos.esDirecta && previos.pagos.length > 0" class="text-sm">
        <p v-if="modo === 'pedir'">Cuando la SAT confirme:</p>
        <ul class="list-disc pl-5">
          <li v-for="frase in destinoDeLosPagos(previos)" :key="frase">{{ frase }}</li>
        </ul>
      </div>
    </template>
  </div>
</template>
