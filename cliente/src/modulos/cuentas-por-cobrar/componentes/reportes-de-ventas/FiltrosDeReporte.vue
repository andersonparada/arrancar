<script setup lang="ts">
import { Search } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { atajosDePeriodo, type Periodo } from '@/modulos/core/utilidades/periodos-de-reporte';
import type {
  CampoDeReporte,
  ErroresDeReporte,
  FiltrosDeReporte,
} from '../../composables/reportes-de-ventas/definiciones-de-reportes';

/** Los filtros de un reporte: el período con sus atajos y solo los `campos` que usa. */
defineProps<{
  conPeriodo: boolean;
  alCorte?: boolean;
  campos: CampoDeReporte[];
  opciones: Partial<Record<CampoDeReporte, OpcionBuscable<string>[]>>;
  errores: ErroresDeReporte;
  cargando: boolean;
}>();
const emit = defineEmits<{ generar: []; elegir: [periodo: Periodo] }>();
const filtros = defineModel<FiltrosDeReporte>({ required: true });
const atajos = atajosDePeriodo(new Date());

const ETIQUETAS: Record<CampoDeReporte, string> = {
  cajaId: 'Caja',
  formaId: 'Forma de venta',
  vendedorId: 'Vendedor',
  usuarioId: 'Usuario',
  clase: 'Clase',
  estado: 'Estado',
  tipo: 'Tipo de movimiento',
  anio: 'Año',
  accion: 'Acción',
  recurso: 'Registro',
};
</script>

<template>
  <TarjetaBase class="space-y-3 print:hidden">
    <form class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" role="search" @submit.prevent="emit('generar')">
      <template v-if="conPeriodo">
        <CampoTexto v-model="filtros.desde" etiqueta="Desde" tipo="date" />
        <CampoTexto v-model="filtros.hasta" etiqueta="Hasta" tipo="date" />
      </template>
      <CampoTexto v-if="alCorte" v-model="filtros.hasta" etiqueta="Ver cómo estaba al" tipo="date" />
      <template v-for="campo in campos" :key="campo">
        <CampoTexto
          v-if="campo === 'anio'"
          v-model="filtros.anio"
          :etiqueta="ETIQUETAS.anio"
          tipo="number"
          :error="errores.anio"
        />
        <CampoSelector v-else v-model="filtros[campo]" :etiqueta="ETIQUETAS[campo]" :opciones="opciones[campo] ?? []" />
      </template>
      <div class="flex items-end">
        <BotonBase tipo="submit" :icono="Search" :cargando="cargando" class="w-full sm:w-auto">Ver reporte</BotonBase>
      </div>
    </form>
    <p v-if="errores.periodo" role="alert" class="text-sm text-red-700 dark:text-red-300">{{ errores.periodo }}</p>
    <div v-if="conPeriodo" class="flex flex-wrap gap-2" role="group" aria-label="Períodos frecuentes">
      <BotonBase
        v-for="atajo in atajos"
        :key="atajo.clave"
        variante="secundario"
        pequeno
        @click="emit('elegir', atajo.periodo)"
      >
        {{ atajo.texto }}
      </BotonBase>
    </div>
  </TarjetaBase>
</template>
