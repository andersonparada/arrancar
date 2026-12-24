<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { EdicionDePago, ResumenDelPago } from '../../composables/pagos-en-caja/edicion-de-pago';
import type { ClaseDeRecibo } from '../../servicios/tipos-de-pagos-en-caja';
import ClaseDelSobrante from '../compartido/ClaseDelSobrante.vue';
import AnticipoDelCobro from '../cobros/AnticipoDelCobro.vue';

/** Lo que se pregunta cuando sobra dinero: en qué recibo queda y, si no abona nada, los datos del anticipo. */
defineProps<{ resumen: ResumenDelPago; sugerida: ClaseDeRecibo | null; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDePago>({ required: true });
</script>

<template>
  <TarjetaBase v-if="resumen.pideClaseDelSaldo">
    <ClaseDelSobrante v-model="edicion.claseDelSaldo" :sugerida="sugerida" :error="errores.claseDelSaldoAFavor" />
  </TarjetaBase>
  <AnticipoDelCobro v-if="resumen.esAnticipo" v-model="edicion" :errores="errores" />
</template>
