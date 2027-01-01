<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { articuloNuevo, type EdicionDeArticuloDelMargen } from '../../composables/mermas/edicion-de-margen';

/** Los artículos que cubre el porcentaje, cada uno con su bodega. Siempre sobre lo vendido. */
defineProps<{
  opcionesDeArticulos: OpcionDeRegistro[];
  opcionesDeBodegas: OpcionDeRegistro[];
  errores: Record<string, string>;
}>();
const articulos = defineModel<EdicionDeArticuloDelMargen[]>({ required: true });
const quitar = (clave: number) => (articulos.value = articulos.value.filter((otro) => otro.clave !== clave));
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="font-semibold">Artículos y su porcentaje sobre lo vendido</legend>
    <div
      v-for="(articulo, indice) in articulos"
      :key="articulo.clave"
      class="space-y-3 rounded-lg border border-tierra-200 p-3 dark:border-tierra-700"
    >
      <CampoSelector
        v-model="articulo.articuloId"
        etiqueta="Artículo"
        requerido
        :opciones="opcionesDeArticulos"
        :error="errores[`articulos.${indice}.articuloId`]"
      />
      <div class="grid gap-3 sm:grid-cols-2">
        <CampoSelector v-model="articulo.bodegaId" etiqueta="Bodega" :opciones="opcionesDeBodegas" />
        <CampoTexto
          v-model="articulo.porcentaje"
          etiqueta="Porcentaje (%)"
          requerido
          tipo="number"
          paso="any"
          :error="errores[`articulos.${indice}.porcentaje`]"
        />
      </div>
      <CampoTexto
        v-model="articulo.conversion"
        etiqueta="Nota de conversión (opcional)"
        :longitud-maxima="300"
        ayuda="Si el experto usó otra base (por día, sobre lo guardado), anote cómo la pasó a porcentaje sobre lo vendido."
      />
      <BotonBase
        v-if="articulos.length > 1"
        variante="fantasma"
        pequeno
        :icono="Trash2"
        @click="quitar(articulo.clave)"
      >
        Quitar artículo
      </BotonBase>
    </div>
    <BotonBase variante="secundario" :icono="Plus" @click="articulos = [...articulos, articuloNuevo()]">
      Agregar artículo
    </BotonBase>
  </fieldset>
</template>
