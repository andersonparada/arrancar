<script setup lang="ts">
import { detalleDeLaEntrada, nombreDeLaEntrada } from '../../composables/plataforma/entrada-de-bitacora';
import type { EntradaBitacora } from '../../servicios/plataforma.api';
import { formatearFechaHora } from '../../utilidades/formato';

/** En pantallas angostas cada entrada es un bloque; desde `lg`, una fila con columnas. */
defineProps<{ entradas: EntradaBitacora[] }>();

const COLUMNAS = 'lg:grid lg:grid-cols-[9rem_8rem_10rem_minmax(0,1fr)_8rem_7rem] lg:gap-3';
</script>

<template>
  <div class="rounded-2xl bg-white text-sm ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700">
    <div
      aria-hidden="true"
      class="hidden border-b border-tierra-100 px-4 py-3 text-xs font-medium tracking-wide text-tierra-500 uppercase dark:border-tierra-700"
      :class="COLUMNAS"
    >
      <span>Fecha</span><span>Usuario</span><span>Acción</span><span>Detalle</span><span>Empresa</span><span>IP</span>
    </div>
    <ul class="divide-y divide-tierra-100 wrap-anywhere dark:divide-tierra-700">
      <li v-for="entrada in entradas" :key="entrada.id" class="space-y-1 px-4 py-3 lg:space-y-0" :class="COLUMNAS">
        <p class="font-semibold lg:order-3 lg:font-normal">{{ nombreDeLaEntrada(entrada) }}</p>
        <p class="text-xs text-tierra-600 lg:order-1 lg:text-sm lg:text-inherit dark:text-tierra-300">
          {{ formatearFechaHora(entrada.creadoEn) }}
        </p>
        <p class="text-xs lg:order-2 lg:text-sm">{{ entrada.usuarioNombre }}</p>
        <div class="font-mono text-xs lg:order-4">
          <p v-for="linea in detalleDeLaEntrada(entrada)" :key="linea">{{ linea }}</p>
        </div>
        <p class="text-xs lg:order-5 lg:text-sm">
          <span class="lg:sr-only">Empresa: </span>{{ entrada.empresaNombre ?? '—' }}
        </p>
        <p class="font-mono text-xs lg:order-6"><span class="lg:sr-only">IP: </span>{{ entrada.direccionIp ?? '—' }}</p>
      </li>
    </ul>
  </div>
</template>
