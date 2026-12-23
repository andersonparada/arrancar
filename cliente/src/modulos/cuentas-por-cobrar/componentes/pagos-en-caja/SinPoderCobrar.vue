<script setup lang="ts">
import { CloudOff, DoorClosed, PowerOff } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';

/** Por qué no se puede cobrar todavía y qué hacer: función apagada, fallo de carga o sin turno abierto. */
defineProps<{ apagada: 'caja' | 'cartera' | null; fallo: boolean }>();
defineEmits<{ reintentar: [] }>();
</script>

<template>
  <EstadoVacio
    v-if="apagada"
    :icono="PowerOff"
    :titulo="apagada === 'caja' ? 'La caja está apagada en esta empresa' : 'La cartera está apagada en esta empresa'"
    descripcion="Para recibir pagos en caja hacen falta las dos. Pida a quien administra que las encienda en Funciones de Ventas y cobros."
  />
  <EstadoVacio
    v-else-if="fallo"
    :icono="CloudOff"
    titulo="No se pudo abrir el cobro en caja"
    descripcion="Revise la conexión e inténtelo de nuevo."
  >
    <BotonBase @click="$emit('reintentar')">Reintentar</BotonBase>
  </EstadoVacio>
  <EstadoVacio
    v-else
    :icono="DoorClosed"
    titulo="No hay un turno abierto"
    descripcion="El dinero entra a un turno de caja. Abra el turno y vuelva aquí."
  >
    <RouterLink
      :to="{ name: 'cuentas-por-cobrar.turnos' }"
      class="text-sm font-medium text-campo-700 underline dark:text-campo-300"
    >
      Ir a Turnos de caja
    </RouterLink>
  </EstadoVacio>
</template>
