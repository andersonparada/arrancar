import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPagos } from '../../servicios/pagos.api';
import { apiRetiros } from '../../servicios/retiros.api';
import type { AvisoDePago, Pago, Retiro } from '../../servicios/pagos.tipos';
import { apiPlanillas, type Planilla } from '../../servicios/planillas.api';
import { usarNombresDePlanilla } from '../planillas/usar-nombres-de-planilla';
import { accionesDelRetiro } from './acciones-de-pago';
import { numeroDelRetiro } from './detalles-de-pago';
import { entregasPorMarcar } from './recibos-para-firmar';
import { usarAnticiposDelRetiro } from './usar-anticipos-del-retiro';
import { usarAnulacionDePago } from './usar-anulacion-de-pago';
import { usarLiquidacion } from './usar-liquidacion';
import { usarMediosDePago } from './usar-medios-de-pago';
import { usarPermisosDePagos } from './usar-permisos-de-pagos';

const SIN_PAGOS: Pago[] = [];
const SIN_PLANILLAS: Planilla[] = [];

/** El retiro, sus pagos y las planillas aprobadas donde se puede repartir; los dos últimos pueden faltar sin romper la ficha. */
function usarDatosDelRetiro(retiroId: string) {
  const retiro = usarCarga(() => apiRetiros.obtener(retiroId), null, 'No se pudo cargar el retiro.');
  const pagos = usarCarga(
    () => apiPagos.listar({ retiroId }).catch(() => SIN_PAGOS),
    SIN_PAGOS,
    'No se pudieron cargar los pagos del retiro.',
  );
  const planillas = usarCarga(
    () => apiPlanillas.listar({ estado: 'aprobada' }).catch(() => SIN_PLANILLAS),
    SIN_PLANILLAS,
    'No se pudieron cargar las planillas.',
  );
  return { retiro, pagos, planillas };
}

/** Lo que la ficha muestra tal cual vino. */
function resumenDeDatos(datos: ReturnType<typeof usarDatosDelRetiro>) {
  return {
    retiro: datos.retiro.datos,
    cargando: datos.retiro.cargando,
    pagos: datos.pagos.datos,
    planillasPorPagar: datos.planillas.datos,
    nombreDelGrupo: usarNombresDePlanilla().nombreDelGrupo,
  };
}

/** Lo que la ficha deduce del retiro para quien la mira. */
function usarLecturasDelRetiro(datos: ReturnType<typeof usarDatosDelRetiro>) {
  const permisos = usarPermisosDePagos();
  const usuarioId = usarSesion().usuario?.id ?? null;
  const retiro = datos.retiro.datos;
  const quien = { usuarioId, pagar: permisos.pagar };
  return {
    numero: computed(() => (retiro.value ? numeroDelRetiro(retiro.value) : '')),
    acciones: computed(() => (retiro.value ? accionesDelRetiro(retiro.value, permisos) : null)),
    porFirmar: computed(() => (retiro.value ? entregasPorMarcar(retiro.value, datos.pagos.datos.value, quien) : 0)),
  };
}

/** La ficha de un retiro: sus pagos, y abrirlo a repartir, liquidarlo o anularlo según el estado y los permisos. */
export function usarFichaDeRetiro(retiroId: string) {
  const datos = usarDatosDelRetiro(retiroId);
  const retiro = datos.retiro.datos;
  /** Los avisos de la última acción (p. ej. «el custodio liquida su propio retiro»): el servidor solo los manda ahí. */
  const avisos = ref<AvisoDePago[]>([]);
  const recargar = async (resultado?: Retiro): Promise<void> => {
    avisos.value = resultado?.avisos ?? [];
    await Promise.all([datos.retiro.cargar(), datos.pagos.cargar()]);
  };
  const medios = usarMediosDePago();
  return {
    ...resumenDeDatos(datos),
    avisos,
    medios,
    anticipos: usarAnticiposDelRetiro(retiroId, () => recargar()),
    ...usarLecturasDelRetiro(datos),
    anulacion: usarAnulacionDePago({
      enviar: (cuerpo) => apiRetiros.anular(retiroId, cuerpo),
      exito: 'Retiro anulado.',
      alTerminar: recargar,
    }),
    liquidacion: usarLiquidacion({ medios, retiro: () => retiro.value }, recargar),
  };
}
