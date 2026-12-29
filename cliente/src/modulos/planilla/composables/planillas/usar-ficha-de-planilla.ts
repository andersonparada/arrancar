import { computed, type ComputedRef } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiNovedades } from '../../servicios/novedades.api';
import type { LineaDeRecibo, Planilla, Recibo } from '../../servicios/planillas.api';
import { faltasPorPersona } from '../faltas/justificacion-de-falta';
import { usarJustificacion } from '../faltas/usar-justificacion';
import { vacacionesDelPeriodo } from './ausentes-por-vacaciones';
import { esAvisoDeEmbargo } from './avisos-de-embargos';
import { agruparAvisos, recibosPorRevisar } from './avisos-de-recibo';
import { costoDeLaPlanilla } from './costo-de-planilla';
import { esDePrestacionAnual } from './detalles-de-planilla';
import { ajusteDe } from './edicion-de-ajuste';
import { accionesDeLaPlanilla, type AccionesDeLaPlanilla } from './edicion-de-planilla';
import { cuantasPendientes } from './jornadas-de-la-planilla';
import { conteoDePagos } from '../pagos/seleccion-de-recibos';
import { pestanasDeLaPlanilla } from './pestanas-de-planilla';
import { sugerenciaDeLaPlanilla } from './sugerencia-de-la-planilla';
import { usarAccionesDePlanilla } from './usar-acciones-de-planilla';
import { usarAnulacionDeNovedad } from './usar-anulacion-de-novedad';
import { usarCargaDeLaPlanilla } from './usar-carga-de-la-planilla';
import { usarNombresDePlanilla } from './usar-nombres-de-planilla';
import { detallesDelDescanso, trabajosEnDescanso } from './trabajo-en-descanso';
import {
  detallesDeVacaciones,
  etiquetasDeConstancia,
  idDeLaConstancia,
  SIN_GOCE_EN_EL_RECIBO,
} from './vacaciones-en-el-recibo';
import { usarFechaDePago } from './usar-fecha-de-pago';
import { usarComision } from '../novedades/usar-comision';
import { usarPagoDePrestacion } from '../novedades/usar-pago-de-prestacion';
import { usarTrabajoEnDescanso } from '../novedades/usar-trabajo-en-descanso';
import { seImprimenRecibosEnLaFicha } from '../reporte-de-planilla/edicion-de-reporte-de-planilla';
import { usarImpresionDePlanilla } from '../reporte-de-planilla/usar-impresion-de-planilla';
import { usarAjusteDeLinea, usarAnulacion, usarAprobacion } from './usar-ventanas-de-planilla';

type Carga = ReturnType<typeof usarCargaDeLaPlanilla>;

/** Lo que se muestra al aprobar: los embargos y el séptimo que se pierde por una falta. */
const avisosAlAprobar = (recibos: Recibo[]) =>
  agruparAvisos(recibos).filter((a) => esAvisoDeEmbargo(a.codigo) || a.codigo === 'septimo_perdido_por_falta');

/** Lo que trae la ficha, ya listo para mostrar: la planilla, sus recibos, avisos, costo y acciones por estado. */
function usarDatosDeLaFicha(carga: Carga) {
  const planilla = computed(() => carga.ficha.value?.planilla ?? null);
  const recibos = computed(() => carga.ficha.value?.recibos ?? []);
  const novedades = computed(() => carga.ficha.value?.novedades ?? []);
  return {
    ...{ planilla, recibos, novedades },
    faltas: computed(() => faltasPorPersona(novedades.value)),
    pagos: computed(() => carga.ficha.value?.pagos ?? null),
    cambios: computed(() => carga.ficha.value?.cambios ?? null),
    computos: computed(() => carga.ficha.value?.computos ?? null),
    jornadas: computed(() => carga.ficha.value?.jornadas ?? null),
    revision: computed(() => carga.ficha.value?.revision ?? null),
    diasEnDescanso: computed(() => carga.ficha.value?.diasEnDescanso ?? null),
    vacaciones: computed(() => {
      const ficha = carga.ficha.value;
      return ficha ? vacacionesDelPeriodo(ficha.planilla, ficha.delPeriodo, ficha.recibos) : null;
    }),
    acciones: computed(() => (planilla.value ? accionesDeLaPlanilla(planilla.value) : null)),
    costo: computed(() => (planilla.value ? costoDeLaPlanilla(planilla.value) : null)),
    avisos: computed(() => agruparAvisos(recibos.value)),
    avisosDeEmbargos: computed(() => avisosAlAprobar(recibos.value)),
    porRevisar: computed(() => recibosPorRevisar(recibos.value)),
    porPagar: computed(() => conteoDePagos(recibos.value).porPagar),
  };
}

