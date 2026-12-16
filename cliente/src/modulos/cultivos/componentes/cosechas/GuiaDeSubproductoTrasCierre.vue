<script setup lang="ts">
import { RouterLink } from 'vue-router';

/**
 * El rastrojo (o cualquier subproducto) a veces sale semanas después de la tapisca, con el ciclo ya cerrado. Con la
 * configuración `rechazar` no entra como cosecha: se dice qué caminos hay y se ofrecen los enlaces. Nunca lleva a la
 * entrada manual de Inventarios (el costo 0 a mano es solo para la donación recibida; respuesta del 2026-12-15). Reabrir
 * el ciclo pasa a ser un camino con enlace cuando exista el cierre (CU-8).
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
        <strong>Véndalo directo en Ventas</strong> como otro ingreso, sin pasarlo por la bodega. Esa venta lleva IVA
        según el régimen de su empresa y va gravada con ISR.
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
        <strong>Reabra el ciclo</strong>: esta opción estará disponible cuando se pueda cerrar y reabrir ciclos desde el
        sistema.
      </li>
    </ol>
    <p class="mt-3 font-medium">No la registre como donación recibida en Inventarios.</p>
    <p class="mt-2">
      Si este rastrojo sale seguido, su contador o administrador puede activar en la configuración de Cultivos que entre
      a la bodega a costo cero.
      <RouterLink
        v-permiso="'configuracion.ver'"
        :to="{ name: 'configuracion' }"
        class="mt-1 block"
        :class="ESTILO_DE_ENLACE"
      >
        Ir a la configuración
      </RouterLink>
    </p>
  </section>
</template>
