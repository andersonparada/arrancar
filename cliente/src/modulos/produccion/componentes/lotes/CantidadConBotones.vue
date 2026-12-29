<script setup lang="ts">
import { Minus, Plus } from 'lucide-vue-next';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { mover } from '../../composables/cantidades';

/** Una cantidad que se escribe o se ajusta con − y +, con botones del tamaño de un dedo. */
const props = defineProps<{ etiqueta: string; paso: number; ayuda?: string; error?: string }>();
const modelo = defineModel<string>({ required: true });
const cambiar = (sentido: 1 | -1): void => void (modelo.value = mover(modelo.value, props.paso, sentido));
const BOTON =
  'flex size-11 shrink-0 items-center justify-center rounded-lg bg-white ring-1 ring-tierra-200 hover:bg-tierra-100 focus-visible:outline-2 focus-visible:outline-campo-500 dark:bg-tierra-800 dark:ring-tierra-700 dark:hover:bg-tierra-700';
</script>

<template>
  <div class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2">
    <button type="button" :class="[BOTON, 'mt-6.5']" :aria-label="`Menos: ${etiqueta}`" @click="cambiar(-1)">
      <Minus class="size-4" aria-hidden="true" />
    </button>
    <CampoTexto
      :model-value="modelo"
      :etiqueta="etiqueta"
      :ayuda="ayuda"
      :error="error"
      modo-de-entrada="decimal"
      @update:model-value="modelo = $event ?? ''"
    />
    <button type="button" :class="[BOTON, 'mt-6.5']" :aria-label="`Más: ${etiqueta}`" @click="cambiar(1)">
      <Plus class="size-4" aria-hidden="true" />
    </button>
  </div>
</template>
