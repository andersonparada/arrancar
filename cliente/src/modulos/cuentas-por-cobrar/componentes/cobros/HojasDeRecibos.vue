<script setup lang="ts">
import type { ReciboDeCobro } from '../../servicios/tipos-de-cobros';
import HojaDelRecibo from './HojaDelRecibo.vue';

/** Cada recibo con su original para el cliente y su copia para la empresa. */
defineProps<{
  recibos: ReciboDeCobro[];
  empresa: { nombre: string; nit: string | null } | null;
  reimpresion: boolean;
}>();
const hojas = ['ORIGINAL: CLIENTE', 'COPIA: EMPRESA'];
</script>

<template>
  <div class="space-y-6 print:space-y-0">
    <template v-for="recibo in recibos" :key="recibo.cobroId">
      <HojaDelRecibo
        v-for="hoja in hojas"
        :key="hoja"
        :recibo="recibo"
        :empresa="empresa"
        :rotulo="hoja"
        :reimpresion="reimpresion"
        class="print:break-after-page print:last:break-after-auto"
      />
    </template>
  </div>
</template>
