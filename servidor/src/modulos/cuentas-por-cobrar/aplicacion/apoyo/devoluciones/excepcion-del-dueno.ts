import type { DuenosDeEmpresas } from '../../../../core/autorizacion/aplicacion/puertos/duenos-de-empresas.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { ACCION_DE_DEVOLVER_DIRECTO } from '../../../dominio/devolucion.js';
import { AVISO_DEL_DUENO_CON_FECHA_ANTERIOR, DuenoSoloConFechaDeHoy } from '../../../dominio/errores-del-dueno.js';
import type { AutorizacionesDeDevolucion } from '../../puertos/puertos-de-devoluciones.js';

/** El cierre sin factura válida también admite al dueño solo (FEL-C18A). */
const ACCION_DE_CERRAR = 'cerrar_sin_factura';

interface Dependencias {
  duenos: DuenosDeEmpresas;
  reloj: Reloj;
}

/** La fecha de la devolución; sin ella es la de hoy. */
interface Pedida {
  accion: string | null;
  fecha?: string | undefined;
}

/**
 * El dueño actúa sin otra persona (CXC-DG §8): al cerrar una venta sin factura y al devolver solo dinero recibido sin
 * caja ni banco (lo que además exige la aprobación de Bancos es otra acción), escribiendo otra vez su contraseña y solo con fecha de hoy.
 */
export class ExcepcionDelDueno {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * Si quien pide puede autorizarse a sí mismo por ser el dueño.
   * @throws DuenoSoloConFechaDeHoy si lo es, pero la fecha es otra.
   */
  async puedeAutorizarse(operador: Operador, { accion, fecha }: Pedida): Promise<boolean> {
    if (accion !== ACCION_DE_DEVOLVER_DIRECTO && accion !== ACCION_DE_CERRAR) return false;
    if (!(await this.dependencias.duenos.elUsuarioPuedeActuarSolo())) return false;
    if (fecha !== undefined && fecha !== (await this.dependencias.reloj.hoy(operador))) {
      throw new DuenoSoloConFechaDeHoy();
    }
    return true;
  }

  /** Consume la autorización propia del dueño, comprobando dentro de la transacción que todavía lo sea. */
  async consumir(
    operador: Operador,
    autorizaciones: AutorizacionesDeDevolucion,
    pedida: Pedida & { autorizacionId: string; hash: string },
  ): Promise<boolean> {
    if (pedida.accion !== ACCION_DE_DEVOLVER_DIRECTO) return false;
    if (!(await autorizaciones.consumirPropia(operador, pedida))) return false;
    return this.puedeAutorizarse(operador, pedida);
  }

  /** Lo que se le dice al pedir la autorización: si puede solo y, si es dueño pero la fecha no sirve, por qué. */
  async detalles(operador: Operador, pedida: Pedida): Promise<{ puedeElDueno?: boolean; avisoDelDueno?: string }> {
    try {
      return (await this.puedeAutorizarse(operador, pedida)) ? { puedeElDueno: true } : {};
    } catch (error) {
      if (error instanceof DuenoSoloConFechaDeHoy) return { avisoDelDueno: AVISO_DEL_DUENO_CON_FECHA_ANTERIOR };
      throw error;
    }
  }
}
