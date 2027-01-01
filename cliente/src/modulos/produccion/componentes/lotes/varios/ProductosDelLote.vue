<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { ProductoEditado } from '../../../composables/lotes/edicion-de-lote';
import { productoExtra } from '../../../composables/lotes/lote-de-varios';
import type { PropuestaDeLote } from '../../../servicios/lotes.api';
import ProductoDelLote from './ProductoDelLote.vue';

/** «¿Qué salió?»: la lista ya puesta; con «siguiente» o Enter se pasa a la casilla de abajo. */
const props = defineProps<{
  otros: NonNullable<PropuestaDeLote['otrosArticulos']>;
  errores: Record<string, string>;
  /** Mayor que cero tras «Anoté mal»: se señalan los pesos para corregirlos. */
  revisar?: number;
}>();
const productos = defineModel<ProductoEditado[]>({ required: true });
const agregando = ref(false);
const lista = ref<HTMLElement | null>(null);
const disponibles = computed(() => {
  const puestos = new Set(productos.value.map((p) => p.articuloId));
  return props.otros
    .filter((o) => !puestos.has(o.articuloId))
    .map((o) => ({ valor: o.articuloId as string | null, texto: o.articuloNombre }));
});

const poner = (posicion: number, nuevo: ProductoEditado): void => {
  productos.value = productos.value.map((p, i) => (i === posicion ? nuevo : p));
};
const quitar = (posicion: number): void => void (productos.value = productos.value.filter((_, i) => i !== posicion));

function agregar(articuloId: string | null | undefined): void {
  const articulo = props.otros.find((o) => o.articuloId === articuloId);
  if (!articulo) return;
  productos.value = [...productos.value, productoExtra(articulo)];
  agregando.value = false;
}

watch(
  () => props.revisar,
  async (veces) => {
    if (!veces) return;
    await nextTick();
    const casillas = [...(lista.value?.querySelectorAll<HTMLInputElement>('input[data-peso]') ?? [])];
    const primera = casillas.find((casilla) => casilla.value) ?? casillas[0];
    primera?.focus({ preventScroll: true });
    primera?.select();
    lista.value?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  },
);

function siguiente(evento: KeyboardEvent): void {
  const casillas = [...(lista.value?.querySelectorAll<HTMLInputElement>('input[data-peso]') ?? [])];
  const actual = casillas.indexOf(evento.target as HTMLInputElement);
  if (actual < 0) return;
  evento.preventDefault();
  const sigue = casillas[actual + 1];
  if (sigue) sigue.focus();
  else (evento.target as HTMLInputElement).blur();
}
</script>

<template>
  <section ref="lista" aria-labelledby="que-salio" @keydown.enter="siguiente">
    <h2 id="que-salio" class="font-semibold">¿Qué salió?</h2>
    <p class="text-xs text-tierra-600 dark:text-tierra-300">Lo que no salió, déjelo vacío.</p>
    <p v-if="revisar" class="rounded-lg bg-trigo-300/25 p-2 text-sm ring-1 ring-trigo-500" role="alert">
      Revise lo que pesó cada producto y cuánto usó arriba, y corrija lo que anotó mal.
    </p>
    <p v-if="errores.productos" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.productos }}</p>
    <ul class="divide-y divide-tierra-100 dark:divide-tierra-800">
      <ProductoDelLote
        v-for="(producto, posicion) in productos"
        :key="producto.articuloId"
        :model-value="producto"
        :error="errores[`producto-${producto.articuloId}`]"
        @update:model-value="poner(posicion, $event!)"
        @quitar="quitar(posicion)"
      />
    </ul>
    <CampoSelector
      v-if="agregando"
      :model-value="null"
      etiqueta="¿Qué más salió?"
      :opciones="disponibles"
      texto-vacio="Elija el artículo"
      @update:model-value="agregar($event)"
    />
    <BotonBase v-else-if="disponibles.length" variante="fantasma" pequeno :icono="Plus" @click="agregando = true">
      Agregar otro producto
    </BotonBase>
    <p v-else class="text-xs text-tierra-600 dark:text-tierra-300">
      ¿Salió algo que no está en la lista? Agréguelo a la receta con su precio.
    </p>
  </section>
</template>
