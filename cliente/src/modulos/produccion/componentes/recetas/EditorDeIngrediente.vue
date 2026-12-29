<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { articuloNuevo, type ArticuloEditado, type RenglonEditado } from '../../composables/recetas/edicion-de-receta';
import type { CatalogosDeReceta } from '../../composables/recetas/usar-catalogos-de-receta';
import ArticuloDeIngrediente from './ArticuloDeIngrediente.vue';

/** Un ingrediente con sus sustitutos; en lo que se hace al vender, además lo que el cliente elige o quita. */
defineProps<{ numero: number; alVender: boolean; catalogos: CatalogosDeReceta }>();
const emit = defineEmits<{ quitar: [] }>();
const renglon = defineModel<RenglonEditado>({ required: true });
const cambiar = (datos: Partial<RenglonEditado>): void => void (renglon.value = { ...renglon.value, ...datos });
const ponerArticulo = (clave: number, nuevo: ArticuloEditado): void =>
  cambiar({ articulos: renglon.value.articulos.map((a) => (a.clave === clave ? nuevo : a)) });
const quitarArticulo = (clave: number): void =>
  cambiar({ articulos: renglon.value.articulos.filter((a) => a.clave !== clave) });
</script>

<template>
  <TarjetaBase class="space-y-3">
    <div class="flex items-center justify-between gap-2">
      <h3 class="font-semibold">Ingrediente {{ numero }}</h3>
      <BotonBase variante="fantasma" pequeno :icono="Trash2" @click="emit('quitar')">Quitar</BotonBase>
    </div>
    <div v-for="(articulo, posicion) in renglon.articulos" :key="articulo.clave" class="space-y-2">
      <ArticuloDeIngrediente
        :model-value="articulo"
        :etiqueta="posicion ? 'O también puede ser' : 'Artículo'"
        :catalogos="catalogos"
        @update:model-value="ponerArticulo(articulo.clave, $event!)"
      />
      <BotonBase v-if="posicion" variante="fantasma" pequeno :icono="Trash2" @click="quitarArticulo(articulo.clave)">
        Quitar este sustituto
      </BotonBase>
    </div>
    <BotonBase
      variante="fantasma"
      pequeno
      :icono="Plus"
      @click="cambiar({ articulos: [...renglon.articulos, articuloNuevo()] })"
    >
      Agregar un sustituto
    </BotonBase>
    <CampoTexto
      v-if="renglon.articulos.length > 1 || renglon.nombre"
      :model-value="renglon.nombre"
      etiqueta="Nombre del ingrediente"
      ayuda="Si lo deja vacío, se usa el del primer artículo."
      @update:model-value="cambiar({ nombre: $event ?? '' })"
    />
    <template v-if="alVender">
      <CampoNumero
        :model-value="renglon.veces"
        etiqueta="¿Cuántas veces lo lleva?"
        ayuda="Por ejemplo, 3 bolas de helado."
        @update:model-value="cambiar({ veces: Number($event) || 1 })"
      />
      <CampoInterruptor
        :model-value="renglon.seEligeAlVender"
        etiqueta="Se elige al vender"
        @update:model-value="cambiar({ seEligeAlVender: $event! })"
      />
      <CampoInterruptor
        :model-value="renglon.sePuedeQuitar"
        etiqueta="El cliente lo puede quitar"
        @update:model-value="cambiar({ sePuedeQuitar: $event! })"
      />
    </template>
  </TarjetaBase>
</template>
