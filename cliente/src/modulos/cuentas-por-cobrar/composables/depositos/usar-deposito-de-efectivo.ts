import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiDepositosDeEfectivo } from '../../servicios/depositos-de-efectivo.api';
import type { DepositoDeEfectivo, EfectivoSinDepositar, ReciboPendiente } from '../../servicios/tipos-de-depositos';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import { usarCuentasParaDepositar } from '../cobros/usar-datos-del-cobro';
import {
  alternarRecibo,
  edicionInicialDeDeposito,
  erroresDelDeposito,
  marcarOQuitarTodos,
  solicitudDeDeposito,
  totalDelDeposito,
  totalMarcado,
  type EdicionDeDeposito,
} from './edicion-de-deposito';
import { usarSumas } from './usar-sumas-del-deposito';

/** Trae el efectivo pendiente; si falla avisa y deja la lista vacía. */
export function usarPendientes() {
  const avisos = usarAvisos();
  const pendientes = ref<EfectivoSinDepositar | null>(null);
  const cargando = ref(false);
  async function cargar(): Promise<void> {
    cargando.value = true;
    try {
      pendientes.value = await apiDepositosDeEfectivo.pendientes();
    } catch (error) {
      pendientes.value = null;
      avisos.error(error instanceof Error ? error.message : 'No se pudo traer el efectivo por depositar.');
    } finally {
      cargando.value = false;
    }
  }
  return { pendientes, cargando, cargar, recibos: computed(() => pendientes.value?.recibos ?? []) };
}

/** La ventana que pide los datos del depósito y los envía; el total de lo marcado sale de los recibos pendientes. */
function usarVentanaDelDeposito(
  recibos: { value: ReciboPendiente[] },
  alTerminar: (nuevo: DepositoDeEfectivo) => unknown,
) {
  const totalDe = (edicion: EdicionDeDeposito) =>
    totalDelDeposito(edicion, totalMarcado(recibos.value, edicion.cobroIds));
  return usarVentanaDeAccion<EdicionDeDeposito, DepositoDeEfectivo>({
    inicial: edicionInicialDeDeposito,
    validar: (edicion) => erroresDelDeposito(edicion, totalDe(edicion)),
    enviar: (edicion) => apiDepositosDeEfectivo.depositar(solicitudDeDeposito(edicion, totalDe(edicion))),
    exito: (deposito) => `Depósito registrado por ${formatearMonto(deposito.montoDepositado)}.`,
    alTerminar,
  });
}

/** La ventana y lo que el servidor avisó del último depósito, para dejarlo fijo en la pantalla que la abrió. */
function usarVentanaConAvisos(recibos: { value: ReciboPendiente[] }, alTerminar: () => unknown) {
  const avisosDelServidor = ref<string[]>([]);
  const ventana = usarVentanaDelDeposito(recibos, (nuevo) => {
    avisosDelServidor.value = nuevo.avisos ?? [];
    return alTerminar();
  });
  return { ventana, edicion: ventana.edicion, avisosDelServidor };
}

/** Al depositar, cambiar la fecha vuelve a proponer el tope entero. */
const topeDelDia = { pedirTope: (fecha?: string) => apiDepositosDeEfectivo.tope(fecha) };

/**
 * La ventana «Depositar efectivo»: trae los recibos de efectivo cobrados directo que siguen pendientes, deja marcar
 * uno o varios, y muestra lo que suman y la diferencia contra lo depositado. Solo se ofrece con Bancos activo y el
 * permiso de depositar. `alTerminar` recarga la pantalla que la abrió.
 */
export function usarDepositoDeEfectivo(alTerminar: () => unknown) {
  const sesion = usarSesion();
  const cuentas = usarCuentasParaDepositar();
  const datos = usarPendientes();
  const { ventana, edicion, avisosDelServidor } = usarVentanaConAvisos(datos.recibos, alTerminar);
  const { proponer, ...sumas } = usarSumas(datos.recibos, ventana, topeDelDia);
  const marcados = (nuevos: string[]): void => void (edicion.value.cobroIds = nuevos);
  return {
    ...ventana,
    ...datos,
    cuentas,
    ...sumas,
    avisosDelServidor,
    disponible: computed(
      () => cuentas.bancosActivo.value && sesion.puede('cuentas-por-cobrar.cobros.depositar-efectivo'),
    ),
    alternar: (cobroId: string) => marcados(alternarRecibo(edicion.value.cobroIds, cobroId)),
    marcarTodos: () => marcados(marcarOQuitarTodos(edicion.value.cobroIds, datos.recibos.value)),
    abrir: async (): Promise<void> => {
      avisosDelServidor.value = [];
      ventana.abrir();
      await Promise.all([datos.cargar(), proponer()]);
    },
  };
}
