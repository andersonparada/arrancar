<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarEstadoDeEditor } from '@/modulos/core/composables/configuracion/usar-estado-de-editor';
import type { NivelEditable, VariableConfiguracion } from '@/modulos/core/servicios/configuracion.api';
import {
  nivelesEscritos,
  nivelesParaGuardar,
  type NivelEscrito,
} from '../../composables/configuracion/niveles-de-aprobacion';
import FilaDeNivelDeAprobacion from './FilaDeNivelDeAprobacion.vue';

/** Editor de `bancos.aprobaciones.niveles`: uno o dos niveles, con monto y cuántas personas aprueban. */
const props = defineProps<{ variable: VariableConfiguracion; nivel: NivelEditable }>();
const valor = defineModel<unknown>({ required: true });
const { estado, cambiar, incompleto } = usarEstadoDeEditor(props, valor, {
  desde: nivelesEscritos,
  hacia: nivelesParaGuardar,
});
const conNivel = (indice: number, nivel: NivelEscrito) =>
  cambiar(estado.value.map((actual, i) => (i === indice ? nivel : actual)));
</script>

<template>
  <fieldset class="min-w-0 space-y-2">
    <legend class="text-sm font-medium text-tierra-700 dark:text-tierra-200">Por {{ nivel }}</legend>
    <FilaDeNivelDeAprobacion
      v-for="(escrito, indice) in estado"
      :key="indice"
      :numero="indice + 1"
      :nivel="escrito"
      @cambiar="conNivel(indice, $event)"
    />
    <BotonBase
      v-if="estado.length < 2"
      variante="fantasma"
      pequeno
      :icono="Plus"
      @click="cambiar([...estado, { desde: '', aprobadores: 2 }])"
    >
      Agregar segundo nivel
    </BotonBase>
    <BotonBase v-else variante="fantasma" pequeno :icono="Trash2" @click="cambiar(estado.slice(0, 1))">
      Quitar segundo nivel
    </BotonBase>
    <p v-if="incompleto" class="text-sm text-red-700 dark:text-red-400" role="alert">
      Escriba el monto de cada nivel, por ejemplo 5000.00.
    </p>
  </fieldset>
</template>
