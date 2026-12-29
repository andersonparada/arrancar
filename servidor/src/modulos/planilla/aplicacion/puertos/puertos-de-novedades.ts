import type { DescansoDelDia } from '../../dominio/dias-de-cuadrilla/descanso-o-asueto.js';
import type { Jornada, TipoDePago } from '../../dominio/datos-de-puesto.js';
import type { Novedad, NovedadId } from '../../dominio/novedad.js';
import type { ConceptoDeNovedad } from '../../dominio/reglas-de-novedad.js';
import type { FiltroDeNovedades, NovedadDto } from '../dto/novedad.dto.js';

/** Guarda y recupera las novedades para modificarlas. La seguridad por empresa, localidad y grupo (RLS) limita lo que se ve. */
export interface RepositorioDeNovedades {
  buscar(id: NovedadId): Promise<Novedad | null>;
  agregarVarias(novedades: Novedad[]): Promise<void>;
  guardar(novedad: Novedad): Promise<void>;
  /** Dos capturas (o una y un reparto) a la vez no le dan dos días a una persona. */
  bloquearPersonas(trabajadorIds: string[]): Promise<void>;
}

/** Lo que rige a una persona un día: su condición vigente y dónde cae su novedad. */
export interface CondicionDeLaFecha {
  condicionId: string;
  localidadId: string;
  grupoDePagoId: string;
  jornada: Jornada;
  horasSemanales: string | null;
  tipoDePago: TipoDePago;
  /** La relación ya tiene fecha de fin: lo que quede de sus vacaciones se liquida. */
  relacionTerminada?: boolean;
}

/** Lo ya registrado de una persona en una fecha, en centésimas de día y de hora (novedades vigentes). */
export interface RegistradoEnLaFecha {
  dias: number;
  horas: number;
  /** Las horas con recargo del descanso o asueto. */
  horasEnDescanso: number;
}

export interface ConsultasDeNovedades {
  listar(filtro: FiltroDeNovedades): Promise<NovedadDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el usuario no la ve. */
  obtener(novedadId: string): Promise<NovedadDto>;
  /** La condición vigente de la persona en la fecha, con relación vigente; `null` si no tiene o el usuario no la ve. */
  condicionDeLaFecha(trabajadorId: string, fecha: string): Promise<CondicionDeLaFecha | null>;
  concepto(conceptoId: string): Promise<ConceptoDeNovedad | null>;
  registradoEn(trabajadorId: string, fecha: string): Promise<RegistradoEnLaFecha>;
  /** El precio pactado en la condición (o el del concepto) de un concepto activo por unidad; nulo si no lo es. */
  precioPorUnidad(condicionId: string, conceptoId: string): Promise<PrecioPorUnidad | null>;
}

export interface PrecioPorUnidad {
  precio: string | null;
  unidad: string | null;
}

/** Dónde está ya anotado el trabajo de una persona en un día de descanso o asueto. */
export interface TrabajoEnDescansoAnotado {
  /** En El día de la cuadrilla, pendiente o ya pagado desde ahí. */
  enElDia: boolean;
  /** A mano, en «Novedades». */
  enNovedades: boolean;
}

export interface DescansosDeLaPersona {
  /** Si la fecha es el día de descanso de su semana o un asueto suyo, entero o de medio día. */
  descansoDe(trabajadorId: string, fecha: string): Promise<DescansoDelDia>;
  yaAnotado(trabajadorId: string, fecha: string): Promise<TrabajoEnDescansoAnotado>;
}
