<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import AvisoDeCuentas from '../../componentes/reportes/AvisoDeCuentas.vue';
import CamposDeRango from '../../componentes/reportes/CamposDeRango.vue';
import MarcoDeReporte from '../../componentes/reportes/MarcoDeReporte.vue';
import ResultadoDelAuxiliar from '../../componentes/reportes/ResultadoDelAuxiliar.vue';
import { lineasDelRango } from '../../composables/reportes/filtros-de-reporte';
import { usarCuentasDeReporte, usarTercerosDeReporte } from '../../composables/reportes/usar-catalogos-de-reportes';
import { usarReporteDelAuxiliar } from '../../composables/reportes/usar-reportes-de-control';
import { REPORTES_DE_CONTABILIDAD } from '../../textos';

const r = usarReporteDelAuxiliar();
const cuentas = usarCuentasDeReporte(true);
const terceros = usarTercerosDeReporte();
const lineas = computed(() => {
  const u = r.usados.value;
  const cuenta = cuentas.opciones.value.find((o) => o.valor === u?.cuentaId)?.texto;
  const tercero = u?.terceroId ? terceros.opciones.value.find((o) => o.valor === u.terceroId)?.texto : '';
  return u
    ? lineasDelRango(u, [cuenta ? `Cuenta: ${cuenta}` : '', tercero ? `Tercero: ${tercero}` : ''], formatearFecha)
    : [];
});
</script>

<template>
  <MarcoDeReporte
    :titulo="REPORTES_DE_CONTABILIDAD.auxiliar.titulo"
    :descripcion="REPORTES_DE_CONTABILIDAD.auxiliar.descripcion"
    :lineas-de-impresion="lineas"
    :hay-reporte="!!r.reporte.value"
    :cargando="r.cargando.value"
    :error="r.error.value"
    @generar="r.generar"
  >
    <template #filtros>
      <CampoSelector
        v-if="cuentas.puedeVer"
        v-model="r.filtros.cuentaId"
        etiqueta="Cuenta"
        requerido
        :opciones="cuentas.opciones.value"
        :error="r.errores.value.cuentaId"
      />
      <CampoSelector
        v-if="terceros.puedeVer"
        v-model="r.filtros.terceroId"
        etiqueta="Tercero"
        :opciones="terceros.opciones.value"
      />
      <CamposDeRango
        v-model:desde="r.filtros.desde"
        v-model:hasta="r.filtros.hasta"
        :errores="r.errores.value"
        requerido
      />
      <AvisoDeCuentas
        obligatoria
        :ver="cuentas.puedeVer"
        :fallo="cuentas.fallo.value"
        @reintentar="cuentas.reintentar"
      />
    </template>

    <ResultadoDelAuxiliar
      v-if="r.reporte.value && r.usados.value"
      :reporte="r.reporte.value"
      :filtrado="!!r.usados.value.terceroId"
      :rango="r.usados.value"
    />
  </MarcoDeReporte>
</template>
