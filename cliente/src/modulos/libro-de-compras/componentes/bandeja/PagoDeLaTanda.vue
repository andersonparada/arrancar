<script setup lang="ts">
import { computed } from 'vue';
import { fechaDelGuardadoDeLaTanda } from '../../composables/bandeja/datos-de-completar';
import type { DteRecibido } from '../../servicios/dte-recibidos.api';
import type { EdicionDePago } from '../../composables/pagos/edicion-de-pago';
import { usarOpcionesDePago } from '../../composables/pagos/usar-opciones-de-pago';
import { TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';
import CamposDelPago from '../pagos/CamposDelPago.vue';
import OpcionesDeRadio from '../pagos/OpcionesDeRadio.vue';

/** «¿Ya se pagó?» en «Completar»: una vez para las marcadas; cada fila se puede cambiar después. */
const props = defineProps<{ filas: DteRecibido[]; cantidad: number; errores: Record<string, string> }>();
const pago = defineModel<EdicionDePago>({ required: true });
/** Con varias filas el movimiento se escoge después, factura por factura. */
function proveedorDeLaUnica(): string | null {
  const [unica, ...otras] = props.filas;
  if (!unica || otras.length) return null;
  return unica.borrador.proveedorId ?? unica.propuesta?.proveedorId ?? null;
}
const opciones = usarOpcionesDePago(true, {
  sentido: 'pago',
  fecha: () => fechaDelGuardadoDeLaTanda(pago.value.fecha, props.filas),
  proveedorId: () => proveedorDeLaUnica(),
});
const respuestas = [
  { valor: 'pagada' as const, texto: textos.yaSePago },
  { valor: 'pendiente' as const, texto: textos.todaviaNo, ayuda: textos.todaviaNoAyuda },
];
const enTanda = computed(() => props.cantidad > 1);
</script>

<template>
  <div class="space-y-3">
    <OpcionesDeRadio v-model="pago.situacion" columnas :etiqueta="textos.tarjeta" :opciones="respuestas" />
    <p v-if="enTanda" class="text-sm text-tierra-600 dark:text-tierra-300">{{ textos.tanda }}</p>
    <CamposDelPago
      v-if="pago.situacion === 'pagada'"
      v-model="pago"
      :opciones="opciones"
      :errores="errores"
      :en-tanda="enTanda"
    />
  </div>
</template>
