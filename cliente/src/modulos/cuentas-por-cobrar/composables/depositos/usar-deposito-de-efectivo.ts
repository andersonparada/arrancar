import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiDepositosDeEfectivo } from '../../servicios/depositos-de-efectivo.api';
import type { DepositoDeEfectivo, EfectivoSinDepositar, ReciboPendiente } from '../../servicios/tipos-de-depositos';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import { usarCuentasParaDepositar } from '../cobros/usar-datos-del-cobro';
import {
  alternarRecibo,
  diferenciaDelDeposito,
  edicionInicialDeDeposito,
  erroresDelDeposito,
  marcarOQuitarTodos,
  solicitudDeDeposito,
  sinReciboEnCentavos,
  sobreElTope,
  totalDelDeposito,
  totalMarcado,
  type EdicionDeDeposito,
} from './edicion-de-deposito';

/** Trae el efectivo pendiente; si falla avisa y deja la lista vacía. */
function usarPendientes() {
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

/** El tope de lo que se deposita sin recibo con la fecha escrita; al cambiarla se vuelve a proponer entero. */
function usarTope(edicion: Ref<EdicionDeDeposito>, abierta: Ref<boolean>) {
  const tope = ref<number | null>(null);
  async function proponer(): Promise<void> {
    const texto = await apiDepositosDeEfectivo.tope(edicion.value.fecha || undefined).then(
      ({ montoSinRecibo }) => montoSinRecibo,
      () => '',
    );
    const centavos = sinReciboEnCentavos({ ...edicion.value, montoSinRecibo: texto });
    tope.value = texto === '' ? null : centavos;
    edicion.value.montoSinRecibo = tope.value ? texto : '';
  }
  watch(
    () => edicion.value.fecha,
    () => void (abierta.value && proponer()),
  );
  return { tope, proponer };
}

/** Lo que suma la ventana: los recibos marcados, el total, el tope y la diferencia. */
function usarSumas(recibos: { value: ReciboPendiente[] }, ventana: ReturnType<typeof usarVentanaDelDeposito>) {
  const { edicion } = ventana;
  const marcado = computed(() => totalMarcado(recibos.value, edicion.value.cobroIds));
  const total = computed(() => totalDelDeposito(edicion.value, marcado.value));
  const { tope, proponer } = usarTope(edicion, ventana.abierta);
  return {
    marcado,
    total,
    tope,
    proponer,
    sobreElTope: computed(() => sobreElTope(edicion.value, tope.value)),
    diferencia: computed(() => diferenciaDelDeposito(edicion.value, total.value)),
  };
}

/** La ventana que pide los datos del depósito y los envía; el total de lo marcado sale de los recibos pendientes. */
function usarVentanaDelDeposito(recibos: { value: ReciboPendiente[] }, alTerminar: () => unknown) {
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

/**
 * La ventana «Depositar efectivo»: trae los recibos de efectivo cobrados directo que siguen pendientes, deja marcar
 * uno o varios, y muestra lo que suman y la diferencia contra lo depositado. Solo se ofrece con Bancos activo y el
 * permiso de depositar. `alTerminar` recarga la pantalla que la abrió.
 */
export function usarDepositoDeEfectivo(alTerminar: () => unknown) {
  const sesion = usarSesion();
  const cuentas = usarCuentasParaDepositar();
  const datos = usarPendientes();
  const ventana = usarVentanaDelDeposito(datos.recibos, alTerminar);
  const edicion = ventana.edicion;
  const { proponer, ...sumas } = usarSumas(datos.recibos, ventana);
  const marcados = (nuevos: string[]): void => void (edicion.value.cobroIds = nuevos);
  return {
    ...ventana,
    ...datos,
    cuentas,
    ...sumas,
    disponible: computed(
      () => cuentas.bancosActivo.value && sesion.puede('cuentas-por-cobrar.cobros.depositar-efectivo'),
    ),
    alternar: (cobroId: string) => marcados(alternarRecibo(edicion.value.cobroIds, cobroId)),
    marcarTodos: () => marcados(marcarOQuitarTodos(edicion.value.cobroIds, datos.recibos.value)),
    abrir: async (): Promise<void> => {
      ventana.abrir();
      await Promise.all([datos.cargar(), proponer()]);
    },
  };
}
