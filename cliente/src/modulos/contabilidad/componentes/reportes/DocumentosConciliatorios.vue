<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { comoSeAsento, cuentasConDocumentos } from '../../composables/reportes/conciliatorias-de-cuadraturas';
import type { Cuadraturas } from '../../servicios/reportes.api';

/** El detalle de lo asentado en otra fecha, por cuenta, con el enlace a cada partida (sin nombres de terceros). */
defineProps<{ cuadraturas: Cuadraturas }>();
const puedeAbrir = usarSesion().puede('contabilidad.partidas.ver');
</script>

<template>
  <section aria-labelledby="titulo-conciliatorias">
    <h2 id="titulo-conciliatorias" class="mb-1.5 font-semibold">Asentado en otra fecha</h2>
    <ul class="space-y-2">
      <template v-for="c in cuentasConDocumentos(cuadraturas)" :key="c.cuentaId">
        <li
          v-for="d in c.documentos"
          :key="`${c.cuentaId}-${d.partidaId}`"
          class="flex flex-wrap justify-between gap-x-3 gap-y-1 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700"
        >
          <div class="min-w-0">
            <p class="font-medium">{{ d.descripcion }}</p>
            <p class="text-tierra-600 dark:text-tierra-300">{{ c.cuenta }} · {{ comoSeAsento(d) }}</p>
            <RouterLink
              v-if="puedeAbrir"
              :to="{ name: 'contabilidad.partidas.ficha', params: { partidaId: d.partidaId } }"
              class="underline underline-offset-2 print:hidden"
            >
              Ver partida {{ d.numero ?? '' }}
            </RouterLink>
          </div>
          <span class="tabular-nums">{{ formatearMonto(d.monto) }}</span>
        </li>
      </template>
    </ul>
  </section>
</template>
