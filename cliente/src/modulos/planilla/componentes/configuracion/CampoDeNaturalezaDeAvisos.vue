<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { usarEstadoDeEditor } from '@/modulos/core/composables/configuracion/usar-estado-de-editor';
import type { NivelEditable, VariableConfiguracion } from '@/modulos/core/servicios/configuracion.api';
import {
  avisosConNaturaleza,
  naturalezasEscritas,
  OPCIONES_DE_NATURALEZA,
} from '../../composables/configuracion/naturaleza-de-avisos';

/** Editor de `planilla.contingencia.naturaleza_de_avisos`: cada aviso se provisiona o solo se revela. */
const props = defineProps<{ variable: VariableConfiguracion; nivel: NivelEditable }>();
const valor = defineModel<unknown>({ required: true });
const { estado, cambiar } = usarEstadoDeEditor(props, valor, {
  desde: naturalezasEscritas,
  hacia: (escritas) => escritas,
});
const avisos = computed(() => avisosConNaturaleza(props.variable.predeterminado, estado.value));
</script>

<template>
  <fieldset class="min-w-0 space-y-2">
    <legend class="text-sm font-medium text-tierra-700 dark:text-tierra-200">Por {{ nivel }}</legend>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <CampoSelector
        v-for="{ aviso, naturaleza, nombre } in avisos"
        :key="aviso"
        :model-value="naturaleza"
        :etiqueta="nombre"
        :opciones="OPCIONES_DE_NATURALEZA"
        @update:model-value="cambiar({ ...estado, [aviso]: String($event) })"
      />
    </div>
  </fieldset>
</template>
