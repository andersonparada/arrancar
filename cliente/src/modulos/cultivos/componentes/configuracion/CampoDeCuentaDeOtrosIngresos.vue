<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { NivelEditable, VariableConfiguracion } from '@/modulos/core/servicios/configuracion.api';
import { usarCuentasParaOtrosIngresos } from '../../composables/configuracion/usar-contexto-de-subproductos';

/**
 * Editor de `cultivos.cosechas.cuenta_otros_ingresos_subproductos`: solo ofrece cuentas de resultados, de detalle,
 * activas y acreedoras, por nombre. Sin permiso para ver la nomenclatura lo dice y no deja escribir un identificador.
 */
defineProps<{ variable: VariableConfiguracion; nivel: NivelEditable }>();
const valor = defineModel<unknown>({ required: true });
const { opciones, cargando, sinPermiso } = usarCuentasParaOtrosIngresos();
const todas = computed(() => [{ valor: null, texto: 'Sin cuenta' }, ...opciones.value]);
</script>

<template>
  <p v-if="sinPermiso" class="text-sm text-amber-800 dark:text-amber-300" role="note">
    Para elegir la cuenta necesita poder ver el plan de cuentas de Contabilidad. Pídaselo a quien administra la empresa.
  </p>
  <CampoSelector
    v-else
    :model-value="(valor as string | null) ?? null"
    :etiqueta="`Cuenta de otros ingresos por ${nivel}`"
    :opciones="todas"
    :deshabilitado="cargando"
    ayuda="Solo se ofrecen cuentas de resultados, de detalle, activas y acreedoras. Sin esta cuenta no se puede recibir el subproducto como otros ingresos."
    @update:model-value="valor = $event"
  />
</template>
