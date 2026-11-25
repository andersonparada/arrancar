<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha, formatearNit, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { ResponsivaDeUnResponsable } from '../../servicios/tipos-de-reportes-de-bienes';

/** La responsiva de una persona como se imprime: sus bienes con serie y placa, y espacio para firmar. */
defineProps<{ titulo: string; fecha: string; responsiva: ResponsivaDeUnResponsable }>();
const sesion = usarSesion();

const identificacion = (bien: ResponsivaDeUnResponsable['bienes'][number]): string =>
  [bien.numeroDeSerie && `Serie ${bien.numeroDeSerie}`, bien.placa && `Placa ${bien.placa}`]
    .filter(Boolean)
    .join(' · ');
const ubicacion = (bien: ResponsivaDeUnResponsable['bienes'][number]): string =>
  [bien.localidadNombre, bien.departamentoNombre].filter(Boolean).join(' · ');
</script>

<template>
  <article
    class="mx-auto max-w-4xl space-y-5 rounded-2xl border border-tierra-200 bg-white p-4 text-tierra-900 sm:p-8 dark:border-tierra-700 dark:bg-tierra-800 dark:text-tierra-100 print:max-w-none print:break-after-page print:rounded-none print:border-0 print:bg-white print:p-0 print:text-black"
    :aria-label="`${titulo}: ${responsiva.responsable}`"
  >
    <header class="space-y-1 border-b border-tierra-300 pb-3">
      <p class="text-sm">
        {{ formatearTexto(sesion.empresa?.nombre)
        }}<template v-if="sesion.empresa?.nit"> · NIT {{ formatearNit(sesion.empresa.nit) }}</template>
      </p>
      <h2 class="text-xl font-semibold">{{ titulo }}</h2>
      <p class="text-sm">
        Responsable: <strong>{{ responsiva.responsable }}</strong> · Fecha: {{ formatearFecha(fecha) }}
      </p>
    </header>

    <ul
      class="divide-y divide-tierra-200 border-y border-tierra-300 text-sm dark:divide-tierra-700"
      aria-label="Bienes"
    >
      <li v-for="bien in responsiva.bienes" :key="bien.activoId" class="space-y-0.5 py-2">
        <p>
          <strong class="tabular-nums">{{ bien.codigo }}</strong> · {{ bien.descripcion }}
          <template v-if="bien.cantidad > 1"> (cantidad {{ bien.cantidad }})</template>
        </p>
        <p class="text-xs text-tierra-600 print:text-black dark:text-tierra-300">
          {{ [identificacion(bien), ubicacion(bien)].filter(Boolean).join(' — ') || 'Sin serie ni placa' }}
          <template v-if="bien.fechaDeEntrega"> — entregado el {{ formatearFecha(bien.fechaDeEntrega) }}</template>
        </p>
      </li>
    </ul>
    <p class="text-sm">
      Total: <strong>{{ responsiva.totalDeUnidades }}</strong> unidades
    </p>

    <div class="grid grid-cols-1 gap-8 pt-10 text-center text-sm sm:grid-cols-2">
      <div class="border-t border-tierra-900 pt-1 dark:border-tierra-300 print:border-black">Entrega</div>
      <div class="border-t border-tierra-900 pt-1 dark:border-tierra-300 print:border-black">
        Recibe: {{ responsiva.responsable }}
      </div>
    </div>
  </article>
</template>
