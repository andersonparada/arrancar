import { computed, type ComputedRef } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { LineaDeRecibo, Recibo } from '../../servicios/planillas.api';
import { agruparAvisos, recibosPorRevisar } from './avisos-de-recibo';
import { costoDeLaPlanilla } from './costo-de-planilla';
import { ajusteDe } from './edicion-de-ajuste';
import { accionesDeLaPlanilla, type AccionesDeLaPlanilla } from './edicion-de-planilla';
import { pestanasDeLaPlanilla } from './pestanas-de-planilla';
import { usarAccionesDePlanilla } from './usar-acciones-de-planilla';
import { usarAnulacionDeNovedad } from './usar-anulacion-de-novedad';
import { usarCargaDeLaPlanilla } from './usar-carga-de-la-planilla';
import { usarNombresDePlanilla } from './usar-nombres-de-planilla';
import { usarAjusteDeLinea, usarAnulacion, usarAprobacion } from './usar-ventanas-de-planilla';

type Carga = ReturnType<typeof usarCargaDeLaPlanilla>;

/** Lo que trae la ficha, ya listo para mostrar: la planilla, sus recibos, avisos, costo y acciones por estado. */
function usarDatosDeLaFicha(carga: Carga) {
  const planilla = computed(() => carga.ficha.value?.planilla ?? null);
  const recibos = computed(() => carga.ficha.value?.recibos ?? []);
  return {
    planilla,
    recibos,
    novedades: computed(() => carga.ficha.value?.novedades ?? []),
    cambios: computed(() => carga.ficha.value?.cambios ?? null),
    acciones: computed(() => (planilla.value ? accionesDeLaPlanilla(planilla.value) : null)),
    costo: computed(() => (planilla.value ? costoDeLaPlanilla(planilla.value) : null)),
    avisos: computed(() => agruparAvisos(recibos.value)),
    porRevisar: computed(() => recibosPorRevisar(recibos.value)),
  };
}

/** Qué botones de la ficha puede usar quien mira: el estado de la planilla y sus permisos. */
function usarPermisosDeLaFicha(acciones: ComputedRef<AccionesDeLaPlanilla | null>) {
  const sesion = usarSesion();
  const veMontos = sesion.puede('planilla.montos.ver');
  return {
    veMontos,
    veNovedades: sesion.puede('planilla.novedades.ver'),
    puedeAjustar: computed(
      () => Boolean(acciones.value?.ajustarLineas) && veMontos && sesion.puede('planilla.planillas.ajustar-linea'),
    ),
    puedeAnularNovedades: computed(
      () => Boolean(acciones.value?.capturarNovedades) && sesion.puede('planilla.novedades.crear'),
    ),
  };
}

type Datos = ReturnType<typeof usarDatosDeLaFicha>;

/** Las pestañas con la cuenta de cada una: recibos, novedades vigentes y recibos con avisos por revisar. */
function usarPestanas(datos: Datos, veNovedades: boolean) {
  return computed(() =>
    pestanasDeLaPlanilla({
      recibos: datos.recibos.value.length,
      novedades: datos.novedades.value.filter((n) => n.estado === 'vigente').length,
      porRevisar: datos.porRevisar.value,
      veNovedades,
    }),
  );
}

/** Las ventanas que cambian la planilla (aprobar, anular, ajustar una línea) y la de anular una novedad. */
function usarVentanasDeLaFicha(datos: Datos, recargar: () => Promise<void>) {
  const nombres = usarNombresDePlanilla();
  return {
    ...nombres,
    aprobacion: usarAprobacion(datos.planilla, datos.cambios, recargar),
    anulacion: usarAnulacion(datos.planilla, recargar),
    ajuste: usarAjusteDeLinea(datos.planilla, recargar),
    abrirAjuste: (recibo: Recibo, linea: LineaDeRecibo) =>
      ajusteDe(recibo, linea, nombres.nombreDelConcepto(linea.conceptoId, linea.codigo)),
    anulacionDeNovedad: usarAnulacionDeNovedad(nombres.nombreDeLaPersona, recargar),
  };
}

/** Todo lo que necesita la ficha de una planilla: sus datos, las acciones por estado y por permiso, y las ventanas. */
export function usarFichaDePlanilla(planillaId: string) {
  const carga = usarCargaDeLaPlanilla(planillaId);
  const datos = usarDatosDeLaFicha(carga);
  const permisos = usarPermisosDeLaFicha(datos.acciones);
  return {
    cargando: carga.cargando,
    fallo: carga.fallo,
    ...datos,
    ...permisos,
    pestanas: usarPestanas(datos, permisos.veNovedades),
    ...usarAccionesDePlanilla(datos.planilla, carga.recargar),
    ...usarVentanasDeLaFicha(datos, carga.recargar),
  };
}
