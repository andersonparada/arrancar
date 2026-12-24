<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { LockOpen } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { queHacerSinTurno } from '../composables/reglas-del-mostrador';
import { accesoParaAbrir } from '../composables/turnos/edicion-de-turno';
import type { Turno } from '../servicios/tipos-de-caja';

/** La caja sin turno: el camino para abrirlo en «Turnos de caja» y, si se puede, reabrir el último. */
defineProps<{ turnoParaReabrir: Turno | null }>();
defineEmits<{ reabrir: [turno: Turno] }>();

const sesion = usarSesion();
const puedeVerTurnos = computed(() => sesion.puede('cuentas-por-cobrar.turnos.ver'));
const puedeAbrirlo = computed(
  () => puedeVerTurnos.value && accesoParaAbrir((permiso) => sesion.puede(permiso)) === 'completo',
);
</script>

<template>
  <EstadoVacio
    :icono="LockOpen"
    titulo="Esta caja no tiene un turno abierto"
    :descripcion="queHacerSinTurno(puedeAbrirlo)"
  >
    <RouterLink
      v-if="puedeVerTurnos"
      :to="{ name: 'cuentas-por-cobrar.turnos' }"
      class="inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-campo-700 underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300"
    >
      Ir a Turnos de caja
    </RouterLink>
    <BotonBase v-if="turnoParaReabrir" variante="secundario" @click="$emit('reabrir', turnoParaReabrir)">
      Reabrir el turno {{ turnoParaReabrir.numero }}
    </BotonBase>
  </EstadoVacio>
</template>
