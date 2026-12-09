import { computed, ref } from 'vue';
import { apiCaja } from '../servicios/caja.api';
import { apiCobros } from '../servicios/cobros.api';
import type { CuentaParaDepositar } from '../servicios/tipos-de-cobros';
import type { Movimiento, NotaDeBancosCandidata } from '../servicios/tipos-de-caja';
import { opcionesDeCuentas } from './cobros/usar-datos-del-cobro';
import {
  edicionInicialDeDepositoEnBancos,
  erroresDelDepositoEnBancos,
  opcionesDeNotas,
  solicitudDelDepositoEnBancos,
  type EdicionDeDepositoEnBancos,
} from './edicion-de-deposito-en-bancos';
import type { DatosDeLaCaja } from './usar-datos-de-la-caja';
import { usarVentanaDeAccion } from './usar-ventana-de-accion';

const AVISO_SIN_CUENTAS =
  'No se pudieron traer las cuentas bancarias. Puede que no tenga permiso para verlas en Bancos: pida que se lo habiliten.';

/** Lo que se trae al abrir la ventana: las cuentas donde depositar y las notas que ya existen; cada falla se explica. */
function usarOpcionesDeBancos() {
  const cuentas = ref<CuentaParaDepositar[]>([]);
  const notas = ref<NotaDeBancosCandidata[]>([]);
  const aviso = ref<string | null>(null);
  const cargando = ref(false);
  async function cargar(movimiento: Movimiento): Promise<void> {
    cargando.value = true;
    aviso.value = null;
    const [deCuentas, deNotas] = await Promise.allSettled([
      apiCobros.cuentasParaDepositar(),
      apiCaja.notasParaConfirmar(movimiento.id),
    ]);
    cuentas.value = deCuentas.status === 'fulfilled' ? deCuentas.value : [];
    notas.value = deNotas.status === 'fulfilled' ? deNotas.value : [];
    if (deCuentas.status === 'rejected') aviso.value = AVISO_SIN_CUENTAS;
    cargando.value = false;
  }
  return {
    aviso,
    cargando,
    cargar,
    opcionesDeCuentas: computed(() => opcionesDeCuentas(cuentas.value)),
    opcionesDeNotas: computed(() => opcionesDeNotas(notas.value)),
  };
}

/**
 * La ventana que confirma un depósito con Bancos (VCJ-10): se elige la cuenta donde se depositó (se registra la nota de
 * crédito) o una nota de Bancos que ya existe, del mismo monto. `datos` recarga la pantalla al terminar.
 */
export function usarDepositoEnBancos(datos: DatosDeLaCaja) {
  const pendiente = ref<Movimiento | null>(null);
  const opciones = usarOpcionesDeBancos();
  const ventana = usarVentanaDeAccion<EdicionDeDepositoEnBancos, Movimiento>({
    inicial: edicionInicialDeDepositoEnBancos,
    validar: erroresDelDepositoEnBancos,
    enviar: (edicion) => apiCaja.confirmarDeposito(pendiente.value!.id, solicitudDelDepositoEnBancos(edicion)),
    exito: 'Depósito confirmado: quedó ligado a su nota de Bancos.',
    alTerminar: () => datos.recargar(),
  });
  return {
    ...ventana,
    ...opciones,
    pendiente,
    abrir: async (movimiento: Movimiento): Promise<void> => {
      pendiente.value = movimiento;
      ventana.abrir();
      await opciones.cargar(movimiento);
    },
  };
}
