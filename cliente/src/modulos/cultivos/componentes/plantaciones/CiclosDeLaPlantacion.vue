<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { Sprout } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { OPCIONES_DE_CLASE_DE_CICLO, OPCIONES_DE_ESTADO_DE_CICLO } from '../../composables/ciclos/edicion-de-ciclo';
import type { Ciclo } from '../../servicios/ciclos.api';

/** Los ciclos que cuelgan de la plantación: su formación y cada campaña, con enlace a su ficha. */
defineProps<{ ciclos: Ciclo[]; cargando: boolean }>();
</script>

<template>
  <TarjetaBase role="region" aria-labelledby="titulo-de-ciclos-de-la-plantacion">
    <h2 id="titulo-de-ciclos-de-la-plantacion" class="text-lg font-semibold">Formación y campañas</h2>
    <p v-if="cargando" class="mt-3 text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!ciclos.length"
      class="mt-3"
      :icono="Sprout"
      titulo="Todavía no hay ciclos de esta plantación"
      descripcion="Su ciclo de formación se abre al registrarla; las campañas se registran cuando empiece a producir."
    />
    <ul v-else class="mt-3 grid gap-3 md:grid-cols-2">
      <li v-for="ciclo in ciclos" :key="ciclo.id">
        <RouterLink
          :to="{ name: 'cultivos.ciclos.ficha', params: { cicloId: ciclo.id } }"
          class="block rounded-xl p-3 ring-1 ring-tierra-200 hover:bg-tierra-50 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:ring-tierra-700 dark:hover:bg-tierra-800"
        >
          <span class="flex items-start justify-between gap-2">
            <span class="min-w-0 font-medium wrap-break-word">{{ ciclo.codigo }} · {{ ciclo.nombre }}</span>
            <InsigniaBase :tono="ciclo.estado === 'anulado' ? 'rojo' : 'tierra'">
              {{ OPCIONES_DE_ESTADO_DE_CICLO[ciclo.estado] }}
            </InsigniaBase>
          </span>
          <span class="text-xs text-tierra-600 dark:text-tierra-300">{{
            OPCIONES_DE_CLASE_DE_CICLO[ciclo.clase]
          }}</span>
        </RouterLink>
      </li>
    </ul>
  </TarjetaBase>
</template>
