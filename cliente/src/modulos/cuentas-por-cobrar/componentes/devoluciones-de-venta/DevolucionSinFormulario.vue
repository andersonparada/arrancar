<script setup lang="ts">
import { Undo2 } from 'lucide-vue-next';
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';

/** Cuando no hay nada que escribir: la nota está pedida, o hay que anular la factura y facturar de nuevo. */
const props = defineProps<{ paso: 'esperando' | 'anular'; ventaId: string }>();
const sesion = usarSesion();
const TEXTOS = {
  esperando: {
    titulo: 'La nota de crédito está pedida',
    descripcion: 'Nada se mueve hasta que la SAT la certifique. La ficha de la venta dice en qué va.',
  },
  anular: {
    titulo: 'Anule la factura y facture de nuevo',
    descripcion:
      'Esta factura no admite nota de crédito y todavía se puede anular: anúlela y haga una venta nueva solo con lo que el cliente se lleva.',
  },
};
const texto = computed(() => TEXTOS[props.paso]);
const puedeAnular = computed(() => sesion.puede('cuentas-por-cobrar.ventas.anular'));
const laVenta = computed(() => ({ name: 'cuentas-por-cobrar.venta', params: { ventaId: props.ventaId } }));
</script>

<template>
  <EstadoVacio :icono="Undo2" :titulo="texto.titulo" :descripcion="texto.descripcion">
    <RouterLink
      v-if="paso === 'anular' && puedeAnular"
      class="font-medium underline"
      :to="{ ...laVenta, query: { anular: '1' } }"
    >
      Anular la venta
    </RouterLink>
    <p v-else-if="paso === 'anular'" class="text-sm">Pida que la anule quien tenga ese permiso.</p>
    <RouterLink v-else class="font-medium underline" :to="laVenta">Ver la venta</RouterLink>
  </EstadoVacio>
</template>
