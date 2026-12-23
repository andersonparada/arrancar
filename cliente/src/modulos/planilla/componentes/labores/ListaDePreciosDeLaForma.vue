<script setup lang="ts">
import { lugarDelPrecio } from '../../composables/labores/detalles-de-labor';
import { FORMATOS } from '../../composables/labores/formatos';
import type { PrecioRige } from '../../servicios/labores.tipos';

/** Sin permiso de ver montos la cifra llega en nulo: queda solo desde cuándo. */
defineProps<{ precios: PrecioRige[] }>();
</script>

<template>
  <ul class="space-y-1">
    <li v-for="precio in precios" :key="precio.id" class="flex flex-wrap justify-between gap-x-3">
      <span>{{ lugarDelPrecio(precio.localidadId, precio.localidadNombre) }}</span>
      <span class="tabular-nums">
        <strong v-if="precio.precio !== null">{{ FORMATOS.precio(precio.precio) }} </strong>
        <span class="text-tierra-500">desde {{ FORMATOS.fecha(precio.vigenteDesde) }}</span>
      </span>
    </li>
  </ul>
</template>
