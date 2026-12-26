import type { OrdenContinuable, OrdenPorContinuar } from '../../dominio/embargos/continuacion.js';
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

export interface ConsultasDeContinuaciones {
  /** La orden elegida para continuarla; nulo si no es la última de su cadena. */
  porContinuar(descuentoId: string): Promise<OrdenPorContinuar | null>;
  continuables(de: { trabajadorId: string; clase: string }): Promise<OrdenContinuable[]>;
  oficioHasta(descuentoId: string): Promise<string | null>;
  estaEncadenada(descuentoId: string): Promise<boolean>;
}

export interface RepositorioDeOrdenesDeEmbargo extends ConsultasDeContinuaciones {
  /** Con una referencia nueva y única en la empresa. */
  agregar(ubicacion: UbicacionDeOrden, oficio: DatosDelOficio, ordenOriginalId?: string | null): Promise<void>;
  /** Escribe el oficio y, salvo que algo siga por autorizar, da la orden por completa; la referencia no cambia. */
  corregir(descuentoId: string, oficio: DatosDelOficio, porCompletar: boolean): Promise<void>;
  /** Quita la marca de «por completar» a la orden que ya tiene todo lo obligatorio. */
  darPorCompletaSiYaEsta(descuentoId: string): Promise<void>;
  /** El nombre que hoy tiene el beneficiario, como se guarda en «al beneficiario»; nulo si no hay. */
  nombreDelBeneficiario(descuentoId: string): Promise<string | null>;
  delMismoExpediente(orden: {
    trabajadorId: string;
    expediente: string;
    exceptoId: string;
  }): Promise<OrdenDelMismoExpediente | null>;
  deDescuentos(ids: readonly string[]): Promise<Map<string, OrdenDeEmbargoDto>>;
}
