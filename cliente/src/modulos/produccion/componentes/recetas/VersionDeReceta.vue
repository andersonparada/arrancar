<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  costoDe,
  extrasDe,
  ingredienteDe,
  rendimientoDe,
  vigenciaDe,
} from '../../composables/recetas/detalles-de-receta';
import type { Version } from '../../servicios/recetas.api';
import DeVariosDeVersion from './varios/DeVariosDeVersion.vue';

/** Una versión de la receta: desde cuándo rige, para cuántos alcanza y qué lleva. */
defineProps<{ version: Version }>();
</script>

<template>
  <TarjetaBase class="space-y-2">
    <div class="flex flex-wrap items-center gap-2">
      <h2 class="font-semibold">{{ vigenciaDe(version) }}</h2>
      <InsigniaBase v-if="version.estado === 'borrador'" tono="trigo">Sin publicar</InsigniaBase>
    </div>
    <DeVariosDeVersion v-if="version.productos?.length" :version="version" />
    <template v-else>
      <p class="text-sm">Alcanza para {{ rendimientoDe(version) }}</p>
      <ul class="divide-y divide-tierra-100 text-sm dark:divide-tierra-700">
        <li v-for="renglon in version.renglones" :key="renglon.id" class="py-1.5 break-words">
          {{ ingredienteDe(renglon) }}
        </li>
      </ul>
    </template>
    <p v-if="extrasDe(version)" class="text-sm">{{ extrasDe(version) }}</p>
    <p v-if="costoDe(version)" class="text-sm font-medium">{{ costoDe(version) }}</p>
    <p v-if="version.preparacion" class="text-sm whitespace-pre-line">{{ version.preparacion }}</p>
  </TarjetaBase>
</template>
