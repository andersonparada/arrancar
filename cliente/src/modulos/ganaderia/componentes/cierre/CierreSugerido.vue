<script setup lang="ts">
import { Lock } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { usarCierreSugerido } from '../../composables/cierre/usar-cierre-sugerido';

/** Aviso de Pendientes: tras el 30-06 y el 31-12 conviene cerrar Ganadería para proteger lo ya informado a la SAT. */
const c = usarCierreSugerido();
const sesion = usarSesion();
</script>

<template>
  <TarjetaBase v-if="sesion.puede('ganaderia.periodos.ver')">
    <div class="mb-1 flex flex-wrap items-center gap-2">
      <h2 class="font-semibold">Cierre de Ganadería</h2>
      <InsigniaBase :tono="c.sugerido.value ? 'trigo' : 'campo'">
        {{ c.sugerido.value ? 'Conviene cerrar' : 'Al día' }}
      </InsigniaBase>
    </div>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Cerrado hasta: {{ c.cerradoHasta.value ? formatearFecha(c.cerradoHasta.value) : 'nunca se ha cerrado' }}. Después
      del 30-06 y del 31-12 se informan las existencias a la SAT; cerrar evita que se cambien por error.
    </p>
    <RouterLink
      :to="{ name: 'ganaderia.cierre' }"
      class="mt-2 inline-block text-sm font-medium text-campo-800 underline dark:text-campo-300"
    >
      Ver el historial del cierre
    </RouterLink>
    <div v-if="c.sugerido.value" class="mt-3 flex flex-wrap items-center justify-between gap-2" role="status">
      <p class="text-sm text-campo-800 dark:text-campo-300">
        Sugerido: cerrar hasta el {{ formatearFecha(c.sugerido.value) }}.
      </p>
      <BotonBase v-permiso="'ganaderia.periodos.cerrar'" :icono="Lock" pequeno @click="c.cerrar">
        Cerrar al {{ formatearFecha(c.sugerido.value) }}
      </BotonBase>
    </div>
  </TarjetaBase>
</template>
