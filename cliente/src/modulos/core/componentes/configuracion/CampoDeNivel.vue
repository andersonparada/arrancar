<script setup lang="ts">
import { RotateCcw, Save } from 'lucide-vue-next';
import { computed } from 'vue';
import { modulosCliente } from '@/modulos/indice';
import { hayAlgoQueGuardar } from '../../composables/configuracion/control-de-variable';
import { editorDeConfiguracion } from '../../composables/configuracion/editores-de-configuracion';
import type { NivelEditable, VariableConfiguracion } from '../../servicios/configuracion.api';
import BotonBase from '../BotonBase.vue';
import ControlDeNivel from './ControlDeNivel.vue';

/** El valor de una variable en un nivel (cuenta o empresa), con guardar (también con Intro) y volver a heredar. */
const props = defineProps<{
  variable: VariableConfiguracion;
  nivel: NivelEditable;
  /** Hay un cambio enviándose: no se admite otro. */
  ocupado?: boolean;
}>();
const emit = defineEmits<{ guardar: []; restablecer: [] }>();
const valor = defineModel<unknown>({ required: true });

const editable =
  props.variable.control.tipo !== 'otro' || !!editorDeConfiguracion(modulosCliente, props.variable.clave);
const sePuedeGuardar = computed(() => hayAlgoQueGuardar(props.variable, valor.value));
const guardar = () => !props.ocupado && sePuedeGuardar.value && emit('guardar');
</script>

<template>
  <form class="flex items-end gap-2" novalidate @submit.prevent="guardar">
    <ControlDeNivel v-model="valor" class="min-w-0 flex-1" :variable="variable" :nivel="nivel" />
    <BotonBase
      v-if="editable"
      tipo="submit"
      variante="secundario"
      :icono="Save"
      :deshabilitado="ocupado || !sePuedeGuardar"
      :aria-label="`Guardar por ${nivel}`"
      :title="sePuedeGuardar ? 'Guardar' : 'Cambie el valor para guardarlo'"
    />
    <BotonBase
      v-if="variable.valores[nivel] !== undefined"
      variante="fantasma"
      :icono="RotateCcw"
      :aria-label="`Quitar valor por ${nivel}`"
      title="Volver a heredar"
      :deshabilitado="ocupado"
      @click="emit('restablecer')"
    />
  </form>
</template>
