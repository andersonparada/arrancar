<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { CloudOff, DoorClosed, Store } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { comoAbrirElTurno } from '../composables/reglas-del-mostrador';
import { accesoParaAbrir } from '../composables/turnos/edicion-de-turno';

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
const sesion = usarSesion();
const puedeVerTurnos = computed(() => sesion.puede('cuentas-por-cobrar.turnos.ver'));
/** Ver los turnos no basta para abrirlos: sin el permiso se dice a quién pedírselo. */
const puedeAbrirlo = computed(
  () => puedeVerTurnos.value && accesoParaAbrir((permiso) => sesion.puede(permiso)) === 'completo',
);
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
    :descripcion="comoAbrirElTurno(puedeAbrirlo)"
  >
    <RouterLink
      v-if="puedeVerTurnos"
      :to="{ name: 'cuentas-por-cobrar.turnos' }"
      class="inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-campo-700 underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300"
    >
      Ir a Turnos de caja
    </RouterLink>
    <BotonBase :cargando="buscandoTurno" @click="$emit('revisarTurno')">Revisar de nuevo</BotonBase>
  </EstadoVacio>
</template>
