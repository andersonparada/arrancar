<script setup lang="ts">
import { computed } from 'vue';
import { CloudOff, DoorClosed, Store } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';

/**
 * Lo que se ve cuando todavía no se puede vender, con qué hacer: cargando, falló la carga, la persona no tiene caja o
 * forma, o la caja no tiene turno abierto.
 */
const props = defineProps<{
  cargando: boolean;
  fallo: boolean;
  hayCajas: boolean;
  cajaNombre: string | null;
  hayFormas: boolean;
  sinTurno: boolean;
  buscandoTurno: boolean;
}>();
defineEmits<{ reintentar: []; revisarTurno: [] }>();

const sinCaja = computed(() => !props.cargando && !props.fallo && !props.hayCajas);
const sinForma = computed(() => !props.cargando && !props.fallo && props.hayCajas && !props.hayFormas);
</script>

<template>
  <p v-if="cargando" role="status" class="py-10 text-center text-tierra-600 dark:text-tierra-300">
    Cargando el mostrador…
  </p>
  <EstadoVacio
    v-else-if="fallo"
    :icono="CloudOff"
    titulo="No se pudo abrir el mostrador"
    descripcion="Revise la conexión. Si sigue igual, pida a quien administra que revise que usted pueda ver cajas, formas, productos y medios de pago."
  >
    <BotonBase @click="$emit('reintentar')">Intentar de nuevo</BotonBase>
  </EstadoVacio>
  <EstadoVacio
    v-else-if="sinCaja"
    :icono="Store"
    titulo="No tiene una caja asignada"
    descripcion="Pida a quien administra que le dé acceso a una caja en Cajas."
  />
  <EstadoVacio
    v-else-if="sinForma"
    :icono="Store"
    titulo="No hay una forma de venta para esta caja"
    descripcion="Pida a quien administra que active una forma de venta de control que se ofrezca a esta caja y a usted."
  />
  <EstadoVacio
    v-else-if="sinTurno"
    :icono="DoorClosed"
    :titulo="`No hay un turno abierto en ${cajaNombre ?? 'esta caja'}`"
    descripcion="Abra el turno de la caja en Cajas, con su fondo inicial, y toque «Revisar de nuevo»."
  >
    <BotonBase :cargando="buscandoTurno" @click="$emit('revisarTurno')">Revisar de nuevo</BotonBase>
  </EstadoVacio>
</template>
