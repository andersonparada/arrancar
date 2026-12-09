<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { errorDeComponente } from '../../composables/productos/errores-de-combo';
import type { ComponenteEnEdicion } from '../../composables/productos/edicion-de-producto';

/** Las líneas de un combo: qué producto y cuántas unidades. Se pueden agregar y quitar sin salir del formulario. */
const props = defineProps<{
  opciones: OpcionBuscable<string | null>[];
  error?: string;
  /** Todos los errores del formulario: aquí se reparten los de `componentes.<n>.…` a su línea. */
  errores?: Record<string, string>;
}>();
const emit = defineEmits<{ agregar: []; quitar: [indice: number] }>();
const componentes = defineModel<ComponenteEnEdicion[]>({ required: true });

/** Los errores del servidor cuentan solo las líneas con producto (las vacías no se mandan). */
const errorDe = (indice: number, campo: 'cantidad' | 'productoId'): string | undefined =>
  errorDeComponente(props.errores ?? {}, componentes.value, { indice, campo });
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-medium text-tierra-800 dark:text-tierra-100">Componentes del combo</legend>
    <p class="text-xs text-tierra-600 dark:text-tierra-300">
      El precio del combo se reparte entre sus componentes. Un combo no puede llevar otro combo.
    </p>
    <ul class="space-y-3">
      <li
        v-for="(componente, indice) in componentes"
        :key="indice"
        class="grid grid-cols-[1fr_6rem_auto] items-end gap-2"
      >
        <CampoSelector
          v-model="componente.productoId"
          :etiqueta="`Producto ${indice + 1}`"
          :opciones="opciones"
          requerido
          :error="errorDe(indice, 'productoId')"
        />
        <CampoTexto
          v-model="componente.cantidad"
          etiqueta="Cantidad"
          modo-de-entrada="decimal"
          autocompletar="off"
          requerido
          :error="errorDe(indice, 'cantidad')"
        />
        <BotonBase
          variante="fantasma"
          :icono="Trash2"
          :deshabilitado="componentes.length === 1"
          :aria-label="`Quitar el producto ${indice + 1}`"
          @click="emit('quitar', indice)"
        />
      </li>
    </ul>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
    <BotonBase variante="secundario" pequeno :icono="Plus" @click="emit('agregar')">Agregar componente</BotonBase>
  </fieldset>
</template>
