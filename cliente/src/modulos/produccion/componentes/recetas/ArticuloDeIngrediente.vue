<script setup lang="ts">
import { computed, onMounted } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { ArticuloEditado } from '../../composables/recetas/edicion-de-receta';
import type { CatalogosDeReceta } from '../../composables/recetas/usar-catalogos-de-receta';

/** Un artículo de un ingrediente: cuál, cuánto, en qué unidad y cuánto se pierde al limpiarlo. */
const props = defineProps<{ etiqueta: string; catalogos: CatalogosDeReceta }>();
const articulo = defineModel<ArticuloEditado>({ required: true });
const cambiar = (datos: Partial<ArticuloEditado>): void => void (articulo.value = { ...articulo.value, ...datos });
const unidades = computed(() => props.catalogos.unidadesDe(articulo.value.articuloId));

function elegir(articuloId: string | null): void {
  cambiar({ articuloId, unidadId: props.catalogos.articulo(articuloId)?.unidadBaseId ?? null });
  if (articuloId) void props.catalogos.traerEmpaques(articuloId);
}
onMounted(() => articulo.value.articuloId && props.catalogos.traerEmpaques(articulo.value.articuloId));
</script>

<template>
  <div class="space-y-3">
    <CampoSelector
      :model-value="articulo.articuloId"
      :etiqueta="etiqueta"
      :opciones="catalogos.articulos(articulo.articuloId)"
      texto-vacio="Elija el artículo"
      @update:model-value="elegir($event ?? null)"
    />
    <div class="grid grid-cols-2 gap-3">
      <CampoTexto
        :model-value="articulo.cantidad"
        etiqueta="Cuánto lleva"
        modo-de-entrada="decimal"
        @update:model-value="cambiar({ cantidad: $event ?? '' })"
      />
      <CampoSelector
        :model-value="articulo.unidadId"
        etiqueta="Unidad"
        :opciones="unidades"
        texto-vacio="—"
        @update:model-value="cambiar({ unidadId: $event ?? null })"
      />
    </div>
    <CampoTexto
      :model-value="articulo.pierdeDeDiez"
      etiqueta="De cada 10, ¿cuántos se pierden al limpiar?"
      ayuda="Déjelo vacío si no se pierde nada. «Cuánto lleva» es ya limpio."
      modo-de-entrada="decimal"
      @update:model-value="cambiar({ pierdeDeDiez: $event ?? '' })"
    />
  </div>
</template>
