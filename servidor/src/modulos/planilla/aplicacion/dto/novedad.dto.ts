import type { DetalleDeComision } from '../../dominio/comision-de-novedad.js';
import type { PagoDeVacaciones } from '../../dominio/datos-de-novedad.js';
import type {
  ClaseDeNovedad,
  EstadoDeNovedad,
  MotivoDeAusencia,
  OrigenDeNovedad,
} from '../../dominio/datos-de-novedad.js';
import type { VistaDeMontos } from './planilla.dto.js';

/** Una novedad como la ve la pantalla; el monto de la clase `monto` sale en `null` sin permiso de ver montos. */
export interface NovedadDto {
  id: string;
  trabajadorId: string;
  localidadId: string;
  grupoDePagoId: string;
  fecha: string;
  clase: ClaseDeNovedad;
  motivoDeAusencia: MotivoDeAusencia | null;
  conceptoId: string | null;
  cantidad: string | null;
  monto: string | null;
  /** El precio copiado en El día de la cuadrilla; sale en `null` sin permiso de ver montos. */
  precio: string | null;
  parteDelDia: string | null;
  parteGarantizada: string | null;
  origen: OrigenDeNovedad;
  moduloDeOrigen: string | null;
  planillaId: string | null;
  estado: EstadoDeNovedad;
  observaciones: string | null;
  periodoDePrestacion: string | null;
  /** Lo que sustenta una comisión; nulo en lo demás y para quien no ve montos. */
  comision?: DetalleDeComision | null;
  /** En las horas con recargo de un destajo, lo que se produjo en ellas. */
  loProducido?: { cantidad: string; unidad: string };
  /** La jornada de la que salió, si es de una cuadrilla: se corrige desde ella. */
  jornadaDeCuadrillaId: string | null;
  /** Solo al registrarla: algo que conviene revisar y no impidió guardarla. */
  aviso?: string;
  /** Solo en el goce de vacaciones. */
  diasHabiles?: string | null;
  pagoDeVacaciones?: PagoDeVacaciones | null;
}

/** Lo que se escribe de una novedad; la planilla, si la hay, pone el grupo y el período contra los que se revisa. */
export interface SolicitudDeNovedad {
  trabajadorId: string;
  fecha: string;
  clase: ClaseDeNovedad;
  motivoDeAusencia?: MotivoDeAusencia | null;
  conceptoId?: string | null;
  cantidad?: string | null;
  monto?: string | null;
  observaciones?: string | null;
  /** Con un monto de aguinaldo o Bono 14: el primer día del período que paga. */
  periodoDePrestacion?: string | null;
  comision?: DetalleDeComision | null;
  /** En las horas con recargo de quien trabajó a destajo: lo que produjo en ellas (PL-MED). */
  producido?: LoProducido | null;
}

export interface LoProducido {
  conceptoId: string;
  cantidad: string;
}

/** Tope de novedades por solicitud (la grilla y el celular mandan en lote). */
export const TOPE_DE_NOVEDADES_POR_LOTE = 200;

export interface FiltroDeNovedades {
  trabajadorId?: string;
  grupoDePagoId?: string;
  desde?: string;
  hasta?: string;
  motivo?: 'vacaciones';
  /** El último día (la fecha más los días de la ausencia) es este o uno posterior. */
  terminaDesde?: string;
  /** Registradas en ese momento (ISO) o antes. */
  registradasHasta?: string;
}

/** El único lugar donde se decide qué monto y qué precio de una novedad ve cada quien (S6). */
export function proyectarMontosDeNovedad<T extends NovedadDto>(novedad: T, vista: VistaDeMontos): T {
  return vista.verMontos ? novedad : { ...novedad, monto: null, precio: null, comision: null };
}
