import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPrestaciones, type ResumenDelBono } from '../../servicios/prestaciones.api';
import { hoyEnIso } from '../labores/formatos';
import { avisosDelCalculo } from '../planillas/avisos-del-calculo';
import { usarAccionConVentana } from '../planillas/usar-accion-con-ventana';
import {
  cuentasDelResumen,
  fueraDeLaPlanilla,
  gruposDelFiltro,
  opcionesDePeriodo,
  periodoPorOmision,
  problemaDeLaFecha,
  totalPorPagar,
  type Filtro,
} from './resumen-de-bono';

const cerrada = () => ({ abierta: false, fechaDePago: '' });

/** Preparar: la ventana resume lo que va a pasar y pide solo la fecha de pago. */
function usarPreparacion(resumen: Ref<ResumenDelBono | null>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const accion = usarAccionConVentana({
    cerrada,
    validar: ({ fechaDePago }): Record<string, string> => {
      const problema = problemaDeLaFecha(fechaDePago, resumen.value!);
      return problema ? { fechaDePago: problema } : {};
    },
    enviar: ({ fechaDePago }) => apiPrestaciones.prepararBono(resumen.value!.periodo, fechaDePago),
    exito: ({ planillas }) =>
      planillas.length === 1
        ? 'Planilla de Bono 14 calculada. Revísela y apruébela.'
        : `${planillas.length} planillas de Bono 14 calculadas. Revíselas y apruébelas.`,
    alTerminar: ({ planillas, gruposFueraDeAlcance }) => {
      for (const texto of new Set(planillas.flatMap(avisosDelCalculo))) avisos.info(texto);
      if (gruposFueraDeAlcance.length) {
        avisos.info(`No se prepararon (no ve a todas sus personas): ${gruposFueraDeAlcance.join(', ')}.`);
      }
      return recargar();
    },
  });
  const abrir = () => accion.abrir({ abierta: true, fechaDePago: resumen.value!.fechaDePagoPropuesta });
  return { ...accion, abrir };
}

/** Preparar crea y calcula planillas: pide los tres permisos que exige el servidor. */
function usarPermisoDePreparar(): boolean {
  const { puede } = usarSesion();
  return ['planilla.planillas.crear', 'planilla.planillas.calcular', 'planilla.montos.ver'].every((p) => puede(p));
}

/** El resumen del período elegido; al cambiarlo se quita el anterior y el filtro. */
function usarResumen(periodo: Ref<string>, filtro: Ref<Filtro>) {
  const carga = usarCarga<ResumenDelBono | null>(
    () => apiPrestaciones.resumenDelBono(periodo.value),
    null,
    'No se pudo calcular el Bono 14 del período.',
  );
  watch(periodo, () => {
    carga.datos.value = null;
    filtro.value = 'todas';
    void carga.cargar();
  });
  return carga;
}

/** Todo lo de la pantalla «Bono 14»: el período, el resumen, los filtros y preparar. */
export function usarBono14() {
  const hoy = hoyEnIso();
  const periodo = ref(periodoPorOmision(hoy));
  const filtro = ref<Filtro>('todas');
  const carga = usarResumen(periodo, filtro);
  const resumen = carga.datos;
  return {
    periodo,
    periodos: opcionesDePeriodo(hoy),
    filtro,
    resumen,
    cargando: carga.cargando,
    fallo: carga.fallo,
    cuentas: computed(() => (resumen.value ? cuentasDelResumen(resumen.value) : null)),
    grupos: computed(() => gruposDelFiltro(resumen.value?.grupos ?? [], filtro.value)),
    fuera: computed(() => (resumen.value ? fueraDeLaPlanilla(resumen.value) : [])),
    total: computed(() => (resumen.value ? totalPorPagar(resumen.value) : null)),
    puedePreparar: usarPermisoDePreparar(),
    preparacion: usarPreparacion(resumen, carga.cargar),
  };
}
