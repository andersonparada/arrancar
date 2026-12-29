import type { ClaseDeCambio } from '../../dominio/cambios.js';
import type { DatosDePresupuesto, EstadoDePresupuesto, FuenteDelReal } from '../../dominio/presupuesto.js';
import type { DatosDeRenglon } from '../../dominio/renglon.js';
import type { MedidaDeRubro } from '../../dominio/rubro.js';

export interface PresupuestoDto extends DatosDePresupuesto {
  id: string;
  estado: EstadoDePresupuesto;
  fuenteDelReal: FuenteDelReal | null;
  aprobadoPor: string | null;
  aprobadoEn: string | null;
  esPrincipal: boolean;
}

export interface RenglonDto {
  id: string;
  rubroId: string;
  rubroNombre: string;
  mide: MedidaDeRubro;
  mes: string;
  descripcion: string | null;
  cantidad: string | null;
  costoUnitario: string | null;
  /** El original. */
  monto: string;
  /** El original más sus cambios. */
  montoVigente: string;
  mesesParaPagar: number;
}

/** Sin totales: lo que se gasta, lo que se compra y lo que entra no se suman entre sí. */
export interface PresupuestoConRenglonesDto extends PresupuestoDto {
  renglones: RenglonDto[];
}

export interface CambioDto {
  id: string;
  renglonId: string;
  monto: string;
  clase: ClaseDeCambio;
  trasladoId: string | null;
  motivo: string | null;
  creadoEn: string;
  creadoPor: string | null;
}

export type SolicitudDePresupuesto = DatosDePresupuesto;
export type SolicitudDeRenglon = DatosDeRenglon;

/** Lo que se quita y se agrega de una sola vez en un borrador. */
export interface SolicitudDeLote {
  agregar: SolicitudDeRenglon[];
  quitar: string[];
  claveDeIdempotencia?: string | null;
}

export interface SolicitudDeCambio {
  clase: ClaseDeCambio;
  renglonId: string;
  renglonDestinoId?: string | null;
  monto: string;
  motivo: string | null;
  claveDeIdempotencia?: string | null;
}

/** Algo que no estaba previsto en un aprobado: un renglón nuevo cuyo dinero entra como ampliación o traslado. */
export interface SolicitudDeNoPrevisto {
  rubroId: string;
  mes: string;
  descripcion: string | null;
  mesesParaPagar: number;
  monto: string;
  /** Si el dinero sale de otro renglón, cuál; sin él, se amplía. */
  renglonOrigenId?: string | null;
  motivo: string | null;
  claveDeIdempotencia?: string | null;
}

export interface SolicitudDeCopia {
  nombre: string;
  mesInicial: string;
}

export interface CopiaDePresupuestoDto {
  presupuesto: PresupuestoConRenglonesDto;
  /** Renglones que no pasaron: su rubro está inactivo o se habían reducido a cero. */
  omitidos: number;
}
