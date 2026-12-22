<script setup lang="ts">
import { RotateCcw, Save } from 'lucide-vue-next';
import { computed, defineAsyncComponent } from 'vue';
import { modulosCliente } from '@/modulos/indice';
import { editorDeConfiguracion } from '../../composables/configuracion/editores-de-configuracion';
import type { NivelEditable, VariableConfiguracion } from '../../servicios/configuracion.api';
import BotonBase from '../BotonBase.vue';
import CampoInterruptor from '../CampoInterruptor.vue';
import CampoTexto from '../CampoTexto.vue';

/** El valor de una variable en un nivel (cuenta o empresa), con guardar y volver a heredar. */
const props = defineProps<{ variable: VariableConfiguracion; nivel: NivelEditable }>();
const emit = defineEmits<{ guardar: []; restablecer: [] }>();
const valor = defineModel<unknown>({ required: true });

const cargadorDelEditor = editorDeConfiguracion(modulosCliente, props.variable.clave);
/** El editor propio que un módulo aporta para esta variable, si lo hay. */
const Editor = computed(() => (cargadorDelEditor ? defineAsyncComponent(cargadorDelEditor) : null));
const tipo = typeof props.variable.predeterminado;
/** Un texto largo (por ejemplo, el mensaje del aviso de pago) se edita en varias líneas. */
const esTextoLargo = tipo === 'string' && String(props.variable.predeterminado).length > 80;
const heredado = `Heredado: ${props.variable.valores.instalacion ?? props.variable.predeterminado}`;
</script>

<template>
  <div class="flex items-end gap-2">
    <component :is="Editor" v-if="Editor" v-model="valor" class="flex-1" :variable="variable" :nivel="nivel" />
    <CampoInterruptor
      v-else-if="tipo === 'boolean'"
      :model-value="Boolean(valor)"
      class="flex-1"
      :etiqueta="`Por ${nivel}`"
      @update:model-value="valor = $event"
    />
    <CampoTexto
      v-else
      :model-value="(valor as string | number | null) ?? null"
      class="flex-1"
      :etiqueta="`Por ${nivel}`"
      :tipo="tipo === 'number' ? 'number' : 'text'"
      :multilinea="esTextoLargo"
      :placeholder="heredado"
      @update:model-value="valor = $event"
    />
    <BotonBase variante="secundario" :icono="Save" :aria-label="`Guardar por ${nivel}`" @click="emit('guardar')" />
    <BotonBase
      v-if="variable.valores[nivel] !== undefined"
      variante="fantasma"
      :icono="RotateCcw"
      :aria-label="`Quitar valor por ${nivel}`"
      title="Volver a heredar"
      @click="emit('restablecer')"
    />
  </div>
</template>
