<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { Trash2 } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { ProductoDeRecetaEditado } from '../../../composables/recetas/edicion-de-receta';
import type { CatalogosDeReceta } from '../../../composables/recetas/usar-catalogos-de-receta';
import { CLASES_DE_PRODUCTO } from '../../../textos';
import { unidadEnSingular } from '@/modulos/core/utilidades/unidades';
import PrecioDeProducto from './PrecioDeProducto.vue';

/** Un corte o producto que suele salir, con su precio y cuánto dura. */
const props = defineProps<{ numero: number; catalogos: CatalogosDeReceta }>();
const emit = defineEmits<{ quitar: [] }>();
const producto = defineModel<ProductoDeRecetaEditado>({ required: true });
const cambiar = (datos: Partial<ProductoDeRecetaEditado>): void =>
  void (producto.value = { ...producto.value, ...datos });
const veCostos = usarSesion().puede('produccion.costos.ver');
const unidades = computed(() => props.catalogos.unidadesDe(producto.value.articuloId));
const base = computed(() => {
  const nombre = props.catalogos.unidadBaseDe(producto.value.articuloId)?.nombre;
  return nombre && unidadEnSingular(nombre);
});
const clases = Object.entries(CLASES_DE_PRODUCTO).map(([valor, texto]) => ({ valor, texto }));

function elegir(articuloId: string | null): void {
  cambiar({ articuloId, unidadId: props.catalogos.articulo(articuloId)?.unidadBaseId ?? null });
  if (articuloId) void props.catalogos.traerEmpaques(articuloId);
}
onMounted(() => producto.value.articuloId && props.catalogos.traerEmpaques(producto.value.articuloId));
</script>

<template>
  <TarjetaBase class="space-y-3">
    <div class="flex items-center justify-between gap-2">
      <h3 class="font-semibold">Producto {{ numero }}</h3>
      <BotonBase variante="fantasma" pequeno :icono="Trash2" @click="emit('quitar')">Quitar</BotonBase>
    </div>
    <CampoSelector
      :model-value="producto.articuloId"
      etiqueta="Artículo"
      :opciones="catalogos.articulos(producto.articuloId)"
      texto-vacio="Elija el artículo"
      @update:model-value="elegir($event ?? null)"
    />
    <div class="grid grid-cols-2 gap-3">
      <CampoSelector
        :model-value="producto.unidadId"
        etiqueta="Se anota en"
        :opciones="unidades"
        texto-vacio="—"
        @update:model-value="cambiar({ unidadId: $event ?? null })"
      />
      <CampoTexto
        :model-value="producto.diasDeVida"
        etiqueta="Dura (días)"
        ayuda="Opcional."
        modo-de-entrada="numeric"
        @update:model-value="cambiar({ diasDeVida: ($event ?? '').replace(/\D/g, '') })"
      />
    </div>
    <CampoSelector
      :model-value="producto.clase"
      etiqueta="¿Qué es?"
      :opciones="clases"
      @update:model-value="cambiar({ clase: $event as ProductoDeRecetaEditado['clase'] })"
    />
    <PrecioDeProducto v-if="veCostos" v-model="producto" :unidad="base" />
  </TarjetaBase>
</template>
