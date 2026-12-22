<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { NivelEditable, VariableConfiguracion } from '@/modulos/core/servicios/configuracion.api';
import {
  avisoDeSubproductosContradictorios,
  ayudaDeSubproductoTrasCierre,
  opcionesDeSubproductoTrasCierre,
  textoDeLaOpcionHeredada,
} from '../../composables/configuracion/reglas-de-subproducto-tras-cierre';
import { usarContextoDeSubproductos } from '../../composables/configuracion/usar-contexto-de-subproductos';

/**
 * Editor de `cultivos.cosechas.subproducto_tras_cierre`: la ayuda de «otros ingresos» pide enlazar su cuenta en
 * Contabilidad y lleva la advertencia del 31 de diciembre; sin bloquear, avisa si se contradice con el subproducto suelto.
 */
const props = defineProps<{ variable: VariableConfiguracion; nivel: NivelEditable }>();
const valor = defineModel<unknown>({ required: true });
const contexto = usarContextoDeSubproductos();
const opciones = computed(() => [
  { valor: null, texto: textoDeLaOpcionHeredada(props.variable.efectivo) },
  ...opcionesDeSubproductoTrasCierre(),
]);
const aviso = computed(() =>
  avisoDeSubproductosContradictorios(contexto.subproductoAparte.value, valor.value ?? props.variable.efectivo),
);
</script>

<template>
  <div class="space-y-2">
    <CampoSelector
      :model-value="(valor as string | null) ?? null"
      :etiqueta="`Por ${nivel}`"
      :opciones="opciones"
      :ayuda="ayudaDeSubproductoTrasCierre(valor ?? variable.efectivo)"
      @update:model-value="valor = $event"
    />
    <p v-if="aviso" class="text-sm text-amber-800 dark:text-amber-300" role="note">{{ aviso }}</p>
  </div>
</template>
