<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { CircleCheck, ListTree, TriangleAlert } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import MarcoDeReporte from '../../componentes/reportes/MarcoDeReporte.vue';
import TablaDelBalance from '../../componentes/reportes/TablaDelBalance.vue';
import { sinVacios } from '../../composables/reportes/filtros-de-reporte';
import { MOMENTOS_DEL_CIERRE, explicacionDelMomento, momentoDe } from '../../composables/reportes/momento-del-cierre';
import { usarReporteDelBalance } from '../../composables/reportes/usar-reportes-de-control';
import { usarExportacionDeReporte } from '../../composables/usar-exportacion-de-reporte';
import { REPORTES_DE_CONTABILIDAD } from '../../textos';

const r = usarReporteDelBalance(useRoute().query);
const lineas = computed(() => {
  const u = r.usados.value;
  if (!u) return [];
  const desde = u.desde ? formatearFecha(u.desde) : `1 de enero de ${u.hasta.slice(0, 4)}`;
  const rango = `Del ${desde} al ${formatearFecha(u.hasta)}`;
  return [rango, u.nivel ? `Hasta el nivel ${u.nivel}` : '', momentoDe(r.reporte.value)].filter(Boolean);
});
const { puedeExportar, exportando, exportar } = usarExportacionDeReporte('balance-de-comprobacion');
const aExcel = () => exportar(r.usados.value && sinVacios(r.usados.value));
</script>

<template>
  <MarcoDeReporte
    :titulo="REPORTES_DE_CONTABILIDAD.balance.titulo"
    :descripcion="REPORTES_DE_CONTABILIDAD.balance.descripcion"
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
      <CampoTexto
        v-model="r.filtros.hasta"
        etiqueta="Corte (hasta)"
        tipo="date"
        requerido
        :error="r.errores.value.hasta"
      />
      <CampoTexto
        v-model="r.filtros.desde"
        etiqueta="Desde"
        tipo="date"
        ayuda="Si lo deja vacío, empieza el 1 de enero del año del corte."
        :error="r.errores.value.desde"
      />
      <CampoTexto
        v-model="r.filtros.nivel"
        etiqueta="Hasta el nivel"
        tipo="number"
        ayuda="Opcional: 1 muestra solo las cuentas mayores."
      />
      <CampoSelector
        v-if="r.reporte.value?.ejercicioCerrado"
        v-model="r.filtros.antesDelCierre"
        etiqueta="Momento"
        :opciones="MOMENTOS_DEL_CIERRE"
      />
    </template>

    <div v-if="r.reporte.value" class="space-y-4">
      <p
        class="flex items-start gap-2 rounded-xl px-3 py-2 text-sm ring-1"
        :class="
          r.reporte.value.cuadra
            ? 'bg-campo-50 text-campo-900 ring-campo-200 dark:bg-campo-950/40 dark:text-campo-100 dark:ring-campo-800'
            : 'bg-red-50 text-red-900 ring-red-200 dark:bg-red-950/40 dark:text-red-100 dark:ring-red-800'
        "
        role="status"
      >
        <component
          :is="r.reporte.value.cuadra ? CircleCheck : TriangleAlert"
          class="mt-0.5 size-4 shrink-0"
          aria-hidden="true"
        />
        <span v-if="r.reporte.value.cuadra">El balance cuadra: el Debe y el Haber coinciden.</span>
        <span v-else>El balance no cuadra. Revise las partidas del período y consulte las cuadraturas.</span>
      </p>
      <p v-if="r.reporte.value.ejercicioCerrado" class="text-sm text-tierra-600 dark:text-tierra-300 print:hidden">
        {{ explicacionDelMomento(r.reporte.value) }}
      </p>
      <EstadoVacio
        v-if="!r.reporte.value.filas.length"
        :icono="ListTree"
        titulo="No hay cuentas con saldo ni movimiento"
        descripcion="Pruebe con otra fecha de corte o quite el nivel."
      />
      <TablaDelBalance v-else :balance="r.reporte.value" />
    </div>
  </MarcoDeReporte>
</template>
