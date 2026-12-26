<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { avisoSinIgss, despuesDelNombre } from '../../composables/planillas/avisos-sin-igss';
import type { PersonaSinIgss } from '../../servicios/revision.api';

/** Quiénes van sin afiliar al IGSS, con un enlace a la ficha de cada persona. */
const props = defineProps<{ personas: PersonaSinIgss[] }>();
const abreFichas = usarSesion().puede('planilla.trabajadores.ver');
const aviso = computed(() => avisoSinIgss(props.personas));
</script>

<template>
  <section v-if="aviso" class="space-y-2 rounded-xl bg-trigo-300/30 p-3 dark:bg-trigo-500/10">
    <h3 class="font-medium">Personas sin IGSS</h3>
    <p>{{ aviso.texto }}</p>
    <p v-for="grupo in aviso.grupos" :key="grupo.inicio">
      {{ grupo.inicio }}
      <template v-for="(persona, posicion) in grupo.personas" :key="persona.trabajadorId">
        <RouterLink
          v-if="abreFichas"
          :to="{ name: 'planilla.trabajadores.ficha', params: { trabajadorId: persona.trabajadorId } }"
          class="font-medium text-campo-700 underline dark:text-campo-300"
          >{{ persona.nombre }}</RouterLink
        ><span v-else>{{ persona.nombre }}</span
        >{{ despuesDelNombre(posicion, grupo.personas.length) }}
      </template>
      {{ grupo.fin }}
    </p>
  </section>
</template>
