<script setup lang="ts">
import { RouterLink } from 'vue-router';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';

/** Al aprobar un aguinaldo o un Bono 14: lo presupuestado no se descuenta solo y se contaría dos veces. */
</script>

<template>
  <TarjetaBase class="space-y-2 text-sm print:hidden">
    <p>Si este pago ya estaba en su presupuesto, márquelo como hecho para que no se cuente dos veces.</p>
    <RouterLink class="inline-block font-medium underline" to="/presupuestos/dinero">
      Marcarlo en Dinero por mes
    </RouterLink>
  </TarjetaBase>
</template>
