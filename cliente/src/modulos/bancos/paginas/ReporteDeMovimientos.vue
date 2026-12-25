<script setup lang="ts">
import { computed } from 'vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha, formatearTexto } from '@/modulos/core/utilidades/formato';
import FiltrosDeMovimientos from '../componentes/movimientos/FiltrosDeMovimientos.vue';
import ResumenDeSinClasificar from '../componentes/movimientos/ResumenDeSinClasificar.vue';
import VentanaDeReclasificar from '../componentes/movimientos/VentanaDeReclasificar.vue';
import VentanaDeTercero from '../componentes/movimientos/VentanaDeTercero.vue';
import { usarAsignacionDeTercero } from '../composables/movimientos/usar-asignacion-de-tercero';
import TablaDelReporte from '../componentes/movimientos/TablaDelReporte.vue';
import { opcionesDeFiltroDeConcepto } from '../composables/conceptos/opciones-de-concepto';
import { usarCatalogoDeConceptos } from '../composables/conceptos/usar-catalogo-de-conceptos';
import { usarReferenciasDeCuenta } from '../composables/cuentas-bancarias/referencias-de-cuenta';
import { filtroDeLaConsulta } from '../composables/movimientos/filtros-de-movimientos';
import { usarReclasificacionDeFila } from '../composables/movimientos/usar-reclasificacion-de-fila';
import { usarReporteDeMovimientos } from '../composables/movimientos/usar-reporte-de-movimientos';
import { textoDeCuentaConMoneda } from '../composables/comunes/moneda-de-la-cuenta';
import { apiMovimientos } from '../servicios/movimientos.api';
import { VENTANAS_BANCOS } from '../textos';

const PERMISOS_DE_INTERCAMBIO = { exportar: 'bancos.movimientos.exportar' };
const ventana = VENTANAS_BANCOS.movimientos;
const sesion = usarSesion();
const { filtros, reporte, cargando, cargar } = usarReporteDeMovimientos();
const reclasificacion = usarReclasificacionDeFila(cargar);
const asignacion = usarAsignacionDeTercero(cargar);
/** Lo que todavía no dice de quién es, para indicarlo a varios a la vez. */
const sinTercero = computed(() => reporte.value.filas.filter((f) => !f.terceroId && asignacion.puede(f)));
const { filtroDeCuenta: opcionesDeCuenta, cuentasBancarias } = usarReferenciasDeCuenta();
const { conceptos } = usarCatalogoDeConceptos();
const opcionesDeConcepto = computed(() => opcionesDeFiltroDeConcepto(conceptos.value));
const intercambio = usarIntercambio(apiMovimientos.intercambio, async () => {});

/** Con un concepto elegido no hay saldo corrido: sería el de solo algunas filas. */
const conCuenta = computed(() => !!filtros.cuentaBancariaId && !filtros.conceptoId);
const nombreDelConcepto = computed(() => conceptos.value.find((c) => c.id === filtros.conceptoId)?.nombre ?? null);
const cuentaElegida = computed(() => cuentasBancarias.value.find((c) => c.id === filtros.cuentaBancariaId));
const nombreDeLaCuenta = computed(() =>
  cuentaElegida.value ? textoDeCuentaConMoneda(cuentaElegida.value.nombre, cuentaElegida.value.moneda) : null,
);
const rango = computed(() => `${formatearFecha(filtros.desde) || 'Siempre'} — ${formatearFecha(filtros.hasta)}`);

const imprimir = (): void => window.print();
const exportar = (): Promise<void> => intercambio.exportar(filtroDeLaConsulta(filtros));
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" class="print:hidden">
      <AccionesDeIntercambio :permisos="PERMISOS_DE_INTERCAMBIO" @exportar="exportar" />
      <BotonBase v-if="sinTercero.length > 1" variante="secundario" @click="asignacion.abrir(sinTercero)">
        Indicar de quién es a varios
      </BotonBase>
      <BotonBase variante="secundario" @click="imprimir">Imprimir</BotonBase>
    </EncabezadoPagina>

    <FiltrosDeMovimientos
      v-model="filtros"
      :opciones-de-cuenta="opcionesDeCuenta"
      :opciones-de-concepto="opcionesDeConcepto"
      class="print:hidden"
    />
    <ResumenDeSinClasificar :resumen="reporte.sinClasificar" />

    <TarjetaBase class="hidden print:block print:shadow-none print:ring-0">
      <h2 class="text-lg font-semibold">Reporte de movimientos</h2>
      <dl class="mt-2 grid grid-cols-4 gap-4 text-sm">
        <div>
          <dt class="text-xs text-tierra-500">Empresa</dt>
          <dd>{{ formatearTexto(sesion.empresa?.nombre) }}</dd>
        </div>
        <div>
          <dt class="text-xs text-tierra-500">Cuenta</dt>
          <dd>{{ formatearTexto(nombreDeLaCuenta) }}</dd>
        </div>
        <div>
          <dt class="text-xs text-tierra-500">Concepto</dt>
          <dd>{{ nombreDelConcepto ?? 'Todos' }}</dd>
        </div>
        <div>
          <dt class="text-xs text-tierra-500">Periodo</dt>
          <dd>{{ rango }}</dd>
        </div>
      </dl>
    </TarjetaBase>

    <p v-if="cargando" class="text-sm text-tierra-500 print:hidden">Cargando…</p>
    <TablaDelReporte
      v-else
      :reporte="reporte"
      :con-cuenta="conCuenta"
      :moneda="cuentaElegida?.moneda"
      :puede-reclasificar="reclasificacion.puede"
      :puede-asignar="asignacion.puede"
      @reclasificar="reclasificacion.abrir"
      @asignar="asignacion.abrir([$event])"
    />
    <VentanaDeTercero
      v-model:elegidos="asignacion.elegidos.value"
      v-model:tercero-id="asignacion.terceroId.value"
      :candidatos="asignacion.candidatos.value"
      :errores="asignacion.errores.value"
      :enviando="asignacion.enviando.value"
      @cerrar="asignacion.cerrar"
      @confirmar="asignacion.confirmar"
    />
    <VentanaDeReclasificar
      v-model:concepto="reclasificacion.conceptoId.value"
      :fila="reclasificacion.fila.value"
      :opciones="reclasificacion.opciones.value"
      :nombre-elegido="reclasificacion.nombreElegido.value"
      :errores="reclasificacion.errores.value"
      :enviando="reclasificacion.enviando.value"
      @cerrar="reclasificacion.cerrar"
      @confirmar="reclasificacion.confirmar"
    />
  </div>
</template>
