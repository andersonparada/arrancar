<script setup lang="ts">
import type { ConfiguracionPorRevisar } from '../../composables/plataforma/configuraciones-por-revisar';

/** Lo que no está pendiente (tiene valor de fábrica) pero conviene decidir en cada empresa al darla de alta. */
defineProps<{ revisiones: ConfiguracionPorRevisar[] }>();
</script>

<template>
  <section v-if="revisiones.length" aria-labelledby="alta-revisar">
    <h3 id="alta-revisar" class="font-semibold">Revise en cada empresa</h3>
    <ul class="mt-1 list-disc space-y-1 pl-5 text-sm">
      <li v-for="revision in revisiones" :key="revision.claves[0]" class="break-words">
        {{ revision.texto }}
        <code v-for="clave in revision.claves" :key="clave" class="mr-2 text-xs break-all text-tierra-500">{{
          clave
        }}</code>
      </li>
    </ul>
  </section>
</template>
