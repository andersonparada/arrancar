<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { MAXIMO_POR_CAMBIO, resumenDeVenderSinControl } from '../../composables/productos/cambio-de-existencia';
import type { Producto } from '../../servicios/productos.api';

/** Elegir en lote qué productos se seguirán vendiendo sin descontar existencia; vienen todos marcados. */
const props = defineProps<{ abierta: boolean; productos: Producto[]; enviando: boolean }>();
const emit = defineEmits<{ confirmar: [productoIds: string[]]; cerrar: [] }>();

const elegidos = ref<string[]>([]);
// Con más productos que el máximo por cambio se marcan los primeros; los demás van en otra tanda.
const marcables = computed(() => props.productos.slice(0, MAXIMO_POR_CAMBIO).map((producto) => producto.id));
const marcarTodos = () => (elegidos.value = [...marcables.value]);
watch(
  () => props.abierta,
  (abierta) => abierta && marcarTodos(),
);
const todos = computed(() => elegidos.value.length === marcables.value.length);
const sePuede = computed(() => elegidos.value.length > 0 && elegidos.value.length <= MAXIMO_POR_CAMBIO);
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Vender sin control de existencia" @cerrar="emit('cerrar')">
    <form id="formulario-sin-control" class="space-y-3" @submit.prevent="emit('confirmar', elegidos)">
      <BotonBase variante="fantasma" pequeno @click="todos ? (elegidos = []) : marcarTodos()">
        {{ todos ? 'Desmarcar todos' : 'Marcar todos' }}
      </BotonBase>
      <ul
        class="divide-y divide-tierra-100 rounded-lg ring-1 ring-tierra-200 dark:divide-tierra-800 dark:ring-tierra-700"
      >
        <li v-for="producto in productos" :key="producto.id">
          <label class="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2">
            <input
              v-model="elegidos"
              type="checkbox"
              :value="producto.id"
              class="size-5 rounded border-tierra-300 text-campo-700 focus:ring-campo-500"
            />
            <span class="min-w-0 break-words">{{ producto.nombre }}</span>
          </label>
        </li>
      </ul>
      <p role="status" class="text-sm font-medium">{{ resumenDeVenderSinControl(elegidos.length) }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-sin-control" :cargando="enviando" :deshabilitado="!sePuede">
        Vender sin control ({{ elegidos.length }})
      </BotonBase>
    </template>
  </VentanaModal>
</template>
