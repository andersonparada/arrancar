<script setup lang="ts">
import type { OpcionesDelPago } from '../../composables/pagos/usar-opciones-de-pago';
import type { EdicionDelDinero } from '../../composables/pagos/edicion-de-pago';
import { TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';
import CamposDelPago from './CamposDelPago.vue';
import OpcionesDeRadio from './OpcionesDeRadio.vue';

/** «¿Qué pasó con ese dinero?», al anular una factura pagada o al recibir su nota de crédito. */
defineProps<{ opciones: OpcionesDelPago; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDelDinero>({ required: true });
const respuestas = [
  { valor: 'devuelto' as const, texto: textos.devuelto },
  { valor: 'pendiente' as const, texto: textos.pendiente },
  { valor: 'nunca_se_pago' as const, texto: textos.nuncaSePago },
];
</script>

<template>
  <div class="space-y-4">
    <OpcionesDeRadio
      v-model="edicion.respuesta"
      :etiqueta="textos.dinero"
      :opciones="respuestas"
      :error="errores.dinero"
    />
    <CamposDelPago
      v-if="edicion.respuesta === 'devuelto'"
      v-model="edicion.devolucion"
      devolucion
      :opciones="opciones"
      :errores="errores"
    />
  </div>
</template>
