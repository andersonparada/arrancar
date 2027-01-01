<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ChevronDown, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { conCeroAntesDelPunto, sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { esPositiva } from '../../../composables/cantidades';
import type { ProductoEditado } from '../../../composables/lotes/edicion-de-lote';
import { venceDe } from '../../../composables/lotes/lote-de-varios';
import { unidadEnPlural } from '@/modulos/core/utilidades/unidades';
import SelectorDeCausa from '../SelectorDeCausa.vue';
import ClaseDeExtra from './ClaseDeExtra.vue';

/** Un corte o producto: su nombre y una casilla grande para lo que pesó. Lo demás, al tocar el nombre. */
const props = defineProps<{ error?: string }>();
const emit = defineEmits<{ quitar: [] }>();
const producto = defineModel<ProductoEditado>({ required: true });
const cambiar = (datos: Partial<ProductoEditado>): void => void (producto.value = { ...producto.value, ...datos });
const numero = (evento: Event): string => conCeroAntesDelPunto(sinMiles((evento.target as HTMLInputElement).value));
const pideFecha = computed(
  () => producto.value.llevaVencimiento && !venceDe(producto.value) && esPositiva(producto.value.buena),
);
const abierto = ref(false);
watch(
  () => !!props.error || pideFecha.value || esPositiva(producto.value.danada),
  (debe) => (abierto.value ||= debe),
  { immediate: true },
);
</script>

<template>
  <li class="py-2">
    <div class="flex items-center gap-2">
      <button
        type="button"
        class="flex min-h-12 min-w-0 flex-1 items-center gap-1 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-campo-500"
        :aria-expanded="abierto"
        @click="abierto = !abierto"
      >
        <span class="min-w-0 break-words font-medium">{{ producto.nombre }}</span>
        <ChevronDown class="size-4 shrink-0 text-tierra-400" :class="{ 'rotate-180': abierto }" aria-hidden="true" />
      </button>
      <input
        :value="producto.buena"
        data-peso
        type="text"
        inputmode="decimal"
        enterkeyhint="next"
        autocomplete="off"
        :aria-label="`${producto.nombre}, cuánto salió en ${unidadEnPlural(producto.unidadNombre)}`"
        :aria-invalid="!!error"
        class="h-12 w-24 shrink-0 rounded-lg border-0 bg-white px-3 text-right text-xl tabular-nums ring-1 ring-tierra-200 focus:ring-2 focus:ring-campo-500 aria-invalid:ring-red-500 dark:bg-tierra-800 dark:ring-tierra-700"
        @input="cambiar({ buena: numero($event) })"
      />
      <span class="w-14 shrink-0 text-xs break-words text-tierra-600 dark:text-tierra-300">{{
        unidadEnPlural(producto.unidadNombre)
      }}</span>
    </div>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400">{{ error }}</p>
    <div v-if="abierto" class="space-y-3 pt-2 pl-3">
      <ClaseDeExtra
        v-if="producto.extra"
        :model-value="producto.clase"
        :nombre="producto.nombre"
        @update:model-value="cambiar({ clase: $event! })"
      />
      <CampoTexto
        :model-value="producto.danada"
        :etiqueta="`Se dañó una parte (${unidadEnPlural(producto.unidadNombre)})`"
        ayuda="No la cuente entre lo bueno."
        modo-de-entrada="decimal"
        @update:model-value="cambiar({ danada: $event ?? '' })"
      />
      <SelectorDeCausa
        v-if="esPositiva(producto.danada)"
        :model-value="producto.causa"
        :etiqueta="`Por qué se dañó: ${producto.nombre}`"
        @update:model-value="cambiar({ causa: $event })"
      />
      <CampoTexto
        v-if="producto.llevaVencimiento"
        :model-value="venceDe(producto)"
        :etiqueta="`Vence el (${producto.nombre})`"
        tipo="date"
        @update:model-value="cambiar({ venceEl: $event ?? '' })"
      />
      <BotonBase v-if="producto.extra" variante="fantasma" pequeno :icono="Trash2" @click="emit('quitar')">
        Quitar {{ producto.nombre }}
      </BotonBase>
    </div>
  </li>
</template>
