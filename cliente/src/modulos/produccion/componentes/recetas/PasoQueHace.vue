<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeReceta } from '../../composables/recetas/edicion-de-receta';
import type { CatalogosDeReceta } from '../../composables/recetas/usar-catalogos-de-receta';

const props = defineProps<{ catalogos: CatalogosDeReceta; publicada: boolean; error?: string }>();
const edicion = defineModel<EdicionDeReceta>({ required: true });

function elegir(articuloId: string | null): void {
  const unidadId = props.catalogos.articulo(articuloId)?.unidadBaseId ?? null;
  edicion.value = { ...edicion.value, articuloId, unidadId };
  if (articuloId) void props.catalogos.traerEmpaques(articuloId);
}
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      :model-value="edicion.articuloId"
      etiqueta="¿Qué producto hace esta receta?"
      :opciones="catalogos.articulos(edicion.articuloId)"
      :deshabilitado="publicada"
      :ayuda="publicada ? 'Ya está en uso: el producto no cambia.' : 'Tiene que estar antes en sus artículos.'"
      texto-vacio="Elija el producto"
      @update:model-value="elegir($event ?? null)"
    />
    <CampoTexto
      :model-value="edicion.nombre"
      etiqueta="Nombre de la receta"
      ayuda="Si lo deja vacío, se usa el del producto."
      :error="error"
      :longitud-maxima="120"
      @update:model-value="edicion = { ...edicion, nombre: $event ?? '' }"
    />
  </div>
</template>
