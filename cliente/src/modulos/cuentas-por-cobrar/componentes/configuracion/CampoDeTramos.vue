<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { usarEstadoDeEditor } from '@/modulos/core/composables/configuracion/usar-estado-de-editor';
import type { NivelEditable, VariableConfiguracion } from '@/modulos/core/servicios/configuracion.api';
import { textoDeTramos, tramosDesdeTexto } from '../../composables/configuracion/tramos';

/** Editor de `cuentas-por-cobrar.antiguedad.tramos`: los días separados por comas. */
const props = defineProps<{ variable: VariableConfiguracion; nivel: NivelEditable }>();
const valor = defineModel<unknown>({ required: true });
const { estado, cambiar, incompleto } = usarEstadoDeEditor(props, valor, {
  desde: textoDeTramos,
  hacia: tramosDesdeTexto,
});
</script>

<template>
  <CampoTexto
    :model-value="estado"
    :etiqueta="`Por ${nivel}`"
    modo-de-entrada="text"
    ayuda="Días separados por comas, de menor a mayor. Por ejemplo: 30, 60, 90."
    :error="incompleto ? 'Escriba números enteros mayores que cero, separados por comas.' : undefined"
    @update:model-value="cambiar(String($event ?? ''))"
  />
</template>
