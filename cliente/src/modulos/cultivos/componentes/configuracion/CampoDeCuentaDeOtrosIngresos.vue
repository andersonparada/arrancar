<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { NivelEditable, VariableConfiguracion } from '@/modulos/core/servicios/configuracion.api';
import { TEXTO_DEL_FALLO_DE_LAS_CUENTAS } from '../../composables/configuracion/reglas-de-subproducto-tras-cierre';
import { usarCuentasParaOtrosIngresos } from '../../composables/configuracion/usar-contexto-de-subproductos';

/**
 * Editor de `cultivos.cosechas.cuenta_otros_ingresos_subproductos`: solo ofrece cuentas de resultados, de detalle,
 * activas y acreedoras, por nombre. Si no se puede leer la nomenclatura (sin permiso, Contabilidad apagada o sin señal) lo dice y no deja escribir un identificador.
 */
defineProps<{ variable: VariableConfiguracion; nivel: NivelEditable }>();
const valor = defineModel<unknown>({ required: true });
const { opciones, cargando, fallo } = usarCuentasParaOtrosIngresos();
const todas = computed(() => [{ valor: null, texto: 'Sin cuenta' }, ...opciones.value]);
</script>

<template>
  <p v-if="fallo" class="text-sm text-amber-800 dark:text-amber-300" role="note">
    {{ TEXTO_DEL_FALLO_DE_LAS_CUENTAS[fallo] }}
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
