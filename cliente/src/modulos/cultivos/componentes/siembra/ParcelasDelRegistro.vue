<script setup lang="ts">
import { MapPin } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';

/** Las parcelas de una plantación o de un ciclo con la superficie de cada una, ya en la unidad de la empresa. */
defineProps<{
  titulo: string;
  parcelas: { clave: string; codigo: string; nombre: string; area: string; detalle?: string }[];
}>();
</script>

<template>
  <TarjetaBase role="region" aria-labelledby="titulo-de-parcelas-del-registro">
    <h2 id="titulo-de-parcelas-del-registro" class="text-lg font-semibold">{{ titulo }}</h2>
    <EstadoVacio v-if="!parcelas.length" class="mt-3" :icono="MapPin" titulo="Sin parcelas" />
    <ul v-else class="mt-3 grid gap-3 md:grid-cols-2">
      <li
        v-for="parcela in parcelas"
        :key="parcela.clave"
        class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
      >
        <p class="font-medium wrap-break-word">{{ parcela.codigo }} · {{ parcela.nombre }}</p>
        <p class="text-sm">{{ parcela.area }}</p>
        <p v-if="parcela.detalle" class="text-xs text-tierra-600 dark:text-tierra-300">{{ parcela.detalle }}</p>
      </li>
    </ul>
  </TarjetaBase>
</template>
