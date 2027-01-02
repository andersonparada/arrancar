<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { textoDeLaVenta, type VentaPorLigar } from '@/modulos/core/utilidades/ventas-anotadas';

/** Las ventas ya anotadas que cubre la factura que se está escribiendo. Todavía no se ha registrado nada. */
defineProps<{ ventas: VentaPorLigar[]; cargando: boolean; error: string | null }>();
defineEmits<{ cambiar: []; quitar: [] }>();
</script>

<template>
  <TarjetaBase>
    <div role="status" class="space-y-2">
      <h2 class="font-semibold">Ventas ya anotadas que cubre esta factura</h2>
      <ul class="space-y-1 text-sm">
        <li v-for="venta in ventas" :key="venta.ventaId" class="wrap-break-word">Venta {{ textoDeLaVenta(venta) }}</li>
      </ul>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        No hace falta escribir renglones ni pago: a la venta solo se le anota su factura.
      </p>
    </div>
    <p v-if="error" role="alert" class="mt-2 text-sm text-red-700 dark:text-red-300">{{ error }}</p>
    <div class="mt-3 flex flex-wrap gap-2">
      <BotonBase variante="secundario" pequeno :cargando="cargando" @click="$emit('cambiar')">
        Cambiar las ventas
      </BotonBase>
      <BotonBase variante="fantasma" pequeno @click="$emit('quitar')">Quitarlas</BotonBase>
    </div>
  </TarjetaBase>
</template>
