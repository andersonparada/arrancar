import type { ActividadDeSalarioMinimo } from '../../dominio/salario-minimo.js';
import type { FormaDeLabor, FormaDeLaborId } from '../../dominio/forma-de-labor.js';
import type { Labor, LaborId } from '../../dominio/labor.js';
import type { DestinoDelPrecio, PrecioVigente } from '../../dominio/reglas-de-precio.js';
import type { LaborDto, PrecioDeLaborDto, SolicitudDePrecio } from '../dto/labor.dto.js';

/** Guarda y recupera labores y sus formas. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioDeLabores {
  buscar(id: LaborId): Promise<Labor | null>;
  /** Como `buscar`, tomando la fila: los cambios de sus formas van de uno en uno. */
  bloquear(id: LaborId): Promise<Labor | null>;
  agregar(labor: Labor): Promise<void>;
  guardar(labor: Labor): Promise<void>;
  eliminar(labor: Labor): Promise<void>;
  formasDe(id: LaborId): Promise<FormaDeLabor[]>;
  buscarForma(id: FormaDeLaborId): Promise<FormaDeLabor | null>;
  /** Toma la forma: dos cambios de precio a la vez se revisan uno después del otro. */
  bloquearForma(id: FormaDeLaborId): Promise<FormaDeLabor | null>;
  agregarForma(forma: FormaDeLabor): Promise<void>;
  guardarForma(forma: FormaDeLabor): Promise<void>;
  eliminarForma(forma: FormaDeLabor): Promise<void>;
  quitarPredeterminada(id: LaborId): Promise<void>;
}

/** Las labores con sus formas, sin precios (`preciosVigentes` y `preciosProximos` vacíos) y con todos sus datos. */
export interface ConsultasDeLabores {
  listar(): Promise<LaborDto[]>;
  obtener(id: string): Promise<LaborDto>;
}

export interface PrecioNuevo extends SolicitudDePrecio {
  id: string;
  empresaId: string;
}

export interface RepositorioDePrecios {
  /** Los no anulados de esas formas, en una sola consulta. */
  vigentes(formaIds: readonly string[]): Promise<PrecioVigente[]>;
  agregar(precio: PrecioNuevo): Promise<void>;
  anular(id: string, motivo: string): Promise<void>;
  /** El historial (también anulados), de una forma o de todas. */
  listar(formaDeLaborId: string | null): Promise<PrecioDeLaborDto[]>;
  obtener(id: string): Promise<PrecioDeLaborDto>;
}

/** Lo ya anotado en los días, visto en toda la empresa (no solo en lo que el usuario ve). */
export interface UsoDeLabores {
  formaEnUso(formaId: string): Promise<boolean>;
  precioEnUso(precioId: string): Promise<boolean>;
  /** Hasta cinco días con la labor anotada sin siembra y sin planilla aprobada. */
  diasSinSiembra(laborId: string): Promise<string[]>;
  /** El último día pagado con precio en ese destino antes de `antesDe` (nulo: sin límite). */
  ultimoDiaConPrecio(
    destino: Pick<DestinoDelPrecio, 'formaDeLaborId' | 'localidadId'>,
    antesDe: string | null,
  ): Promise<string | null>;
}

export interface ConceptoDeForma {
  id: string;
  tipo: string;
  naturaleza: string;
  formaDeCalculo: string;
  activo: boolean;
}

export interface ConceptosDeFormas {
  porClave(clave: string): Promise<ConceptoDeForma | null>;
  obtener(id: string): Promise<ConceptoDeForma | null>;
}

export interface LocalidadDeLabores {
  id: string;
  nombre: string;
  departamentoCodigo: string | null;
  activo: boolean;
}

export interface LocalidadesDeLabores {
  /** Las que el usuario ve. */
  visibles(): Promise<LocalidadDeLabores[]>;
}

export interface MinimosDeLabores {
  /** El mayor mínimo diario de la fecha entre esos departamentos; `null` si no se sabe (no se adivina). */
  diario(consulta: ConsultaDeMinimo): Promise<string | null>;
  /** Los días, después de la fecha, desde los que rige un mínimo ya cargado. */
  cambiosDespuesDe(fecha: string): Promise<string[]>;
}

export interface ConsultaDeMinimo {
  /** Nula: la predeterminada de la empresa. */
  actividad: ActividadDeSalarioMinimo | null;
  departamentos: readonly (string | null)[];
  fecha: string;
}
