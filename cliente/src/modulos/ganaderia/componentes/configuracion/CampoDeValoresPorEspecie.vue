<script setup lang="ts">
import { computed } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { heredadoDe } from '@/modulos/core/composables/configuracion/control-de-variable';
import { usarEstadoDeEditor } from '@/modulos/core/composables/configuracion/usar-estado-de-editor';
import type { NivelEditable, VariableConfiguracion } from '@/modulos/core/servicios/configuracion.api';
import {
  especiesDeLaVariable,
  numeroDeLaVariable,
  soloHabilitadas,
  textosPorEspecie,
  valoresPorEspecie,
} from '../../composables/configuracion/valores-por-especie';
import { usarEspeciesHabilitadas } from '../../composables/usar-especies-habilitadas';

/** Editor de las variables «un número por especie»: un campo por especie. */
const props = defineProps<{ variable: VariableConfiguracion; nivel: NivelEditable }>();
const valor = defineModel<unknown>({ required: true });
const numero = numeroDeLaVariable(props.variable.clave);
const { estado, cambiar, incompleto } = usarEstadoDeEditor(props, valor, {
  desde: textosPorEspecie,
  hacia: (textos) => valoresPorEspecie(textos, numero),
});
const habilitadas = usarEspeciesHabilitadas();
const especies = computed(() => {
  const { variable, nivel } = props;
  const todas = especiesDeLaVariable(variable.predeterminado, heredadoDe(variable, nivel), valor.value);
  return soloHabilitadas(todas, habilitadas.value);
});
</script>

<template>
  <fieldset class="min-w-0 space-y-2">
    <legend class="text-sm font-medium text-tierra-700 dark:text-tierra-200">Por {{ nivel }}</legend>
    <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <CampoTexto
        v-for="{ especie, nombre } in especies"
        :key="especie"
        :model-value="estado[especie] ?? ''"
        :etiqueta="nombre"
        :modo-de-entrada="numero.decimal ? 'decimal' : 'numeric'"
        @update:model-value="cambiar({ ...estado, [especie]: String($event ?? '') })"
      />
    </div>
    <p v-if="!especies.length" class="text-sm text-tierra-500">La empresa no maneja especies que usen este dato.</p>
    <p v-if="incompleto" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ numero.falla }}
    </p>
    <p v-else class="text-xs text-tierra-500">Una especie en blanco toma el valor del catálogo.</p>
  </fieldset>
</template>
