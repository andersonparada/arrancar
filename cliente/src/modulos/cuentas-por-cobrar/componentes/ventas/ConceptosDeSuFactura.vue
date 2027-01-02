<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import {
  AVISO_DE_LA_CUENTA,
  avisoSinConceptos,
  ayudaDelPropuesto,
  explicacionDeLoQueFalta,
  tiposSinConceptos,
  vaAOtraCuenta,
  type Elegidos,
} from '../../composables/ventas/conceptos-de-su-factura';
import type { ProductoPorElegir } from '../../servicios/su-factura.api';

/** «Falta decir qué se vendió»: un selector por cada producto que se vendió sin concepto de ingreso. */
const props = defineProps<{ productos: ProductoPorElegir[]; errores: Record<string, string> }>();
const elegidos = defineModel<Elegidos>('elegidos', { required: true });
const sesion = usarSesion();
const puedeCrear = computed(
  () =>
    sesion.puede('libro-de-ventas.conceptos-de-ingreso.ver') &&
    sesion.puede('libro-de-ventas.conceptos-de-ingreso.crear'),
);
const conOpciones = computed(() => props.productos.filter(({ conceptos }) => conceptos.length > 0));
const opcionesDe = ({ conceptos }: ProductoPorElegir) =>
  conceptos.map(({ id, nombre }) => ({ valor: id, texto: nombre }));
const elegir = (productoId: string, concepto: string | undefined) =>
  (elegidos.value = { ...elegidos.value, [productoId]: concepto ?? '' });
</script>

<template>
  <fieldset v-if="productos.length" class="space-y-3 rounded-xl border border-tierra-200 p-3 dark:border-tierra-700">
    <legend class="px-1 text-sm font-semibold">Falta decir qué se vendió</legend>
    <p class="text-sm">{{ explicacionDeLoQueFalta(productos.length) }}</p>
    <div v-for="producto in conOpciones" :key="producto.productoId" class="space-y-1">
      <CampoSelector
        :model-value="elegidos[producto.productoId]"
        :etiqueta="`Concepto de ingreso de «${producto.nombre}»`"
        :opciones="opcionesDe(producto)"
        texto-vacio="Elija el concepto"
        :ayuda="ayudaDelPropuesto(producto, elegidos[producto.productoId])"
        :error="errores[`concepto.${producto.productoId}`]"
        texto-completo
        requerido
        @update:model-value="elegir(producto.productoId, $event)"
      />
      <p
        v-if="vaAOtraCuenta(producto, elegidos[producto.productoId])"
        role="status"
        class="text-sm text-trigo-800 dark:text-trigo-300"
      >
        {{ AVISO_DE_LA_CUENTA }}
      </p>
    </div>
    <div v-for="tipo in tiposSinConceptos(productos)" :key="tipo" role="status" class="space-y-1 text-sm">
      <p class="text-trigo-800 dark:text-trigo-300">{{ avisoSinConceptos(tipo, puedeCrear) }}</p>
      <RouterLink
        v-if="puedeCrear"
        to="/libro-de-ventas/conceptos-de-ingreso"
        class="inline-flex min-h-11 items-center font-medium underline"
      >
        Crear concepto de ingreso
      </RouterLink>
    </div>
  </fieldset>
</template>
