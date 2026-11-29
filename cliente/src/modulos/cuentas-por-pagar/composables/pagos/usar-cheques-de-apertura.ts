import { ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiPagos, type ChequeDeApertura } from '../../servicios/pagos.api';
import type { EdicionDePago } from './edicion-de-pago';
import { mensajeDe } from './mensaje-de-error';

type Puede = (permiso: string) => boolean;

/** La lista que pide cada forma: posfechados sin ligar (cheque de apertura) o en circulación (cuenta de apertura). */
async function pedirCheques(edicion: EdicionDePago, puede: Puede): Promise<ChequeDeApertura[]> {
  const { forma, proveedorId } = edicion;
  if (!proveedorId) return [];
  if (forma === 'cheque_de_apertura' && puede('cuentas-por-pagar.pagos.ligar-cheques-de-apertura')) {
    return (await apiPagos.chequesDeApertura(proveedorId)).elementos;
  }
  if (forma === 'cuenta_de_apertura' && puede('cuentas-por-pagar.pagos.aplicar-a-apertura')) {
    return (await apiPagos.chequesEnCirculacion(proveedorId)).elementos;
  }
  return [];
}

/** Al cambiar de forma o de proveedor se suelta lo elegido, que ya no sirve. */
function soltarLoElegido(edicion: EdicionDePago, antes: readonly [string, string] | undefined): void {
  edicion.chequeReferidoId = '';
  if (!antes) return;
  const cambioLaForma = antes[0] !== edicion.forma;
  const cambioElProveedor = edicion.forma === 'cheque_de_apertura' && antes[1] !== edicion.proveedorId;
  if (cambioLaForma || cambioElProveedor) edicion.movimientoId = '';
}

/** Cada vez que cambia la forma o el proveedor: suelta lo elegido y vuelve a pedir la lista. */
function vigilarLaForma(edicion: EdicionDePago, alCambiar: () => Promise<void>): void {
  watch(
    () => [edicion.forma, edicion.proveedorId] as const,
    (_ahora, antes) => {
      soltarLoElegido(edicion, antes);
      void alCambiar();
    },
    { immediate: true },
  );
}

/** Avisa que falló la carga y devuelve el mensaje, que el panel muestra en lugar de la lista vacía. */
function avisarElFallo(error: unknown): string {
  const mensaje = mensajeDe(error, 'No se pudieron cargar los cheques de apertura.');
  usarAvisos().error(mensaje);
  return mensaje;
}

/**
 * Los cheques de la carga inicial que la ventana ofrece según la forma: con «Cheque de apertura», los posfechados sin
 * ligar; con «Cuenta de apertura», los que están en circulación (el campo informativo). Los del nombre del proveedor
 * vienen primero.
 */
export function usarChequesDeApertura(edicion: EdicionDePago, puede: Puede) {
  const cheques = ref<ChequeDeApertura[]>([]);
  const cargando = ref(false);
  const errorDeCheques = ref('');
  let ultimo = 0;

  async function traer(): Promise<void> {
    const numero = ++ultimo;
    cargando.value = true;
    errorDeCheques.value = '';
    try {
      const elementos = await pedirCheques(edicion, puede);
      if (numero === ultimo) cheques.value = elementos;
    } catch (error) {
      if (numero === ultimo) errorDeCheques.value = avisarElFallo(error);
    } finally {
      if (numero === ultimo) cargando.value = false;
    }
  }

  vigilarLaForma(edicion, () => {
    cheques.value = [];
    return traer();
  });
  return { cheques, cargandoCheques: cargando, errorDeCheques, recargarCheques: traer };
}
