<script setup lang="ts">
import { useRouter } from 'vue-router';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearCostoUnitario, formatearFecha } from '@/modulos/core/utilidades/formato';
import {
  TEXTO_DEL_ORIGEN,
  llaveDelPrecio,
  textoDelPrecioDeCosecha,
  type PrecioDeLaVentana,
} from '../../composables/cierres/precios-del-cierre';

/**
 * Los precios con que el cierre reparte el costo, cada uno con su unidad y su origen. El de la cosecha solo se lee (es de
 * cada renglón; se corrige en la cosecha); el anotado y el del catálogo valúan los renglones sin precio copiado y se
 * editan o se borran hasta pulsar «Cerrar ciclo». Es dinero: la ventana solo lo muestra a quien tiene `costos.ver`.
 */
defineProps<{ precios: PrecioDeLaVentana[] }>();
const anotados = defineModel<Record<string, string>>({ required: true });
const router = useRouter();
// Se abre aparte para no perder lo escrito en esta ventana.
const rutaDeCosechas = router.resolve({ name: 'cultivos.cosechas' }).href;
const formato = { monto: formatearCostoUnitario, fecha: formatearFecha };
const unidad = (precio: PrecioDeLaVentana) => precio.unidad ?? 'unidad';
const ayuda = (precio: PrecioDeLaVentana) =>
  precio.precio !== null
    ? `Precio ${TEXTO_DEL_ORIGEN[precio.origen]}: ${formatearCostoUnitario(precio.precio)} por ${unidad(precio)}`
    : undefined;
</script>

<template>
  <fieldset v-if="precios.length" class="space-y-3">
    <legend class="text-sm font-medium">Precio en finca de los productos</legend>
    <p class="text-sm text-tierra-500">
      Con estos precios se reparte el costo entre los productos. Anote el precio en finca (lo que paga el comprador en
      la finca, no de mayorista); vacío usa el del catálogo.
    </p>
    <template v-for="precio in precios" :key="llaveDelPrecio(precio)">
      <p v-if="!precio.editable" class="text-sm">
        <span class="font-medium">{{ precio.nombre }}</span
        >: {{ textoDelPrecioDeCosecha(precio, formato) }}.
        <a
          v-permiso="'cultivos.cosechas.anular'"
          :href="rutaDeCosechas"
          target="_blank"
          rel="noopener"
          class="font-medium underline"
        >
          Corregir en la cosecha
        </a>
      </p>
      <CampoTexto
        v-else
        :model-value="anotados[precio.articuloId] ?? ''"
        :etiqueta="`${precio.nombre}: Q por ${unidad(precio)} (${TEXTO_DEL_ORIGEN[precio.origen]})`"
        modo-de-entrada="decimal"
        :placeholder="precio.precio !== null ? formatearCostoUnitario(precio.precio) : 'Precio en quetzales'"
        :ayuda="ayuda(precio)"
        @update:model-value="anotados[precio.articuloId] = String($event ?? '')"
      />
    </template>
  </fieldset>
</template>
