<script setup lang="ts">
import type { OpcionesDelPago } from '../../composables/pagos/usar-opciones-de-pago';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { EdicionDelDinero, EdicionDePago } from '../../composables/pagos/edicion-de-pago';
import type { DatosDeLaFactura } from '../../composables/pagos/datos-de-la-factura';
import { TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';
import CamposDelPago from './CamposDelPago.vue';
import OpcionesDeRadio from './OpcionesDeRadio.vue';
import PreguntaDelDinero from './PreguntaDelDinero.vue';

/** Dentro del registro: «¿Ya se pagó?» o, en una nota de crédito de algo pagado, qué pasó con el dinero. */
defineProps<{
  esNota: boolean;
  preguntaElDinero: boolean;
  opciones: OpcionesDelPago;
  factura?: DatosDeLaFactura;
  errores: Record<string, string>;
}>();
const pago = defineModel<EdicionDePago>('pago', { required: true });
const dinero = defineModel<EdicionDelDinero>('dinero', { required: true });
const respuestas = [
  { valor: 'pagada' as const, texto: textos.yaSePago },
  { valor: 'pendiente' as const, texto: textos.todaviaNo, ayuda: textos.todaviaNoAyuda },
];
</script>

<template>
  <TarjetaBase v-if="!esNota || preguntaElDinero">
    <PreguntaDelDinero v-if="esNota" v-model="dinero" :opciones="opciones" :errores="errores" />
    <div v-else class="space-y-4">
      <h2 class="font-semibold" aria-hidden="true">{{ textos.tarjeta }}</h2>
      <OpcionesDeRadio
        v-model="pago.situacion"
        columnas
        sin-leyenda-visible
        :etiqueta="textos.tarjeta"
        :opciones="respuestas"
        :error="errores.pago"
      />
      <CamposDelPago
        v-if="pago.situacion === 'pagada'"
        v-model="pago"
        :opciones="opciones"
        :factura="factura"
        :errores="errores"
      />
    </div>
  </TarjetaBase>
</template>
