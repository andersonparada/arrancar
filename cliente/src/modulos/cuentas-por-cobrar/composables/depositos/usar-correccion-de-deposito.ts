import { computed } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiDepositosDeEfectivo } from '../../servicios/depositos-de-efectivo.api';
import type { DepositoConRecibos, DepositoDeEfectivo } from '../../servicios/tipos-de-depositos';
import { usarCuentasParaDepositar } from '../cobros/usar-datos-del-cobro';
import { usarSegundaPersona, type SegundaPersona } from '../saldos/usar-segunda-persona';
import { conAutorizacion } from '../usar-autorizacion';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import { edicionParaCorregir, erroresDeLaCorreccion, recibosParaCorregir } from './correccion-de-deposito';
import {
  alternarRecibo,
  edicionInicialDeDeposito,
  marcarOQuitarTodos,
  solicitudDeDeposito,
  totalDelDeposito,
  totalMarcado,
  type EdicionDeDeposito,
} from './edicion-de-deposito';
import { usarPendientes } from './usar-deposito-de-efectivo';
import { usarSumas, type OpcionesDeTope } from './usar-sumas-del-deposito';

/** Envía la corrección; si el servidor dice que la autoriza otra persona, la pide y repite. */
function enviarCorreccion(
  { id, edicion, totalCentavos }: { id: string; edicion: EdicionDeDeposito; totalCentavos: number },
  segunda: SegundaPersona,
): Promise<DepositoDeEfectivo> {
  const solicitud = {
    ...solicitudDeDeposito(edicion, totalCentavos),
    motivoDeCorreccion: edicion.motivoDeCorreccion.trim(),
  };
  return conAutorizacion(
    (autorizacionId) =>
      apiDepositosDeEfectivo.corregir(id, { ...solicitud, ...(autorizacionId ? { autorizacionId } : {}) }),
    () =>
      segunda.pedir({
        accion: 'corregir_deposito',
        monto: null,
        correccionDeDeposito: { ...solicitud, depositoId: id },
        resumen: `Se corrige un depósito: quedará en ${formatearMonto(solicitud.montoDepositado)}.`,
      }),
  );
}

function usarVentanaDeCorreccion(
  deposito: () => DepositoConRecibos | null,
  recibos: { value: ReturnType<typeof recibosParaCorregir> },
  alTerminar: (nuevo: DepositoDeEfectivo) => unknown,
) {
  const segunda = usarSegundaPersona();
  const avisos = usarAvisos();
  const totalDe = (edicion: EdicionDeDeposito) =>
    totalDelDeposito(edicion, totalMarcado(recibos.value, edicion.cobroIds));
  const ventana = usarVentanaDeAccion<EdicionDeDeposito, DepositoDeEfectivo>({
    inicial: () => (deposito() ? edicionParaCorregir(deposito()!) : edicionInicialDeDeposito()),
    validar: (edicion) => erroresDeLaCorreccion(edicion, totalDe(edicion)),
    enviar: (edicion) => enviarCorreccion({ id: deposito()!.id, edicion, totalCentavos: totalDe(edicion) }, segunda),
    exito: 'Depósito corregido.',
    alTerminar: (nuevo) => {
      nuevo.avisos?.forEach((aviso) => avisos.info(aviso));
      return alTerminar(nuevo);
    },
  });
  return { ventana, segunda };
}

/** Al cambiar la fecha solo se vuelve a pedir el tope: lo que el depósito llevaba sin recibo no se toca. */
const topeAlCorregir = (deposito: () => DepositoConRecibos | null): OpcionesDeTope => ({
  pedirTope: (fecha) => apiDepositosDeEfectivo.topeDeCorreccion(deposito()!.id, fecha),
  rellenaAlCambiarFecha: false,
});

/** Vigente y con los dos permisos: anular un depósito y depositar. */
function sePuedeCorregir(deposito: DepositoConRecibos | null): boolean {
  const sesion = usarSesion();
  return (
    deposito?.estado === 'vigente' &&
    sesion.puede('cuentas-por-cobrar.cobros.depositar-efectivo') &&
    sesion.puede('cuentas-por-cobrar.cobros.anular-deposito-de-efectivo')
  );
}

/** Marcar y quitar recibos en la ventana. */
function marcasDe(recibos: { value: ReturnType<typeof recibosParaCorregir> }, edicion: { value: EdicionDeDeposito }) {
  const marcados = (nuevos: string[]): void => void (edicion.value.cobroIds = nuevos);
  return {
    alternar: (cobroId: string) => marcados(alternarRecibo(edicion.value.cobroIds, cobroId)),
    marcarTodos: () => marcados(marcarOQuitarTodos(edicion.value.cobroIds, recibos.value)),
  };
}

/** «Corregir depósito»: revierte el anterior y registra el nuevo en una sola operación. */
export function usarCorreccionDeDeposito(
  deposito: () => DepositoConRecibos | null,
  alTerminar: (nuevo: DepositoDeEfectivo) => unknown,
) {
  const cuentas = usarCuentasParaDepositar();
  const datos = usarPendientes();
  const recibos = computed(() => (deposito() ? recibosParaCorregir(deposito()!, datos.recibos.value) : []));
  const { ventana, segunda } = usarVentanaDeCorreccion(deposito, recibos, alTerminar);
  const { proponer, ...sumas } = usarSumas(recibos, ventana, topeAlCorregir(deposito));
  return {
    ...ventana,
    ...sumas,
    ...marcasDe(recibos, ventana.edicion),
    cargando: datos.cargando,
    recibos,
    cuentas,
    segunda,
    disponible: computed(() => cuentas.bancosActivo.value && sePuedeCorregir(deposito())),
    abrir: async (): Promise<void> => {
      ventana.abrir();
      await Promise.all([datos.cargar(), proponer(false)]);
    },
  };
}
