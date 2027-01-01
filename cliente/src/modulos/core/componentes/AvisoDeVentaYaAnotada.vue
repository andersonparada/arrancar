<script setup lang="ts">
import { usarSesion } from '../almacenes/sesion';

/**
 * Va donde se registra la factura de una venta: la factura de una venta ya anotada sin factura no se liga a ella, y
 * registrarla como nueva duplica el ingreso. Solo con Ventas y cobros, que es donde se anota sin factura.
 */
const sesion = usarSesion();
</script>

<template>
  <p
    v-if="sesion.moduloActivo('cuentas-por-cobrar')"
    role="note"
    class="rounded-xl border border-trigo-400 bg-trigo-300/20 p-4 text-sm text-tierra-800 dark:border-trigo-500/50 dark:bg-tierra-800 dark:text-tierra-100"
  >
    Si esta factura es de una venta que ya anotó sin factura, no la registre como venta nueva: el ingreso saldría dos
    veces. Consulte a su contador.
  </p>
</template>
