import { computed, onMounted, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAutorizaciones } from '../../servicios/autorizaciones.api';
import { apiPagosEnCaja } from '../../servicios/pagos-en-caja.api';
import type { DatosParaAnularRecibo } from '../../servicios/tipos-de-pagos-en-caja';
import { solicitarAceptacion } from '../aceptacion-de-devolucion';
import { hashDeLaOperacion } from '../hash-de-autorizacion';
import type { Credenciales } from '../usar-cobro';
import { razonParaNoAnular } from './anulacion-de-recibo';

const PERMISO = 'cuentas-por-cobrar.pagos.anular';
const PERMISO_DEL_PASADO = 'cuentas-por-cobrar.pagos.anular-turno-cerrado';

export interface AnulacionEscrita extends Credenciales {
  motivo: string;
  referencia: string;
  /** Quien responde por el turno de donde sale el dinero. */
  aceptacion: Credenciales;
}

/** La aceptación de quien responde por el turno abierto, si el dinero sale de él. */
function aceptar(cobroId: string, datos: DatosParaAnularRecibo, quien: Credenciales): Promise<string | null> {
  const { cajaId, turnoAbiertoId, turnoCerrado, responsable, salidas } = datos;
  if (!turnoCerrado || !turnoAbiertoId || !responsable) return Promise.resolve(null);
  return solicitarAceptacion({ cajaId, turnoId: turnoAbiertoId, documentoId: cobroId, salidas }, quien);
}

/** Pide la autorización ligada al recibo y con ella anula. */
async function anularConAutorizacion(cobroId: string, datos: DatosParaAnularRecibo, escrito: AnulacionEscrita) {
  const { motivo, referencia, aceptacion, ...credenciales } = escrito;
  const operacion = { accion: 'anular_recibo' as const, cajaId: datos.cajaId, referencia: cobroId, monto: datos.monto };
  const { autorizacionId } = await apiAutorizaciones.solicitar({
    ...operacion,
    ...credenciales,
    hashDeOperacion: await hashDeLaOperacion(operacion),
    delPasado: datos.turnoCerrado,
  });
  await apiPagosEnCaja.anular(cobroId, {
    ...{ motivo: motivo.trim(), autorizacionId, turnoId: datos.turnoCerrado ? datos.turnoAbiertoId : null },
    referencia: referencia.trim() || null,
    autorizacionDeDevolucionId: await aceptar(cobroId, datos, aceptacion),
  });
}

/** Lo que el servidor dice del recibo; nada si el usuario no puede anular o la cartera está apagada. */
function usarDatosParaAnular(cobroId: string) {
  const sesion = usarSesion();
  const datos = ref<DatosParaAnularRecibo | null>(null);

  async function consultar(): Promise<void> {
    datos.value = null;
    if (!sesion.puede(PERMISO) || !sesion.config('cuentas-por-cobrar.funciones.cartera', false)) return;
    datos.value = await apiPagosEnCaja.datosParaAnular(cobroId).catch(() => null);
  }

  onMounted(consultar);
  const razon = computed(() => (datos.value ? razonParaNoAnular(datos.value, sesion.puede(PERMISO_DEL_PASADO)) : null));
  return { datos, razon, consultar };
}

/** Anular un recibo de la caja desde su hoja: solo si el usuario puede y el servidor dice que se puede. */
export function usarAnulacionDeRecibo(cobroId: string, alAnular: () => void) {
  const formulario = usarFormulario();
  const { datos, razon, consultar } = usarDatosParaAnular(cobroId);
  const abierta = ref(false);

  async function anular(escrito: AnulacionEscrita): Promise<void> {
    const actuales = datos.value;
    if (!actuales) return;
    const anulado = await formulario.enviar(async () => {
      await anularConAutorizacion(cobroId, actuales, escrito);
      usarAvisos().exito('Recibo anulado.');
    });
    if (!anulado) return;
    abierta.value = false;
    alAnular();
    await consultar();
  }

  return { datos, razon, abierta, anulando: formulario.enviando, errores: formulario.errores, anular };
}
