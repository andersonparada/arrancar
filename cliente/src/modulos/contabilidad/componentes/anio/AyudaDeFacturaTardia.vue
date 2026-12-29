<script setup lang="ts">
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';

/** Una factura de un año que se registra en el siguiente (§5.4): las dos partidas que la devuelven a su año. */
defineProps<{ ejercicio: number }>();
</script>

<template>
  <DetallePlegable class="mt-2">
    <summary class="cursor-pointer font-medium underline underline-offset-2">
      Cómo pasar ese gasto a {{ ejercicio }}
    </summary>
    <div class="mt-2 space-y-2">
      <p>Ejemplo de una factura de Q 5,000. La partida de la factura ya se hizo sola; agregue dos a mano:</p>
      <ol class="list-decimal space-y-1 pl-5">
        <li>
          Ajuste del 31 de diciembre de {{ ejercicio }}: Debe la cuenta del gasto, Haber «Gastos acumulados por pagar».
        </li>
        <li>En {{ ejercicio + 1 }}, la contraria: Debe «Gastos acumulados por pagar», Haber la cuenta del gasto.</li>
      </ol>
      <p>Así el gasto queda en {{ ejercicio }}. No lo ajuste contra Proveedores y no toque el IVA.</p>
    </div>
  </DetallePlegable>
</template>
