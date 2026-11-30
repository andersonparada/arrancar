<script setup lang="ts">
import { Search } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { ETIQUETAS_DE_TIPO, opcionesDeEtiquetas } from '../../composables/compartido/etiquetas';
import type { CampoDeFiltro, FiltrosDeReporte } from '../../composables/reportes/definiciones-de-reportes';
import { OPCIONES_DE_SEMESTRE } from '../../composables/reportes/opciones-de-reporte';

/**
 * Los filtros de un reporte: solo los `campos` que pide. Enter o «Ver reporte» lo arma; los errores dicen cómo
 * corregir. Un catálogo que el usuario no puede ver no ofrece su filtro.
 */
defineProps<{
  campos: CampoDeFiltro[];
  errores: Partial<Record<CampoDeFiltro, string>>;
  cargando: boolean;
  opcionesDeBodegas: OpcionDeRegistro[];
  opcionesDeCategorias: OpcionDeRegistro[];
  opcionesDeArticulos: OpcionDeRegistro[];
  conBodegas: boolean;
  conCategorias: boolean;
  conArticulos: boolean;
}>();
const emit = defineEmits<{ generar: [] }>();
const filtros = defineModel<FiltrosDeReporte>({ required: true });
const opcionesDeTipo = opcionesDeEtiquetas(ETIQUETAS_DE_TIPO, 'Todos los tipos');
</script>

<template>
  <TarjetaBase class="print:hidden">
    <form class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" role="search" @submit.prevent="emit('generar')">
      <CampoSelector
        v-if="campos.includes('articuloId')"
        v-model="filtros.articuloId"
        etiqueta="Artículo"
        :opciones="opcionesDeArticulos"
        :error="errores.articuloId"
        :texto-vacio="conArticulos ? 'Elija un artículo' : 'Sin permiso para ver los artículos'"
        :deshabilitado="!conArticulos"
        requerido
        class="sm:col-span-2"
      />
      <CampoSelector
        v-if="campos.includes('bodegaId') && conBodegas"
        v-model="filtros.bodegaId"
        etiqueta="Bodega"
        :opciones="opcionesDeBodegas"
      />
      <CampoSelector
        v-if="campos.includes('categoriaId') && conCategorias"
        v-model="filtros.categoriaId"
        etiqueta="Categoría"
        :opciones="opcionesDeCategorias"
      />
      <CampoSelector
        v-if="campos.includes('tipoDeInventario')"
        v-model="filtros.tipoDeInventario"
        etiqueta="Tipo de inventario"
        :opciones="opcionesDeTipo"
      />
      <CampoTexto
        v-if="campos.includes('corte')"
        v-model="filtros.corte"
        etiqueta="Fecha de corte"
        tipo="date"
        requerido
        :error="errores.corte"
      />
      <CampoTexto
        v-if="campos.includes('desde')"
        v-model="filtros.desde"
        etiqueta="Desde"
        tipo="date"
        :requerido="!campos.includes('articuloId')"
        :error="errores.desde"
      />
      <CampoTexto
        v-if="campos.includes('hasta')"
        v-model="filtros.hasta"
        etiqueta="Hasta"
        tipo="date"
        :requerido="!campos.includes('articuloId')"
        :error="errores.hasta"
      />
      <CampoTexto
        v-if="campos.includes('anio')"
        v-model="filtros.anio"
        etiqueta="Año"
        tipo="number"
        requerido
        :error="errores.anio"
      />
      <CampoSelector
        v-if="campos.includes('semestre')"
        v-model="filtros.semestre"
        etiqueta="Semestre"
        :opciones="OPCIONES_DE_SEMESTRE"
        :error="errores.semestre"
        requerido
      />
      <CampoTexto
        v-if="campos.includes('dias')"
        v-model="filtros.dias"
        etiqueta="Vencen en los próximos (días)"
        tipo="number"
        placeholder="Según la configuración"
        ayuda="Los ya vencidos siempre salen."
        :error="errores.dias"
      />
      <CampoTexto
        v-if="campos.includes('sinMovimientoMeses')"
        v-model="filtros.sinMovimientoMeses"
        etiqueta="Sin movimiento desde hace (meses)"
        tipo="number"
        placeholder="Según la configuración"
        :error="errores.sinMovimientoMeses"
      />
      <div class="flex items-end">
        <BotonBase tipo="submit" :icono="Search" :cargando="cargando" class="w-full sm:w-auto">Ver reporte</BotonBase>
      </div>
    </form>
  </TarjetaBase>
</template>