/** Lo pagado con recargo, para revisarlo antes de aprobar y explicarlo en cada recibo. */
function usarLineasEnDescanso(datos: ReturnType<typeof usarDatosDeLaFicha>) {
  const enDescanso = computed(() => trabajosEnDescanso(datos.recibos.value, datos.novedades.value));
  const detalles = computed(() => ({
    ...detallesDelDescanso(enDescanso.value),
    ...detallesDeVacaciones(datos.recibos.value, datos.novedades.value),
  }));
  const etiquetas = computed(() =>
    etiquetasDeConstancia(datos.recibos.value, datos.novedades.value, datos.planilla.value?.tipo === 'vacaciones'),
  );
  return { enDescanso, detalles, etiquetas };
}

/** Solo un finiquito ya calculado y vigente tiene constancias de liquidación; una de vacaciones, las de vacaciones. */
const tieneConstancias = (planilla: Planilla | null, veMontos: boolean): boolean => {
  if (!planilla || planilla.estado === 'borrador' || planilla.estado === 'anulada') return false;
  if (planilla.tipo === 'vacaciones') return true;
  return planilla.tipo === 'finiquito' && veMontos;
};

/** Qué botones de la ficha puede usar quien mira: el estado de la planilla y sus permisos. */
function usarPermisosDeLaFicha(
  acciones: ComputedRef<AccionesDeLaPlanilla | null>,
  planilla: ComputedRef<Planilla | null>,
) {
  const sesion = usarSesion();
  const veMontos = sesion.puede('planilla.montos.ver');
  return {
    veMontos,
    veNovedades: sesion.puede('planilla.novedades.ver'),
    puedeAprobar: veMontos && sesion.puede('planilla.planillas.aprobar'),
    puedePagar: computed(() => Boolean(acciones.value?.pagar) && veMontos && sesion.puede('planilla.pagos.pagar')),
    puedeAjustar: computed(
      () => Boolean(acciones.value?.ajustarLineas) && veMontos && sesion.puede('planilla.planillas.ajustar-linea'),
    ),
    /** La de liquidación lleva dinero y exige ver montos; la de vacaciones no lleva ninguno. */
    puedeImprimirConstancias: computed(() => tieneConstancias(planilla.value, veMontos)),
    puedeImprimirRecibos: computed(() => seImprimenRecibosEnLaFicha(planilla.value?.estado, sesion.puede)),
    puedeAnularNovedades: computed(
      () => Boolean(acciones.value?.capturarNovedades) && sesion.puede('planilla.novedades.crear'),
    ),
  };
}

type Datos = ReturnType<typeof usarDatosDeLaFicha>;

/** La pestaña Pagos solo sale si quien mira los ve y la planilla ya se aprobó; cuenta los pagos vigentes. */
function pagosParaLaPestana(datos: Datos): number | null {
  const estado = datos.planilla.value?.estado;
  if (datos.pagos.value === null || (estado !== 'aprobada' && estado !== 'pagada')) return null;
  return datos.pagos.value.filter((pago) => pago.estado === 'vigente').length;
}

/** Una de vacaciones paga goces y una de Bono 14 un período: no llevan novedades. */
const llevaNovedades = (tipo: Planilla['tipo'] | undefined): boolean =>
  tipo !== undefined && tipo !== 'vacaciones' && !esDePrestacionAnual(tipo);

/** Las pestañas con la cuenta de cada una: recibos, novedades vigentes y recibos con avisos por revisar. */
function usarPestanas(datos: Datos, veNovedades: boolean) {
  return computed(() =>
    pestanasDeLaPlanilla({
      recibos: datos.recibos.value.length,
      novedades: datos.novedades.value.filter((n) => n.estado === 'vigente').length,
      porRevisar: datos.porRevisar.value,
      veNovedades: veNovedades && llevaNovedades(datos.planilla.value?.tipo),
      pagos: pagosParaLaPestana(datos),
      computos: datos.computos.value === null ? null : datos.computos.value.length,
      jornadas: cuantasPendientes(datos.jornadas.value),
    }),
  );
}

