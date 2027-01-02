<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, RefreshCw } from 'lucide-vue-next';
import { useRoute } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import AvisosDeSaldosDeBodega from '../../componentes/reportes/AvisosDeSaldosDeBodega.vue';
import BotonVerMas from '../../componentes/reportes/BotonVerMas.vue';
import CamposDeRango from '../../componentes/reportes/CamposDeRango.vue';
import ListaDeHechos from '../../componentes/reportes/ListaDeHechos.vue';
import MarcoDeReporte from '../../componentes/reportes/MarcoDeReporte.vue';
import VentanaDeResolucion from '../../componentes/reportes/VentanaDeResolucion.vue';
import { textoSinCasos, tituloSinCasos } from '../../composables/reportes/saldos-de-bodega';
import { faltanPorTraer, lineasDelRango } from '../../composables/reportes/filtros-de-reporte';
import { usarReporteDeHechos } from '../../composables/reportes/usar-reportes-de-control';
import { usarReprocesoDeHechos } from '../../composables/reportes/usar-reproceso-de-hechos';
import { usarResolucionDeHecho } from '../../composables/reportes/usar-resolucion-de-hecho';
import { REPORTES_DE_CONTABILIDAD } from '../../textos';

// Desde Enlaces se llega a ver solo lo que espera una cuenta: el reporte sale ya armado.
const soloSinCuenta = useRoute().query.codigo === 'falta_enlace';
const r = usarReporteDeHechos(soloSinCuenta ? 'falta_enlace' : '');
if (soloSinCuenta) void r.generar();
function verTodos(): void {
  r.filtros.codigo = '';
  void r.generar();
}
const { hecho, motivo, partida, enviando, errores, abrir, guardar, cerrar } = usarResolucionDeHecho(r.generar);
const { procesando, resumen, reprocesar } = usarReprocesoDeHechos(r.generar);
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
    <template #acciones>
      <BotonBase
        v-permiso="'contabilidad.hechos.reprocesar'"
        :icono="RefreshCw"
        :cargando="procesando"
        title="Vuelve a procesar todo lo pendiente de la empresa, no solo el rango de fechas"
        @click="reprocesar"
      >
        Volver a procesar
      </BotonBase>
    </template>
    <template #aviso>
      <p v-if="r.filtros.codigo" class="flex flex-wrap items-center gap-2 text-sm print:hidden" role="status">
        Se muestran solo los movimientos que esperan una cuenta.
        <BotonBase variante="fantasma" pequeno @click="verTodos">Ver todos</BotonBase>
      </p>
      <p class="text-sm font-medium empty:hidden print:hidden" role="status">
        {{ resumen }}
      </p>
    </template>
    <template #filtros>
      <CamposDeRango v-model:desde="r.filtros.desde" v-model:hasta="r.filtros.hasta" :errores="r.errores.value" />
    </template>

    <div v-if="r.reporte.value">
      <AvisosDeSaldosDeBodega :reporte="r.reporte.value" />
      <EstadoVacio
        v-if="!r.reporte.value.elementos.length"
        :icono="CircleCheck"
        :titulo="r.filtros.codigo ? 'Ningún movimiento espera una cuenta' : tituloSinCasos(r.reporte.value)"
        :descripcion="
          r.filtros.codigo
            ? 'Pulse «Ver todos» para revisar lo que esté sin partida por otro motivo.'
            : textoSinCasos(r.reporte.value)
        "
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
      v-model:partida="partida"
      :abierta="!!hecho"
      :codigo="hecho?.errorCodigo ?? null"
      :enviando="enviando"
      :errores="errores"
      @guardar="guardar"
      @cerrar="cerrar"
    />
  </MarcoDeReporte>
</template>
