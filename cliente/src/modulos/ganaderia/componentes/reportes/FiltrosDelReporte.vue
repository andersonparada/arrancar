<script setup lang="ts">
import { Search } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { CampoDeFiltro, FiltrosDeReporte } from '../../composables/reportes/definiciones-de-reportes';
import type { PeriodoRapido } from '../../composables/reportes/filtros-de-reportes';
import type { OpcionesPorCampo } from '../../composables/reportes/lineas-de-filtros';
import { OPCIONES_DE_GUIA } from '../../composables/reportes/opciones-de-reportes';

/**
 * Los filtros de un reporte: solo los `campos` que pide y que el usuario puede usar. Enter o «Ver reporte» lo arma;
 * con un período, cuatro botones lo llenan de un toque. Los errores dicen cómo corregir.
 */
const props = defineProps<{
  campos: CampoDeFiltro[];
  errores: Partial<Record<CampoDeFiltro, string>>;
  cargando: boolean;
  opciones: OpcionesPorCampo;
  periodos: PeriodoRapido[];
}>();
const emit = defineEmits<{ generar: [] }>();
const filtros = defineModel<FiltrosDeReporte>({ required: true });

const usa = (campo: CampoDeFiltro): boolean => props.campos.includes(campo);
const ELEGIBLES: Array<[CampoDeFiltro, string]> = [
  ...([
    ['localidadId', 'Finca'],
    ['conteoId', 'Conteo cerrado'],
    ['especie', 'Especie'],
  ] as Array<[CampoDeFiltro, string]>),
  ...([
    ['loteId', 'Lote'],
    ['categoria', 'Categoría'],
    ['terceroId', 'Proveedor o cliente'],
  ] as Array<[CampoDeFiltro, string]>),
  ...([
    ['tipo', 'Tipo de baja'],
    ['compradorId', 'Comprador'],
    ['periodo', 'Entregas por'],
  ] as Array<[CampoDeFiltro, string]>),
];

function elegirPeriodo(periodo: PeriodoRapido): void {
  filtros.value.desde = periodo.desde;
  filtros.value.hasta = periodo.hasta;
}
</script>

<template>
  <TarjetaBase class="print:hidden">
    <form class="space-y-3" role="search" @submit.prevent="emit('generar')">
      <div v-if="usa('desde')" class="flex flex-wrap gap-2" role="group" aria-label="Períodos de un toque">
        <BotonBase
          v-for="periodo in periodos"
          :key="periodo.texto"
          variante="secundario"
          pequeno
          @click="elegirPeriodo(periodo)"
        >
          {{ periodo.texto }}
        </BotonBase>
      </div>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CampoTexto
          v-if="usa('desde')"
          v-model="filtros.desde"
          etiqueta="Desde"
          tipo="date"
          requerido
          :error="errores.desde"
        />
        <CampoTexto
          v-if="usa('hasta')"
          v-model="filtros.hasta"
          etiqueta="Hasta"
          tipo="date"
          requerido
          :error="errores.hasta"
        />
        <CampoTexto
          v-if="usa('fecha')"
          v-model="filtros.fecha"
          etiqueta="A la fecha"
          tipo="date"
          requerido
          :error="errores.fecha"
        />
        <template v-for="[campo, etiqueta] in ELEGIBLES" :key="campo">
          <CampoSelector
            v-if="usa(campo) && opciones[campo]"
            v-model="filtros[campo]"
            :etiqueta="etiqueta"
            :opciones="opciones[campo] ?? []"
            :requerido="campo === 'conteoId'"
            :error="errores[campo]"
            :class="campo === 'conteoId' ? 'sm:col-span-2' : ''"
          />
        </template>
        <CampoSelector v-if="usa('sinGuia')" v-model="filtros.sinGuia" etiqueta="Guías" :opciones="OPCIONES_DE_GUIA" />
        <CampoTexto
          v-if="usa('propietario')"
          v-model="filtros.propietario"
          etiqueta="Propietario"
          placeholder="Parte del nombre"
          :longitud-maxima="150"
        />
        <div class="flex items-end">
          <BotonBase tipo="submit" :icono="Search" :cargando="cargando" class="w-full sm:w-auto">Ver reporte</BotonBase>
        </div>
      </div>
    </form>
  </TarjetaBase>
</template>
