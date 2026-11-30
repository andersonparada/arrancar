<script setup lang="ts">
import { computed } from 'vue';
import { Link2Off } from 'lucide-vue-next';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import BotonVerMas from '../../componentes/reportes/BotonVerMas.vue';
import CamposDeRango from '../../componentes/reportes/CamposDeRango.vue';
import ListaDeOrigenes from '../../componentes/reportes/ListaDeOrigenes.vue';
import MarcoDeReporte from '../../componentes/reportes/MarcoDeReporte.vue';
import { faltanPorTraer, lineasDelRango } from '../../composables/reportes/filtros-de-reporte';
import { usarReporteDeOrigenes } from '../../composables/reportes/usar-reportes-de-control';
import { REPORTES_DE_CONTABILIDAD } from '../../textos';

const r = usarReporteDeOrigenes();
const lineas = computed(() => {
  const u = r.usados.value;
  if (!u) return [];
  const extras = [u.modulo ? `Módulo: ${u.modulo}` : '', u.documentoId ? `Documento: ${u.documentoId}` : ''];
  return lineasDelRango(u.desde || u.hasta ? u : { desde: '', hasta: '' }, extras, (f) =>
    f ? formatearFecha(f) : '…',
  );
});
</script>

<template>
  <MarcoDeReporte
    :titulo="REPORTES_DE_CONTABILIDAD.origenes.titulo"
    :descripcion="REPORTES_DE_CONTABILIDAD.origenes.descripcion"
    :lineas-de-impresion="lineas"
    :hay-reporte="!!r.reporte.value"
    :cargando="r.cargando.value"
    :error="r.error.value"
    @generar="r.generar"
  >
    <template #filtros>
      <CampoTexto
        v-model="r.filtros.modulo"
        etiqueta="Módulo de origen"
        sin-correccion
        placeholder="cuentas-por-pagar"
        ayuda="La clave del módulo que generó la partida."
      />
      <CampoTexto
        v-model="r.filtros.documentoId"
        etiqueta="Identificador del documento"
        sin-correccion
        :error="r.errores.value.documentoId"
        ayuda="Opcional: copiado de la ficha del documento."
      />
      <CamposDeRango v-model:desde="r.filtros.desde" v-model:hasta="r.filtros.hasta" :errores="r.errores.value" />
    </template>

    <div v-if="r.reporte.value">
      <EstadoVacio
        v-if="!r.reporte.value.elementos.length"
        :icono="Link2Off"
        titulo="Ninguna partida viene de un documento con esos datos"
        descripcion="Revise la clave del módulo y el identificador, o amplíe el rango de fechas."
      />
      <template v-else>
        <p class="mb-2 text-sm text-tierra-600 dark:text-tierra-300" role="status">
          {{ r.reporte.value.total }} {{ r.reporte.value.total === 1 ? 'partida' : 'partidas' }}
        </p>
        <ListaDeOrigenes :origenes="r.reporte.value.elementos" />
        <BotonVerMas
          :faltan="faltanPorTraer(r.reporte.value.elementos.length, r.reporte.value.total)"
          :cargando="r.cargando.value"
          unidad="partidas"
          @click="r.verMas"
        />
      </template>
    </div>
  </MarcoDeReporte>
</template>
