<script setup lang="ts">
import { computed } from 'vue';
import { Users } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import AvisoDeCuentas from '../../componentes/reportes/AvisoDeCuentas.vue';
import CamposDeRango from '../../componentes/reportes/CamposDeRango.vue';
import MarcoDeReporte from '../../componentes/reportes/MarcoDeReporte.vue';
import MontoConLado from '../../componentes/reportes/MontoConLado.vue';
import TablaDeMovimientos from '../../componentes/reportes/TablaDeMovimientos.vue';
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

    <div v-if="r.reporte.value" class="space-y-4">
      <p class="font-semibold">{{ r.reporte.value.cuentaCodigo }} · {{ r.reporte.value.cuentaNombre }}</p>
      <EstadoVacio
        v-if="!r.reporte.value.terceros.length"
        :icono="Users"
        titulo="Ningún tercero tiene saldo ni movimiento"
        descripcion="Solo cuentan las líneas que tienen tercero. Pruebe con otro rango de fechas u otra cuenta."
      />
      <template v-else>
        <TablaDeMovimientos
          v-for="tercero in r.reporte.value.terceros"
          :key="tercero.terceroId"
          :titulo="tercero.nombre"
          :saldo-anterior="tercero.saldoAnterior"
          :movimientos="tercero.movimientos"
          :debe="tercero.debe"
          :haber="tercero.haber"
          :saldo-final="tercero.saldoFinal"
        />
        <p class="flex justify-between gap-3 rounded-xl bg-tierra-50 px-3 py-2 font-semibold dark:bg-tierra-800">
          <span>Saldo final de los terceros mostrados</span>
          <MontoConLado :saldo="r.reporte.value.saldoFinal" />
        </p>
      </template>
    </div>
  </MarcoDeReporte>
</template>
