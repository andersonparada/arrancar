<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { usarUnidadDeLeche } from '../../composables/leche/usar-unidad-de-leche';
import { entregaNueva, type EdicionDeEntrega } from '../../composables/leche/edicion-de-ordeno';

/**
 * «A quién se entregó»: una fila por comprador. Con un tercero elegido, su nombre sale del tercero; sin él se escribe.
 * Lo entregado del ordeño es la suma de estas filas, así no se escribe dos veces.
 */
defineProps<{ compradores: OpcionDeRegistro[]; errores: Record<string, string> }>();
const entregas = defineModel<EdicionDeEntrega[]>({ required: true });
const { nombre: unidad } = usarUnidadDeLeche();

const quitar = (indice: number): void => {
  entregas.value = entregas.value.filter((_entrega, posicion) => posicion !== indice);
};
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-semibold">Leche entregada, por comprador</legend>
    <div
      v-for="(entrega, indice) in entregas"
      :key="indice"
      class="space-y-3 rounded-xl border border-tierra-200 p-3 dark:border-tierra-700"
    >
      <div class="grid gap-3 sm:grid-cols-2">
        <CampoSelector
          v-model="entrega.compradorId"
          :etiqueta="`Comprador ${indice + 1}`"
          :opciones="compradores"
          :error="errores[`entregas.${indice}.compradorId`]"
        />
        <CampoTexto
          v-if="!entrega.compradorId"
          v-model="entrega.comprador"
          etiqueta="O escriba su nombre"
          :longitud-maxima="150"
          :error="errores[`entregas.${indice}.comprador`]"
        />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <CampoTexto
          v-model="entrega.litros"
          :etiqueta="unidad.charAt(0).toUpperCase() + unidad.slice(1)"
          modo-de-entrada="decimal"
          sin-correccion
          requerido
          :error="errores[`entregas.${indice}.litros`]"
        />
        <CampoTexto
          v-model="entrega.referencia"
          etiqueta="Boleta o referencia"
          :longitud-maxima="60"
          sin-correccion
          :error="errores[`entregas.${indice}.referencia`]"
        />
      </div>
      <BotonBase
        variante="fantasma"
        pequeno
        :icono="Trash2"
        :aria-label="`Quitar la entrega ${indice + 1}`"
        @click="quitar(indice)"
      >
        Quitar
      </BotonBase>
    </div>
    <BotonBase variante="secundario" :icono="Plus" @click="entregas.push(entregaNueva())">
      {{ entregas.length ? 'Otro comprador' : 'Agregar comprador' }}
    </BotonBase>
  </fieldset>
</template>
