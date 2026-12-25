<script setup lang="ts">
import { computed } from 'vue';
import { BookText } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import AvisoDeCuentas from '../../componentes/reportes/AvisoDeCuentas.vue';
import BotonVerMas from '../../componentes/reportes/BotonVerMas.vue';
import CamposDeRango from '../../componentes/reportes/CamposDeRango.vue';
import MarcoDeReporte from '../../componentes/reportes/MarcoDeReporte.vue';
import TablaDeMovimientos from '../../componentes/reportes/TablaDeMovimientos.vue';
import {
  consultaDelMayor,
  faltanPorTraer,
  lineasDelMayor,
  lineasDelRango,
} from '../../composables/reportes/filtros-de-reporte';
import { usarCuentasDeReporte } from '../../composables/reportes/usar-catalogos-de-reportes';
import { usarReporteDelMayor } from '../../composables/reportes/usar-reportes-de-libros';
import { usarExportacionDeReporte } from '../../composables/usar-exportacion-de-reporte';
import { REPORTES_DE_CONTABILIDAD } from '../../textos';

const r = usarReporteDelMayor();
const cuentas = usarCuentasDeReporte(false, 'Todas las cuentas');
const lineas = computed(() => {
  const u = r.usados.value;
  const cuenta = cuentas.opciones.value.find((o) => o.valor === u?.cuentaId && o.valor)?.texto;
  return u ? lineasDelRango(u, lineasDelMayor(u, cuenta), formatearFecha) : [];
});
const { puedeExportar, exportando, exportar } = usarExportacionDeReporte('mayor');
const aExcel = () => exportar(r.usados.value && consultaDelMayor(r.usados.value));
</script>

<template>
  <MarcoDeReporte
    :titulo="REPORTES_DE_CONTABILIDAD.mayor.titulo"
    :descripcion="REPORTES_DE_CONTABILIDAD.mayor.descripcion"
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
      <CampoSelector
        v-if="cuentas.puedeVer"
        v-model="r.filtros.cuentaId"
        etiqueta="Cuenta"
        :opciones="cuentas.opciones.value"
      />
      <template v-if="!r.filtros.cuentaId">
        <CampoTexto
          v-model="r.filtros.codigoDesde"
          etiqueta="Código desde"
          sin-correccion
          ayuda="Opcional: del código…"
        />
        <CampoTexto
          v-model="r.filtros.codigoHasta"
          etiqueta="Código hasta"
          sin-correccion
          ayuda="…al código (incluye lo que cuelga de él)."
        />
      </template>
      <AvisoDeCuentas :ver="cuentas.puedeVer" :fallo="cuentas.fallo.value" @reintentar="cuentas.reintentar" />
    </template>

    <div v-if="r.reporte.value" class="space-y-4">
      <EstadoVacio
        v-if="!r.reporte.value.cuentas.length"
        :icono="BookText"
        titulo="No hay cuentas con saldo ni movimiento"
        descripcion="Pruebe con otro rango de fechas, otra cuenta u otro rango de códigos."
      />
      <template v-else>
        <p class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
          {{ r.reporte.value.total }} {{ r.reporte.value.total === 1 ? 'cuenta' : 'cuentas' }} con saldo o movimiento
        </p>
        <TablaDeMovimientos
          v-for="cuenta in r.reporte.value.cuentas"
          :key="cuenta.cuentaId"
          :titulo="`${cuenta.codigo} · ${cuenta.nombre}`"
          :saldo-anterior="cuenta.saldoAnterior"
          :movimientos="cuenta.movimientos"
          :debe="cuenta.debe"
          :haber="cuenta.haber"
          :saldo-final="cuenta.saldoFinal"
        />
        <BotonVerMas
          :faltan="faltanPorTraer(r.reporte.value.cuentas.length, r.reporte.value.total)"
          :cargando="r.cargando.value"
          unidad="cuentas"
          @click="r.verMas"
        />
      </template>
    </div>
  </MarcoDeReporte>
</template>
