import type { DatosDelOficio } from '../../dominio/embargos/datos-de-orden.js';
import type { FormaDeDescuento } from '../../dominio/datos-de-descuento.js';
import type { OrdenDeEmbargoDto } from '../dto/orden-de-embargo.dto.js';
import type { UbicacionDeOrden } from './puertos-de-embargos.js';

/** Otra orden vigente de la persona con el mismo expediente: lo que hace falta para decir la diferencia. */
export interface OrdenDelMismoExpediente {
  forma: FormaDeDescuento;
  cuota: string | null;
  porcentaje: string | null;
}

export interface RepositorioDeOrdenesDeEmbargo {
  /** Con una referencia nueva y única en la empresa. */
  agregar(ubicacion: UbicacionDeOrden, oficio: DatosDelOficio): Promise<void>;
  /** Escribe el oficio y da la orden por completa; la referencia no cambia. */
  corregir(descuentoId: string, oficio: DatosDelOficio): Promise<void>;
  delMismoExpediente(orden: {
    trabajadorId: string;
    expediente: string;
    exceptoId: string;
  }): Promise<OrdenDelMismoExpediente | null>;
  deDescuentos(ids: readonly string[]): Promise<Map<string, OrdenDeEmbargoDto>>;
}
