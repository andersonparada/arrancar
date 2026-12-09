import type { Activo } from '../../dominio/activo.js';
import type { Clase } from '../../dominio/clase.js';
import type { IncisoFiscal } from '../../dominio/incisos-fiscales.js';

/** Lo que las órdenes de otros módulos necesitan buscar: su activo por su origen y la clase que le toca. */
export interface LectorDeOrigen {
  /**
   * El activo que creó ese módulo para ese registro, bloqueado hasta el final de la transacción; `null` si no hay (o no se
   * ve con la seguridad por empresa). Ni el módulo ni el id solos bastan: los dos tienen que coincidir.
   */
  activoDeOrigenBloqueando(entrada: { modulo: string; origenId: string }): Promise<Activo | null>;
  /** La clase activa del inciso fiscal (la primera por nombre), o `null` si la empresa no tiene ninguna. */
  claseActivaDelInciso(inciso: IncisoFiscal): Promise<Clase | null>;
}
