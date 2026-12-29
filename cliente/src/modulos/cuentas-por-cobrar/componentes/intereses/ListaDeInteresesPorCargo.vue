<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { AVISO_SIN_FACTURA, textoDelSugerido } from '../../composables/intereses/edicion-de-intereses';
import type { InteresDeCargo } from '../../servicios/tipos-de-intereses';

/** Cada documento vencido con su interés estimado: tasa, días, base y lo que ya se cobró o perdonó. */
defineProps<{ cargos: InteresDeCargo[]; puedeCondonar: boolean; conSugerencia: boolean }>();
const emit = defineEmits<{ condonar: [cargo: InteresDeCargo] }>();
</script>

<template>
  <ul class="grid gap-3 lg:grid-cols-2">
    <li v-for="cargo in cargos" :key="cargo.cargoId">
      <TarjetaBase class="space-y-2 text-sm">
        <div class="flex justify-between gap-3">
          <p class="font-semibold">{{ cargo.documento }}</p>
          <p class="font-semibold">{{ formatearMonto(cargo.pendiente) }} estimado</p>
        </div>
        <p>
          Venció el {{ formatearFecha(cargo.vencimiento) }}. {{ cargo.dias }} días al {{ cargo.tasaAnual }} % anual
          sobre {{ formatearMonto(cargo.capitalPendiente) }} de capital (de {{ formatearMonto(cargo.capital) }}).
        </p>
        <p>
          Interés calculado {{ formatearMonto(cargo.interes) }} (IVA incluido {{ formatearMonto(cargo.iva) }}), cobrado
          {{ formatearMonto(cargo.documentado) }}, condonado {{ formatearMonto(cargo.condonado) }}.
        </p>
        <p v-if="cargo.topado" class="text-trigo-700 dark:text-trigo-300">Llegó al tope: no pasa del capital.</p>
        <p v-if="cargo.deMas !== '0.00'" class="font-medium text-red-700 dark:text-red-400">
          Se cobró de más {{ formatearMonto(cargo.deMas) }}: revise el documento (nota de crédito o devolución).
        </p>
        <p v-if="(conSugerencia || cargo.deControl) && cargo.pendiente !== '0.00'">
          Para cobrarlo corresponde {{ textoDelSugerido(cargo.documentoSugerido) }}.
        </p>
        <p v-if="cargo.deControl && cargo.pendiente !== '0.00'">{{ AVISO_SIN_FACTURA }}</p>
        <BotonBase
          v-if="puedeCondonar && cargo.pendiente !== '0.00'"
          variante="secundario"
          @click="emit('condonar', cargo)"
        >
          Condonar
        </BotonBase>
      </TarjetaBase>
    </li>
  </ul>
</template>
