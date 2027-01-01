<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { Plus, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  articuloNuevo,
  type ArticuloEditado,
  type EdicionDeReceta,
} from '../../../composables/recetas/edicion-de-receta';
import { sePesaTodo } from '../../../composables/recetas/pregunta-de-lo-normal';
import type { CatalogosDeReceta } from '../../../composables/recetas/usar-catalogos-de-receta';

/** La materia prima: de qué sale, cuánto y en qué unidad. Lo demás se calcula sobre esa cantidad. */
const props = defineProps<{ catalogos: CatalogosDeReceta; error?: string }>();
const edicion = defineModel<EdicionDeReceta>({ required: true });
const cambiar = (datos: Partial<EdicionDeReceta>): void => void (edicion.value = { ...edicion.value, ...datos });
const articulos = computed(() => edicion.value.materia.articulos);
const unidades = computed(() => props.catalogos.unidadesDe(articulos.value[0]!.articuloId));
const ayudaDelNombre = computed(() => {
  const materia = articulos.value[0]!.articuloId;
  return materia && sePesaTodo(edicion.value, props.catalogos.unidadBaseDe)
    ? `Si lo deja vacío, se llama «Despiece de ${props.catalogos.nombreDe(materia)}».`
    : 'Si lo deja vacío, toma el nombre de lo que salga, por ejemplo «Queso y crema».';
});
const materiaCon = (nuevos: ArticuloEditado[]) => ({ ...edicion.value.materia, articulos: nuevos });
const ponerArticulos = (nuevos: ArticuloEditado[]): void => cambiar({ materia: materiaCon(nuevos) });

/** Un solo cambio: dos seguidos partirían del mismo valor y el segundo borraría el artículo recién elegido. */
function elegir(posicion: number, articuloId: string | null): void {
  const materia = materiaCon(articulos.value.map((a, i) => (i === posicion ? { ...a, articuloId } : a)));
  const unidadId = props.catalogos.articulo(articuloId)?.unidadBaseId ?? null;
  cambiar(posicion === 0 ? { materia, unidadId } : { materia });
  if (articuloId) void props.catalogos.traerEmpaques(articuloId);
}
onMounted(() => articulos.value.forEach((a) => a.articuloId && void props.catalogos.traerEmpaques(a.articuloId)));
</script>

<template>
  <div class="space-y-4">
    <div v-for="(articulo, posicion) in articulos" :key="articulo.clave" class="space-y-2">
      <CampoSelector
        :model-value="articulo.articuloId"
        :etiqueta="posicion ? 'O también puede salir de' : '¿De qué sale? (materia prima)'"
        :opciones="catalogos.articulos(articulo.articuloId)"
        texto-vacio="Elija el artículo"
        @update:model-value="elegir(posicion, $event ?? null)"
      />
      <BotonBase
        v-if="posicion"
        variante="fantasma"
        pequeno
        :icono="Trash2"
        @click="ponerArticulos(articulos.filter((_, i) => i !== posicion))"
      >
        Quitar este sustituto
      </BotonBase>
    </div>
    <BotonBase variante="fantasma" pequeno :icono="Plus" @click="ponerArticulos([...articulos, articuloNuevo()])">
      Agregar un sustituto
    </BotonBase>
    <div class="grid grid-cols-2 gap-3">
      <CampoTexto
        :model-value="edicion.rendimiento"
        etiqueta="¿Para cuánto es?"
        ayuda="Por ejemplo, 100 litros o 480 libras."
        modo-de-entrada="decimal"
        @update:model-value="cambiar({ rendimiento: $event ?? '' })"
      />
      <CampoSelector
        :model-value="edicion.unidadId"
        etiqueta="Unidad"
        :opciones="unidades"
        texto-vacio="—"
        @update:model-value="cambiar({ unidadId: $event ?? null })"
      />
    </div>
    <CampoTexto
      :model-value="edicion.nombre"
      etiqueta="Nombre de la receta"
      :ayuda="ayudaDelNombre"
      :error="error"
      :longitud-maxima="120"
      @update:model-value="cambiar({ nombre: $event ?? '' })"
    />
  </div>
</template>
