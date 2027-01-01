<script setup lang="ts">
import { computed } from 'vue';
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { renglonNuevo, type EdicionDeReceta, type RenglonEditado } from '../../composables/recetas/edicion-de-receta';
import type { CatalogosDeReceta } from '../../composables/recetas/usar-catalogos-de-receta';
import EditorDeIngrediente from './EditorDeIngrediente.vue';
import GastosDeReceta from './GastosDeReceta.vue';

/** Con varios productos la cantidad de la tanda ya se dijo: aquí solo va lo demás que lleva. */
const props = defineProps<{ catalogos: CatalogosDeReceta }>();
const edicion = defineModel<EdicionDeReceta>({ required: true });
const cambiar = (datos: Partial<EdicionDeReceta>): void => void (edicion.value = { ...edicion.value, ...datos });
const poner = (clave: number, nuevo: RenglonEditado): void =>
  cambiar({ renglones: edicion.value.renglones.map((r) => (r.clave === clave ? nuevo : r)) });
const quitar = (clave: number): void =>
  cambiar({ renglones: edicion.value.renglones.filter((r) => r.clave !== clave) });
const deVarios = computed(() => edicion.value.rinde === 'varios');
const tanda = computed(() => {
  const materia = edicion.value.materia.articulos[0]!.articuloId;
  const unidad = props.catalogos.unidadesDe(materia).find((u) => u.valor === edicion.value.unidadId)?.texto ?? '';
  return `${edicion.value.rendimiento} ${unidad} de ${props.catalogos.nombreDe(materia ?? '')}`;
});
</script>

<template>
  <div class="space-y-4">
    <p v-if="deVarios" class="text-sm">
      Además de la materia prima, ¿qué lleva para {{ tanda }}? (sal, cuajo, bolsas). Puede quedar vacío.
    </p>
    <div v-else class="grid grid-cols-2 gap-3">
      <CampoTexto
        :model-value="edicion.rendimiento"
        etiqueta="Alcanza para"
        ayuda="Cuántos salen con estas cantidades; por ejemplo, 1."
        modo-de-entrada="decimal"
        @update:model-value="cambiar({ rendimiento: $event ?? '' })"
      />
      <CampoSelector
        :model-value="edicion.unidadId"
        etiqueta="Se cuenta en"
        :opciones="catalogos.unidadesDe(edicion.articuloId)"
        texto-vacio="—"
        @update:model-value="cambiar({ unidadId: $event ?? null })"
      />
    </div>
    <EditorDeIngrediente
      v-for="(renglon, posicion) in edicion.renglones"
      :key="renglon.clave"
      :model-value="renglon"
      :numero="posicion + 1"
      :al-vender="edicion.seHace === 'al_vender'"
      :catalogos="catalogos"
      @update:model-value="poner(renglon.clave, $event!)"
      @quitar="quitar(renglon.clave)"
    />
    <BotonBase
      variante="secundario"
      :icono="Plus"
      @click="cambiar({ renglones: [...edicion.renglones, renglonNuevo()] })"
    >
      Agregar ingrediente
    </BotonBase>
    <GastosDeReceta v-model="edicion" />
  </div>
</template>
