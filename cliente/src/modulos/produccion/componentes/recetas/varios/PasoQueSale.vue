<script setup lang="ts">
import { computed } from 'vue';
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  productoDeRecetaNuevo,
  type EdicionDeReceta,
  type ProductoDeRecetaEditado,
} from '../../../composables/recetas/edicion-de-receta';
import { preguntaDeLoNormal } from '../../../composables/recetas/pregunta-de-lo-normal';
import type { CatalogosDeReceta } from '../../../composables/recetas/usar-catalogos-de-receta';
import ProductoDeReceta from './ProductoDeReceta.vue';

/** Lo que suele salir: cortes o productos buenos y lo de poco valor, y lo que normalmente se aprovecha. */
const props = defineProps<{ catalogos: CatalogosDeReceta }>();
const edicion = defineModel<EdicionDeReceta>({ required: true });
const cambiar = (datos: Partial<EdicionDeReceta>): void => void (edicion.value = { ...edicion.value, ...datos });
const poner = (clave: number, nuevo: ProductoDeRecetaEditado): void =>
  cambiar({ productos: edicion.value.productos.map((p) => (p.clave === clave ? nuevo : p)) });
const quitar = (clave: number): void =>
  cambiar({ productos: edicion.value.productos.filter((p) => p.clave !== clave) });
const normal = computed(() => preguntaDeLoNormal(edicion.value, props.catalogos));
const borrado = computed(() => edicion.value.seBorroLoNormal && !edicion.value.rendimientoNormal);
const AVISO_DE_BORRADO = 'Cambió la unidad o el artículo: escriba de nuevo lo normal, o déjelo vacío.';
</script>

<template>
  <div class="space-y-4">
    <ProductoDeReceta
      v-for="(producto, posicion) in edicion.productos"
      :key="producto.clave"
      :model-value="producto"
      :numero="posicion + 1"
      :catalogos="catalogos"
      @update:model-value="poner(producto.clave, $event!)"
      @quitar="quitar(producto.clave)"
    />
    <BotonBase
      variante="secundario"
      :icono="Plus"
      @click="cambiar({ productos: [...edicion.productos, productoDeRecetaNuevo()] })"
    >
      Agregar otro producto
    </BotonBase>
    <CampoTexto
      :model-value="edicion.rendimientoNormal"
      :etiqueta="normal.etiqueta"
      :ayuda="borrado ? AVISO_DE_BORRADO : normal.ayuda"
      modo-de-entrada="decimal"
      @update:model-value="cambiar({ rendimientoNormal: $event ?? '' })"
    />
  </div>
</template>
