import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiSaldos } from '../../servicios/saldos.api';
import type { AccionAutorizable } from '../../servicios/tipos-de-caja';
import { usarAutorizacion } from '../usar-autorizacion';

export interface PeticionDeSegundaPersona {
  accion: AccionAutorizable;
  monto: string;
  hashDeOperacion: string;
  /** Qué va a pasar, en una frase para quien autoriza. */
  resumen: string;
}

/**
 * La autorización de otra persona para lo que no pasa por una caja (devolver o anular un cobro directo): busca la venta
 * directa, abre la ventana y devuelve el id de la autorización, o `null` si nadie autorizó.
 */
export function usarSegundaPersona() {
  const autorizacion = usarAutorizacion();
  const avisos = usarAvisos();

  async function pedir(peticion: PeticionDeSegundaPersona): Promise<string | null> {
    try {
      const { cajaId } = await apiSaldos.cajaDeAutorizaciones();
      return await autorizacion.pedir({ cajaId, ...peticion });
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo pedir la autorización. Intente de nuevo.');
      return null;
    }
  }

  return { ventana: autorizacion, pedir };
}

export type SegundaPersona = ReturnType<typeof usarSegundaPersona>;
