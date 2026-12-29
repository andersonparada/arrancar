import { computed, ref, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiDepositosDeEfectivo } from '../../servicios/depositos-de-efectivo.api';
import type { DepositoConRecibos, DepositoDeEfectivo } from '../../servicios/tipos-de-depositos';
import { usarCuentasParaDepositar } from '../cobros/usar-datos-del-cobro';
import { usarSegundaPersona, type SegundaPersona } from '../saldos/usar-segunda-persona';
import { conAutorizacion } from '../usar-autorizacion';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import type { ContextoDelDeposito, CuentasDelDeposito } from './cuentas-del-deposito';
import { dejarAvisos } from './avisos-del-deposito';
import { marcasDe } from './marcas-de-recibos';
import {
  avisoDeFaltanteQueSeQuita,
  edicionParaCorregir,
  erroresDeLaCorreccion,
  montoQueSigue,
  recibosParaCorregir,
} from './correccion-de-deposito';
import {
  edicionInicialDeDeposito,
  solicitudDeDeposito,
  contextoDelDeposito,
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
        resumen: `corregir un depósito y dejarlo en ${formatearMonto(solicitud.montoDepositado)}`,
      }),
  );
}

function usarVentanaDeCorreccion(
  deposito: () => DepositoConRecibos | null,
  { recibos, tope }: { recibos: { value: ReturnType<typeof recibosParaCorregir> }; tope: Ref<number | null> },
  alTerminar: (nuevo: DepositoDeEfectivo) => unknown,
) {
  const segunda = usarSegundaPersona();
  const contextoDe = ({ cobroIds }: EdicionDeDeposito) => contextoDelDeposito(recibos.value, cobroIds, tope.value);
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
  const empezarDeNuevo = seguirLoSinRecibo(deposito, ventana.edicion);
  /** Al abrir, lo propuesto vuelve a ser lo del depósito. */
  const abrirDeNuevo = (): void => {
    empezarDeNuevo();
    ventana.abrir();
  };
  return { ventana: { ...ventana, abrir: abrirDeNuevo }, segunda };
}

/** Mientras no se escriba otro, lo depositado sigue a lo sin recibo. Devuelve cómo volver a empezar al abrir. */
function seguirLoSinRecibo(deposito: () => DepositoConRecibos | null, edicion: Ref<EdicionDeDeposito>) {
  let propuesto = '';
  watch(
    () => edicion.value.montoSinRecibo,
    () => {
      const actual = deposito();
      const monto = actual && montoQueSigue(actual, edicion.value, propuesto);
      if (monto === null) return;
      propuesto = monto;
      edicion.value.montoDepositado = monto;
    },
    { flush: 'sync' },
  );
  return () => void (propuesto = deposito()?.montoDepositado ?? '');
}

/** El tope al corregir cuenta lo que el propio depósito ya llevaba. */
const topeAlCorregir = (deposito: () => DepositoConRecibos | null, tope: Ref<number | null>): OpcionesDeTope => ({
  tope,
  pedirTope: (fecha) => apiDepositosDeEfectivo.topeDeCorreccion(deposito()!.id, fecha),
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

/** Si la corrección se ofrece y, ya abierta, el aviso de que quita el faltante anotado. */
function loQueSeOfrece(
  deposito: () => DepositoConRecibos | null,
  bancosActivo: Readonly<Ref<boolean>>,
  calculo: Readonly<Ref<CuentasDelDeposito>>,
) {
  return {
    disponible: computed(() => bancosActivo.value && sePuedeCorregir(deposito())),
    avisoDeFaltante: computed(() => {
      const actual = deposito();
      return actual && avisoDeFaltanteQueSeQuita(actual, calculo.value);
    }),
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
  const tope = ref<number | null>(null);
  const { ventana, segunda } = usarVentanaDeCorreccion(deposito, { recibos, tope }, alTerminar);
  const { leerTope, ...sumas } = usarSumas(recibos, ventana, topeAlCorregir(deposito, tope));
  return {
    ...ventana,
    ...sumas,
    ...marcasDe(recibos, ventana.edicion),
    cargando: datos.cargando,
    recibos,
    cuentas,
    segunda,
    ...loQueSeOfrece(deposito, cuentas.bancosActivo, sumas.calculo),
    abrir: async (): Promise<void> => {
      ventana.abrir();
      await Promise.all([datos.cargar(), leerTope()]);
    },
  };
}
