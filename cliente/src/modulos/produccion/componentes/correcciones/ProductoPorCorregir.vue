<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { cantidadCon } from '../../composables/lotes/textos-de-varios';
import { resumenDeFila, type FilaPorCorregir } from '../../composables/correcciones/edicion-de-correccion';

/** Un producto del lote: lo que está anotado y, al lado, el peso correcto si estaba mal. */
const props = defineProps<{ fila: FilaPorCorregir; error?: string }>();
const correcto = defineModel<string>({ required: true });
</script>

<template>
  <TarjetaBase>
    <p class="font-semibold break-words">{{ props.fila.nombre }}</p>
    <p class="mb-2 text-sm text-tierra-600 dark:text-tierra-300">
      Anotado: {{ cantidadCon(props.fila.anotado, props.fila.unidadNombre) }}
    </p>
    <CampoTexto
      :model-value="correcto"
      :etiqueta="`Correcto (${props.fila.unidadNombre}): ${props.fila.nombre}`"
      modo-de-entrada="decimal"
      autocompletar="off"
      placeholder="Déjelo vacío si está bien"
      :error="error"
      @update:model-value="correcto = $event ?? ''"
    />
    <p v-if="resumenDeFila(props.fila)" class="mt-2 text-sm font-medium" role="status">
      {{ resumenDeFila(props.fila) }}
    </p>
  </TarjetaBase>
</template>
