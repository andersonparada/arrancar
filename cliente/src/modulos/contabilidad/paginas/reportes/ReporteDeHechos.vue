<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import BotonVerMas from '../../componentes/reportes/BotonVerMas.vue';
import CamposDeRango from '../../componentes/reportes/CamposDeRango.vue';
import ListaDeHechos from '../../componentes/reportes/ListaDeHechos.vue';
import MarcoDeReporte from '../../componentes/reportes/MarcoDeReporte.vue';
import VentanaDeResolucion from '../../componentes/reportes/VentanaDeResolucion.vue';
import { faltanPorTraer, lineasDelRango } from '../../composables/reportes/filtros-de-reporte';
import { usarReporteDeHechos } from '../../composables/reportes/usar-reportes-de-control';
import { usarResolucionDeHecho } from '../../composables/reportes/usar-resolucion-de-hecho';
import { REPORTES_DE_CONTABILIDAD } from '../../textos';

const r = usarReporteDeHechos();
const { hecho, motivo, enviando, errores, abrir, guardar, cerrar } = usarResolucionDeHecho(r.generar);
const lineas = computed(() => {
  const u = r.usados.value;
  return u && (u.desde || u.hasta) ? lineasDelRango(u, [], (f) => (f ? formatearFecha(f) : '…')) : [];
});
</script>

<template>
  <MarcoDeReporte
    :titulo="REPORTES_DE_CONTABILIDAD.hechos.titulo"
    :descripcion="REPORTES_DE_CONTABILIDAD.hechos.descripcion"
    :lineas-de-impresion="lineas"
    :hay-reporte="!!r.reporte.value"
    :cargando="r.cargando.value"
    :error="r.error.value"
    @generar="r.generar"
  >
    <template #filtros>
      <CamposDeRango v-model:desde="r.filtros.desde" v-model:hasta="r.filtros.hasta" :errores="r.errores.value" />
    </template>

    <div v-if="r.reporte.value">
      <EstadoVacio
        v-if="!r.reporte.value.elementos.length"
        :icono="CircleCheck"
        titulo="No falta nada por contabilizar"
        descripcion="Todo lo que los módulos registraron en este rango ya tiene su partida."
      />
      <template v-else>
        <p class="mb-2 text-sm text-tierra-600 dark:text-tierra-300" role="status">
          {{ r.reporte.value.total }} {{ r.reporte.value.total === 1 ? 'caso' : 'casos' }} sin partida
        </p>
        <ListaDeHechos :hechos="r.reporte.value.elementos" @resolver="abrir" />
        <BotonVerMas
          :faltan="faltanPorTraer(r.reporte.value.elementos.length, r.reporte.value.total)"
          :cargando="r.cargando.value"
          unidad="casos"
          @click="r.verMas"
        />
      </template>
    </div>
    <VentanaDeResolucion
      v-model:motivo="motivo"
      :abierta="!!hecho"
      :codigo="hecho?.errorCodigo ?? null"
      :enviando="enviando"
      :errores="errores"
      @guardar="guardar"
      @cerrar="cerrar"
    />
  </MarcoDeReporte>
</template>
