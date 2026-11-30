<script setup lang="ts">
import { computed } from 'vue';
import { formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import { ORIGENES_DEL_COSTO_FISCAL } from '../../composables/bajas/edicion-de-baja';
import type { Baja } from '../../servicios/bajas.api';

/** La parte del acta de una venta: comprador, factura, precio y resultado contable y fiscal de todo el acto. */
const props = defineProps<{ baja: Baja }>();
const origen = computed(() =>
  props.baja.acto.origenDelCostoFiscal ? ORIGENES_DEL_COSTO_FISCAL[props.baja.acto.origenDelCostoFiscal] : null,
);
const factura = computed(() =>
  [props.baja.acto.serieFel, props.baja.acto.numeroFel].filter((parte) => parte !== null && parte !== '').join(' - '),
);
</script>

<template>
  <section aria-label="Venta" class="space-y-2 border-t border-tierra-300 pt-3 text-sm">
    <h3 class="font-semibold">Venta</h3>
    <dl class="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
      <div>
        <dt class="text-xs text-tierra-500">Comprador</dt>
        <dd>{{ formatearTexto(baja.acto.comprador) }} · NIT {{ formatearTexto(baja.acto.nitDelComprador) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Factura (FEL)</dt>
        <dd class="break-all">{{ factura }}</dd>
        <dd class="break-all text-xs text-tierra-500">{{ formatearTexto(baja.acto.autorizacionFel) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Precio sin IVA</dt>
        <dd class="tabular-nums">{{ formatearMonto(baja.acto.precio ?? '0') }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">IVA</dt>
        <dd class="tabular-nums">{{ formatearMonto(baja.acto.iva ?? '0') }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Resultado contable</dt>
        <dd class="tabular-nums">{{ formatearMonto(baja.acto.resultadoContable ?? '0') }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Resultado fiscal</dt>
        <dd class="tabular-nums">{{ formatearMonto(baja.acto.resultadoFiscal ?? '0') }}</dd>
      </div>
      <div class="sm:col-span-2">
        <dt class="text-xs text-tierra-500">Costo fiscal</dt>
        <dd>
          <span class="tabular-nums">{{ formatearMonto(baja.acto.costoFiscal) }}</span>
          <template v-if="origen"> · {{ origen }}</template>
          <template v-if="baja.acto.motivoDelCostoFiscal"> · «{{ baja.acto.motivoDelCostoFiscal }}»</template>
        </dd>
      </div>
    </dl>
  </section>
</template>
