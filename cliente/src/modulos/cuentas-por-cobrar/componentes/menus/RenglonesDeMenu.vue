<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { renglonVacio, type RenglonEnEdicion } from '../../composables/menus/edicion-de-menu';

/** Los productos del menú: cada uno con su precio del día y su cupo, ambos opcionales. */
defineProps<{ productos: OpcionDeRegistro[] }>();
const renglones = defineModel<RenglonEnEdicion[]>({ required: true });

const quitar = (indice: number) => (renglones.value = renglones.value.filter((_, i) => i !== indice));
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-semibold">Productos del menú</legend>
    <div
      v-for="(renglon, indice) in renglones"
      :key="indice"
      class="grid gap-3 rounded-lg p-3 ring-1 ring-tierra-200 sm:grid-cols-[minmax(0,1fr)_8rem_6rem_auto] sm:items-end dark:ring-tierra-700"
    >
      <CampoSelector
        v-model="renglon.productoId"
        :etiqueta="`Producto ${indice + 1}`"
        :opciones="productos"
        requerido
      />
      <CampoTexto
        v-model="renglon.precioDelDia"
        etiqueta="Precio del día"
        tipo="number"
        paso="any"
        modo-de-entrada="decimal"
      />
      <CampoTexto v-model="renglon.cupo" etiqueta="Cupo" tipo="number" modo-de-entrada="numeric" />
      <BotonBase
        variante="fantasma"
        :icono="Trash2"
        :aria-label="`Quitar el producto ${indice + 1}`"
        @click="quitar(indice)"
      />
    </div>
    <p class="text-xs text-tierra-600 dark:text-tierra-300">
      Sin precio del día se cobra el precio del producto. El cupo solo avisa cuando se agota.
    </p>
    <BotonBase variante="secundario" pequeno :icono="Plus" @click="renglones = [...renglones, renglonVacio()]">
      Agregar producto
    </BotonBase>
  </fieldset>
</template>
