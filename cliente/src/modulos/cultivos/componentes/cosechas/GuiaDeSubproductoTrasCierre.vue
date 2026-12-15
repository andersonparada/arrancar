<script setup lang="ts">
import { RouterLink } from 'vue-router';

/**
 * El rastrojo (o cualquier subproducto) a veces sale semanas después de la tapisca, con el ciclo ya cerrado. Con la
 * configuración `rechazar` no entra como cosecha: se dice qué caminos hay y se ofrecen los enlaces. Reabrir el ciclo se
 * suma como tercer camino cuando exista el cierre (CU-8).
 */
defineProps<{ alerta?: boolean }>();
const ESTILO_DE_ENLACE =
  'rounded font-medium underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none';
</script>

<template>
  <section
    class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    :role="alerta ? 'alert' : 'region'"
    aria-label="Subproducto con el ciclo ya cerrado"
  >
    <h3 class="font-medium">¿Salió el rastrojo después del cierre?</h3>
    <p class="mt-1">
      Un ciclo cerrado ya repartió su costo, así que un subproducto que sale después no se registra como cosecha. Tiene
      dos caminos:
    </p>
    <ol class="mt-2 list-decimal space-y-2 pl-5">
      <li>
        <strong>Véndalo directo en Ventas</strong> como otro ingreso, sin pasarlo por la bodega. Esa venta va gravada
        con IVA e ISR.
        <RouterLink
          v-permiso="'cuentas-por-cobrar.ventas.crear'"
          :to="{ name: 'cuentas-por-cobrar.mostrador' }"
          class="mt-1 block"
          :class="ESTILO_DE_ENLACE"
        >
          Ir a Ventas
        </RouterLink>
      </li>
      <li>
        <strong>Regístrelo como entrada en Inventarios a costo cero</strong>: entra a la bodega sin costo y no cambia el
        cierre del ciclo.
        <RouterLink
          v-permiso="'inventarios.entradas.crear'"
          :to="{ name: 'inventarios.movimientos.entrada' }"
          class="mt-1 block"
          :class="ESTILO_DE_ENLACE"
        >
          Registrar entrada a costo cero en Inventarios
        </RouterLink>
      </li>
    </ol>
  </section>
</template>