/** Las ventanas que cambian la planilla (aprobar, anular, ajustar una línea), la de anular una novedad, la del pago de aguinaldo o Bono 14 y la del trabajo en descanso. */
function usarVentanasDeLaFicha(datos: Datos, acciones: { planillaId: string; recargar: () => Promise<void> }) {
  const { planillaId, recargar } = acciones;
  const nombres = usarNombresDePlanilla();
  return {
    ...nombres,
    aprobacion: usarAprobacion(datos.planilla, datos, recargar),
    anulacion: usarAnulacion(datos.planilla, recargar),
    ajuste: usarAjusteDeLinea(datos.planilla, recargar),
    abrirAjuste: (recibo: Recibo, linea: LineaDeRecibo) => ajusteDe(recibo, linea),
    anulacionDeNovedad: usarAnulacionDeNovedad(nombres.nombreDeLaPersona, recargar),
    justificacion: usarJustificacion(recargar),
    pagoDePrestacion: usarPagoDePrestacion(datos.planilla, nombres.listas, recargar),
    comision: usarComision(datos.planilla, nombres.listas, recargar),
    trabajoEnDescanso: usarTrabajoEnDescanso(datos.planilla, nombres.listas, recargar),
    excelDeNovedades: usarIntercambio(apiNovedades.intercambioDeLaPlanilla(planillaId), recargar),
  };
}

const estadoDeLaCarga = ({ cargando, fallo, recargar }: Carga) => ({ cargando, fallo, recargar });

/** Las ausencias se capturan en borrador: la planilla vuelve a él (preguntando) y se abre la captura. */
function usarRegistroDeAusencia(planilla: ComputedRef<Planilla | null>, volverABorrador: () => Promise<void>) {
  const router = useRouter();
  return async function registrar(): Promise<void> {
    if (planilla.value?.estado === 'calculada') await volverABorrador();
    if (planilla.value?.estado !== 'borrador') return;
    await router.push({ name: 'planilla.planillas.novedades', params: { planillaId: planilla.value.id } });
  };
}

/** Las constancias de la planilla: las de vacaciones o las de liquidación; de una persona o de todas. */
function usarConstanciasDeLaFicha(
  datos: Datos,
  { planillaId, impresion }: { planillaId: string; impresion: ReturnType<typeof usarImpresionDePlanilla> },
) {
  const avisos = usarAvisos();
  function imprimirConstancias(recibo?: Recibo) {
    const tipo = datos.planilla.value?.tipo;
    const id = idDeLaConstancia(tipo, recibo);
    if (id === null) return avisos.error(SIN_GOCE_EN_EL_RECIBO);
    if (tipo !== 'vacaciones') return impresion.imprimirConstancias(planillaId, id);
    return impresion.imprimirVacaciones(planillaId, id);
  }
  return { imprimiendo: impresion.imprimiendo, imprimirConstancias };
}

/** Todo lo que necesita la ficha de una planilla: sus datos, las acciones por estado y por permiso, y las ventanas. */
export function usarFichaDePlanilla(planillaId: string) {
  const carga = usarCargaDeLaPlanilla(planillaId);
  const datos = usarDatosDeLaFicha(carga);
  const permisos = usarPermisosDeLaFicha(datos.acciones, datos.planilla);
  const router = useRouter();
  const impresion = usarImpresionDePlanilla();
  const acciones = usarAccionesDePlanilla(datos.planilla, carga.recargar);
  return {
    registrarAusencia: usarRegistroDeAusencia(datos.planilla, acciones.volverABorrador),
    sugerencia: computed(() =>
      sugerenciaDeLaPlanilla(datos.planilla.value, datos.porRevisar.value, permisos.puedeAprobar),
    ),
    ...usarConstanciasDeLaFicha(datos, { planillaId, impresion }),
    fechaDePago: usarFechaDePago(datos.planilla, carga.recargar),
    imprimirRecibos: () => impresion.imprimirRecibos(planillaId),
    irAPagar: () => router.push({ name: 'planilla.planillas.pagar', params: { planillaId } }),
    ...estadoDeLaCarga(carga),
    ...datos,
    ...usarLineasEnDescanso(datos),
    ...permisos,
    pestanas: usarPestanas(datos, permisos.veNovedades),
    ...acciones,
    ...usarVentanasDeLaFicha(datos, { planillaId, recargar: carga.recargar }),
  };
}
