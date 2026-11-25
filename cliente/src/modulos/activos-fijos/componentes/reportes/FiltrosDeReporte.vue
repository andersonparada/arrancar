<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { CampoDeFiltro, FiltrosDeReporte, OpcionDeFiltro } from '../../composables/reportes/tipos-de-reporte';

/**
 * Los filtros de un reporte, armados a partir de su definición. Un selector sin opciones que elegir (por ejemplo,
 * las clases cuando el usuario no puede verlas) no se muestra; el error de los filtros dice cómo corregirlos.
 */
const props = defineProps<{
  campos: CampoDeFiltro[];
  opcionesDe: (campo: CampoDeFiltro) => OpcionDeFiltro[];
  error?: string;
}>();
const filtros = defineModel<FiltrosDeReporte>({ required: true });

const esSelector = (campo: CampoDeFiltro): boolean => ['corte', 'mes', 'opciones', 'catalogo'].includes(campo.tipo);
const hayOpciones = (campo: CampoDeFiltro): boolean => props.opcionesDe(campo).length > 1 || campo.tipo === 'mes';
const escribir = (campo: CampoDeFiltro, valor: string | number | null | undefined): void => {
  filtros.value[campo.clave] = valor === null || valor === undefined ? '' : String(valor);
};
</script>

<template>
  <TarjetaBase>
    <form class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Filtros del reporte" @submit.prevent>
      <template v-for="campo in campos" :key="campo.clave">
        <CampoSelector
          v-if="esSelector(campo) && hayOpciones(campo)"
          :model-value="filtros[campo.clave] ?? ''"
          :etiqueta="campo.etiqueta"
          :opciones="opcionesDe(campo)"
          :requerido="campo.requerido"
          @update:model-value="(valor) => escribir(campo, valor)"
        />
        <CampoTexto
          v-else-if="!esSelector(campo)"
          :model-value="filtros[campo.clave] ?? ''"
          :etiqueta="campo.etiqueta"
          :tipo="campo.tipo === 'fecha' ? 'date' : campo.tipo === 'numero' ? 'number' : 'text'"
          :ayuda="campo.ayuda"
          :requerido="campo.requerido"
          @update:model-value="(valor) => escribir(campo, valor)"
        />
      </template>
    </form>
    <p v-if="error" class="mt-3 text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </TarjetaBase>
</template>
