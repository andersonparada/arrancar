<script setup lang="ts">
import type { ModuloDeConfiguracion } from '../../composables/configuracion/agrupacion-de-configuracion';
import type { NivelEditable, VariableConfiguracion } from '../../servicios/configuracion.api';
import TarjetaDeVariable from './TarjetaDeVariable.vue';

defineProps<{ modulos: ModuloDeConfiguracion[]; puedeGestionar: boolean; ocupado?: boolean }>();
const emit = defineEmits<{
  guardar: [variable: VariableConfiguracion, nivel: NivelEditable];
  restablecer: [variable: VariableConfiguracion, nivel: NivelEditable];
}>();
const borradores = defineModel<Record<string, unknown>>({ required: true });
</script>

<template>
  <div class="space-y-8">
    <section
      v-for="modulo in modulos"
      :id="`modulo-${modulo.clave}`"
      :key="modulo.clave"
      :aria-labelledby="`titulo-${modulo.clave}`"
    >
      <h2 :id="`titulo-${modulo.clave}`" class="mb-3 text-xl font-semibold text-tierra-900 dark:text-white">
        {{ modulo.nombre }}
      </h2>
      <div v-for="grupo in modulo.grupos" :key="grupo.clave" class="mb-5">
        <h3 class="mb-2 text-sm font-semibold uppercase tracking-wide text-tierra-500 dark:text-tierra-300">
          {{ grupo.titulo }}
        </h3>
        <ul class="space-y-3">
          <li v-for="variable in grupo.variables" :key="variable.clave">
            <TarjetaDeVariable
              v-model="borradores"
              :variable="variable"
              :puede-gestionar="puedeGestionar"
              :ocupado="ocupado"
              @guardar="emit('guardar', variable, $event)"
              @restablecer="emit('restablecer', variable, $event)"
            />
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>
