import { computed, ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiDepositosDeEfectivo } from '../../servicios/depositos-de-efectivo.api';
import type { DepositoConRecibos, DepositoDeEfectivo } from '../../servicios/tipos-de-depositos';
import { usarCuentasParaDepositar } from '../cobros/usar-datos-del-cobro';
import { usarSegundaPersona, type SegundaPersona } from '../saldos/usar-segunda-persona';
import { conAutorizacion } from '../usar-autorizacion';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import type { ContextoDelDeposito } from './cuentas-del-deposito';
import { dejarAvisos } from './avisos-del-deposito';
import { marcasDe } from './marcas-de-recibos';
import { edicionParaCorregir, erroresDeLaCorreccion, recibosParaCorregir } from './correccion-de-deposito';
import {
  edicionInicialDeDeposito,
  solicitudDeDeposito,
  totalMarcado,
  type EdicionDeDeposito,
} from './edicion-de-deposito';
import { usarPendientes } from './usar-deposito-de-efectivo';
import { usarSumas, type OpcionesDeTope } from './usar-sumas-del-deposito';

/** Envía la corrección; si el servidor dice que la autoriza otra persona, la pide y repite. */
function enviarCorreccion(
  { id, edicion, contexto }: { id: string; edicion: EdicionDeDeposito; contexto: ContextoDelDeposito },
  segunda: SegundaPersona,
): Promise<DepositoDeEfectivo> {
  const solicitud = {
    ...solicitudDeDeposito(edicion, contexto),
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
  { recibos, tope }: { recibos: { value: ReturnType<typeof recibosParaCorregir> }; tope: Ref<number | null> },
  alTerminar: (nuevo: DepositoDeEfectivo) => unknown,
) {
  const segunda = usarSegundaPersona();
  const contextoDe = ({ cobroIds }: EdicionDeDeposito) => ({
    marcadoCentavos: totalMarcado(recibos.value, cobroIds),
    topeCentavos: tope.value,
  });
  const ventana = usarVentanaDeAccion<EdicionDeDeposito, DepositoDeEfectivo>({
    inicial: () => (deposito() ? edicionParaCorregir(deposito()!) : edicionInicialDeDeposito()),
    validar: (edicion) => erroresDeLaCorreccion(edicion, contextoDe(edicion)),
    enviar: (edicion) => enviarCorreccion({ id: deposito()!.id, edicion, contexto: contextoDe(edicion) }, segunda),
    exito: 'Depósito corregido.',
    alTerminar: (nuevo) => {
      dejarAvisos(nuevo.id, nuevo.avisos);
      return alTerminar(nuevo);
    },
  });
  return { ventana, segunda };
}

/** Al cambiar la fecha solo se vuelve a pedir el tope: lo que el depósito llevaba sin recibo no se toca. */
const topeAlCorregir = (deposito: () => DepositoConRecibos | null, tope: Ref<number | null>): OpcionesDeTope => ({
  tope,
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

/** «Corregir depósito»: revierte el anterior y registra el nuevo en una sola operación. */
export function usarCorreccionDeDeposito(
  deposito: () => DepositoConRecibos | null,
  alTerminar: (nuevo: DepositoDeEfectivo) => unknown,
) {
  const cuentas = usarCuentasParaDepositar();
  const datos = usarPendientes();
  const recibos = computed(() => (deposito() ? recibosParaCorregir(deposito()!, datos.recibos.value) : []));
  const tope = ref<number | null>(null);
  const { ventana, segunda } = usarVentanaDeCorreccion(deposito, { recibos, tope }, alTerminar);
  const { proponer, ...sumas } = usarSumas(recibos, ventana, topeAlCorregir(deposito, tope));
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
