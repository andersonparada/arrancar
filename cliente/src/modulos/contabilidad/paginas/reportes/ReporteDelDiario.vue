<script setup lang="ts">
import { computed } from 'vue';
import { BookText } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TotalesDelReporte from '@/modulos/core/componentes/reportes/TotalesDelReporte.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import BotonVerMas from '../../componentes/reportes/BotonVerMas.vue';
import CamposDeRango from '../../componentes/reportes/CamposDeRango.vue';
import MarcoDeReporte from '../../componentes/reportes/MarcoDeReporte.vue';
import TarjetaDelDiario from '../../componentes/reportes/TarjetaDelDiario.vue';
import { faltanPorTraer, lineasDelRango, sinVacios } from '../../composables/reportes/filtros-de-reporte';
import { OPCIONES_DE_TIPO_DEL_DIARIO } from '../../composables/reportes/opciones-de-reportes';
import { usarReporteDelDiario } from '../../composables/reportes/usar-reportes-de-libros';
import { usarExportacionDeReporte } from '../../composables/usar-exportacion-de-reporte';
import { REPORTES_DE_CONTABILIDAD } from '../../textos';

const r = usarReporteDelDiario();
const lineas = computed(() => {
  const usados = r.usados.value;
  const tipo = OPCIONES_DE_TIPO_DEL_DIARIO.find((o) => o.valor === usados?.tipo && o.valor);
  return usados ? lineasDelRango(usados, [tipo ? `Tipo: ${tipo.texto}` : ''], formatearFecha) : [];
});
const { puedeExportar, exportando, exportar } = usarExportacionDeReporte('diario');
const aExcel = () => exportar(r.usados.value && sinVacios(r.usados.value));
</script>

<template>
  <MarcoDeReporte
    :titulo="REPORTES_DE_CONTABILIDAD.diario.titulo"
    :descripcion="REPORTES_DE_CONTABILIDAD.diario.descripcion"
    :lineas-de-impresion="lineas"
    :hay-reporte="!!r.reporte.value"
    :cargando="r.cargando.value"
    :error="r.error.value"
    :puede-exportar="puedeExportar"
    :exportando="exportando"
    @generar="r.generar"
    @exportar="aExcel"
  >
    <template #filtros>
      <CamposDeRango
        v-model:desde="r.filtros.desde"
        v-model:hasta="r.filtros.hasta"
        :errores="r.errores.value"
        requerido
      />
      <CampoSelector v-model="r.filtros.tipo" etiqueta="Tipo de partida" :opciones="OPCIONES_DE_TIPO_DEL_DIARIO" />
    </template>

    <div v-if="r.reporte.value" class="space-y-4">
      <EstadoVacio
        v-if="!r.reporte.value.partidas.length"
        :icono="BookText"
        titulo="No hay partidas en este rango"
        descripcion="Pruebe con otro rango de fechas u otro tipo de partida."
      />
      <template v-else>
        <TotalesDelReporte
          titulo="Totales del rango"
          :totales="[
            { etiqueta: 'Partidas', valor: String(r.reporte.value.total) },
            { etiqueta: 'Debe', valor: formatearMonto(r.reporte.value.debe), destacado: true },
            { etiqueta: 'Haber', valor: formatearMonto(r.reporte.value.haber), destacado: true },
          ]"
        />
        <ul class="space-y-3">
          <li v-for="partida in r.reporte.value.partidas" :key="partida.id"><TarjetaDelDiario :partida="partida" /></li>
        </ul>
        <BotonVerMas
          :faltan="faltanPorTraer(r.reporte.value.partidas.length, r.reporte.value.total)"
          :cargando="r.cargando.value"
          unidad="partidas"
          @click="r.verMas"
        />
      </template>
    </div>
  </MarcoDeReporte>
</template>
