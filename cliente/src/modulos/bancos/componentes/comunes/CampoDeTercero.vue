<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import {
  AYUDA_SI_LO_PIDE,
  ETIQUETA_DE_TERCERO,
  opcionesDeTercero,
} from '../../composables/comunes/tercero-del-movimiento';
import { usarTercerosDelMovimiento } from '../../composables/comunes/usar-terceros-del-movimiento';

/**
 * De quién es el dinero (CT-TER-B), siempre opcional. Para no estorbar, solo es un botón discreto salvo que el concepto
 * lo pida o ya haya uno indicado. Sin Terceros no aparece.
 */
const props = defineProps<{
  conceptoId: string | null;
  guardado?: { id: string | null; nombre: string | null };
  error?: string;
}>();
const terceroId = defineModel<string | null>({ required: true });
const { disponible, terceros, loPide } = usarTercerosDelMovimiento();
const pedido = ref(false);
const sugerido = computed(() => loPide(props.conceptoId));
const conSelector = computed(() => pedido.value || sugerido.value || !!terceroId.value || !!props.guardado?.id);
const opciones = computed(() => opcionesDeTercero(terceros.value, props.guardado ?? { id: null, nombre: null }));
</script>

<template>
  <template v-if="disponible">
    <CampoSelector
      v-if="conSelector"
      v-model="terceroId"
      :etiqueta="ETIQUETA_DE_TERCERO"
      :opciones="opciones"
      :ayuda="sugerido && !terceroId ? AYUDA_SI_LO_PIDE : undefined"
      :error="error"
    />
    <BotonBase v-else variante="fantasma" pequeno @click="pedido = true"> Indicar cliente, proveedor u otro </BotonBase>
  </template>
</template>
