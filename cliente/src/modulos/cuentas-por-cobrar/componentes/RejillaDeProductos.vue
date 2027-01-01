<script setup lang="ts">
import { ref } from 'vue';
import { PackageSearch, ScanBarcode } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import LectorDeCodigos from '@/modulos/core/componentes/LectorDeCodigos.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EstadoDeProducto } from '../composables/existencias-del-mostrador';
import type { ProductoDelMostrador } from '../servicios/mostrador.api';

/** Lo que se vende: buscador, categorías, lector de códigos y un botón grande por producto. Tocar uno lo suma al carrito. */
defineProps<{
  productos: ProductoDelMostrador[];
  categorias: string[];
  hayProductos: boolean;
  pausado: boolean;
  estados: ReadonlyMap<string, EstadoDeProducto>;
  porMonto: ReadonlyMap<string, unknown>;
}>();
const texto = defineModel<string>('texto', { required: true });
const categoria = defineModel<string | null>('categoria', { required: true });
defineEmits<{ elegir: [producto: ProductoDelMostrador]; leido: [codigo: string]; monto: [productoId: string] }>();

const escaneando = ref(false);
const claseDeCategoria = (activa: boolean) =>
  activa
    ? 'bg-campo-700 text-white dark:bg-campo-600'
    : 'bg-white text-tierra-800 ring-1 ring-tierra-200 dark:bg-tierra-800 dark:text-tierra-100 dark:ring-tierra-700';
</script>

<template>
  <section aria-label="Productos" class="space-y-3 print:hidden">
    <div class="flex items-end gap-2">
      <div class="min-w-0 flex-1">
        <CampoTexto v-model="texto" etiqueta="Buscar producto o código" tipo="search" sin-correccion />
      </div>
      <BotonBase
        variante="secundario"
        :icono="ScanBarcode"
        :aria-pressed="escaneando"
        aria-label="Escanear un código de barras"
        @click="escaneando = !escaneando"
      />
    </div>
    <LectorDeCodigos v-if="escaneando" :pausado="pausado" @leido="$emit('leido', $event)" />

    <div
      v-if="categorias.length > 0"
      class="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
      role="group"
      aria-label="Categorías"
    >
      <button
        type="button"
        class="min-h-10 shrink-0 rounded-full px-4 text-sm font-medium"
        :class="claseDeCategoria(categoria === null)"
        :aria-pressed="categoria === null"
        @click="categoria = null"
      >
        Todo
      </button>
      <button
        v-for="nombre in categorias"
        :key="nombre"
        type="button"
        class="min-h-10 shrink-0 rounded-full px-4 text-sm font-medium"
        :class="claseDeCategoria(categoria === nombre)"
        :aria-pressed="categoria === nombre"
        @click="categoria = categoria === nombre ? null : nombre"
      >
        {{ nombre }}
      </button>
    </div>

    <ul v-if="productos.length > 0" class="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
      <li v-for="producto in productos" :key="producto.id" class="flex flex-col gap-1">
        <button
          type="button"
          class="flex min-h-20 w-full flex-1 flex-col justify-between rounded-xl bg-white p-3 text-left ring-1 ring-tierra-200 transition active:scale-[0.98] hover:ring-campo-500 aria-disabled:bg-tierra-100 aria-disabled:hover:ring-tierra-200 dark:bg-tierra-800 dark:ring-tierra-700 dark:aria-disabled:bg-tierra-900"
          :aria-disabled="!!estados.get(producto.id)?.bloqueo || undefined"
          @click="$emit('elegir', producto)"
        >
          <span class="line-clamp-2 break-words text-sm font-medium">{{ producto.nombre }}</span>
          <span class="mt-1 text-sm font-semibold tabular-nums text-campo-800 dark:text-campo-300">{{
            producto.precioAlVender ? 'Precio pactado' : formatearMonto(producto.precio)
          }}</span>
          <span
            v-if="estados.get(producto.id)?.bloqueo ?? estados.get(producto.id)?.nota"
            class="mt-1 text-xs"
            :class="
              estados.get(producto.id)?.alerta
                ? 'text-amber-800 dark:text-amber-300'
                : 'text-tierra-600 dark:text-tierra-300'
            "
            >{{ estados.get(producto.id)?.bloqueo ?? estados.get(producto.id)?.nota }}</span
          >
        </button>
        <button
          v-if="porMonto.has(producto.id)"
          type="button"
          class="min-h-11 w-full rounded-lg bg-tierra-100 text-sm font-medium hover:bg-tierra-200 dark:bg-tierra-700 dark:hover:bg-tierra-600"
          :aria-label="`Vender ${producto.nombre} por monto`"
          @click="$emit('monto', producto.id)"
        >
          Por monto (Q)
        </button>
      </li>
    </ul>
    <EstadoVacio
      v-else-if="hayProductos"
      :icono="PackageSearch"
      titulo="Ningún producto coincide"
      descripcion="Pruebe con otra palabra, o toque «Todo» para ver todas las categorías."
    />
    <EstadoVacio
      v-else
      :icono="PackageSearch"
      titulo="Todavía no hay productos para vender"
      descripcion="Pida a quien administra que los registre en Productos. Sin precio no se pueden vender."
    />
  </section>
</template>
