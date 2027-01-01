<script setup lang="ts">
import { computed } from 'vue';
import type { EdicionDePago } from '../../composables/pagos/edicion-de-pago';
import type { OpcionesDelPago } from '../../composables/pagos/usar-opciones-de-pago';
import type { MedioDelTercero } from '../../servicios/pagos.api';
import { TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';
import MovimientoDelBanco from './MovimientoDelBanco.vue';
import OpcionesDeRadio from './OpcionesDeRadio.vue';

/** Lo que pide la forma escogida: el movimiento del banco, cómo puso el dinero el dueño o el aviso. */
const props = defineProps<{
  opciones: OpcionesDelPago;
  conBancos: boolean;
  conContabilidad: boolean;
  devolucion?: boolean;
  aclarar?: boolean;
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDePago>({ required: true });
const pideElMedio = computed(() => !!props.errores.medioDelTercero || edicion.value.medioDelTercero !== null);
const medios: { valor: MedioDelTercero; texto: string }[] = [
  { valor: 'banco', texto: textos.medioBanco },
  { valor: 'efectivo', texto: textos.medioEfectivo },
];
</script>

<template>
  <MovimientoDelBanco
    v-if="edicion.forma === 'banco' && conBancos"
    v-model="edicion.movimientoBancarioId"
    :opciones="opciones"
    :devolucion="devolucion"
    :aclarar="aclarar"
    :error="errores.movimientoBancarioId"
  />
  <p
    v-else-if="edicion.forma === 'banco' && conContabilidad"
    class="rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
    role="note"
  >
    {{ textos.sinPartidaAMano }}
  </p>
  <OpcionesDeRadio
    v-if="edicion.forma === 'propietario' && pideElMedio"
    v-model="edicion.medioDelTercero"
    columnas
    :etiqueta="textos.medio"
    :opciones="medios"
    :error="errores.medioDelTercero"
  />
</template>
