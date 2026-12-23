<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import {
  heredadoDe,
  opcionesPorNombre,
  textoDelValor,
} from '@/modulos/core/composables/configuracion/control-de-variable';
import type { NivelEditable, VariableConfiguracion } from '@/modulos/core/servicios/configuracion.api';
import {
  avisoDeSubproductosContradictorios,
  ayudaDeSubproductoTrasCierre,
} from '../../composables/configuracion/reglas-de-subproducto-tras-cierre';
import { usarContextoDeSubproductos } from '../../composables/configuracion/usar-contexto-de-subproductos';

/**
 * Editor de `cultivos.cosechas.subproducto_tras_cierre`: la ayuda de «otros ingresos» pide enlazar su cuenta (con
 * contabilidad activa) y lleva la advertencia del 31 de diciembre; sin bloquear, avisa si se contradice con el subproducto suelto.
 */
const props = defineProps<{ variable: VariableConfiguracion; nivel: NivelEditable }>();
const valor = defineModel<unknown>({ required: true });
const contexto = usarContextoDeSubproductos();
const { moduloActivo } = usarSesion();
const opciones = computed(() => {
  const { control } = props.variable;
  const heredado = heredadoDe(props.variable, props.nivel);
  const fijas = control.tipo === 'opcion' ? opcionesPorNombre(control.opciones) : [];
  return [
    { valor: null, texto: `Heredado: ${textoDelValor(props.variable, heredado)}` },
    ...fijas.map((o) => ({ valor: String(o.valor), texto: o.etiqueta })),
  ];
});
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
      :ayuda="ayudaDeSubproductoTrasCierre(valor ?? variable.efectivo, moduloActivo('contabilidad'))"
      @update:model-value="valor = $event"
    />
    <p v-if="aviso" class="text-sm text-amber-800 dark:text-amber-300" role="note">{{ aviso }}</p>
  </div>
</template>
