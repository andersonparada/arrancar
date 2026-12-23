import type { Novedad } from '../../dominio/novedad.js';
import type { FormaDePagoDelAsistente } from '../../dominio/cuadrillas/datos-de-jornada.js';
import type { TipoDePago } from '../../dominio/datos-de-puesto.js';
import type { PersonaFueraDeLaFechaDto } from '../dto/datos-para-el-reparto.dto.js';
import type { PersonaSugeridaDto } from '../dto/jornada-de-cuadrilla.dto.js';

export interface AsistenteGuardado {
  id: string;
  empresaId: string;
  jornadaId: string;
  localidadId: string;
  grupoDePagoId: string;
  trabajadorId: string;
  jornales: string;
  unidades: string | null;
  sePagaPor: FormaDePagoDelAsistente;
  altaEnElReparto: boolean;
}

export interface RepositorioDeReparto {
  asistentesVigentes(jornadaId: string): Promise<AsistenteGuardado[]>;
  /** Los grupos de las novedades vigentes del reparto: sus planillas hay que esperarlas. */
  gruposDeSusNovedades(jornadaId: string): Promise<string[]>;
  /** Anula las que ninguna planilla tomó; devuelve cuántas. */
  anularNovedades(jornadaId: string): Promise<number>;
  retirar(jornadaId: string): Promise<void>;
  agregar(asistentes: AsistenteGuardado[]): Promise<void>;
  agregarNovedades(novedades: Novedad[]): Promise<void>;
  /** El mismo candado que toma la captura a mano: dos a la vez no le dan dos días a una persona. */
  bloquearPersonas(trabajadorIds: string[]): Promise<void>;
}

export interface ConceptoAsignado {
  conceptoId: string;
  valor: string | null;
  formaDeCalculo: string;
  naturaleza: string;
}

export interface CondicionDelReparto {
  localidadId: string;
  grupoDePagoId: string;
  tipoDePago: TipoDePago;
  /** El valor solo se usa para saber si hay tarifa: nunca sale en una respuesta. */
  conceptos: ConceptoAsignado[];
}

export interface RegistradoDeLaPersona {
  /** Días ya ocupados ese día, en centésimas (sin contar esta jornada). */
  dias: number;
  conAusencia: boolean;
  /** Los conceptos con los que ya tiene unidades ese día. */
  conceptosDeUnidades: string[];
}

export interface ConsultasDelReparto {
  condicionesDeLaFecha(trabajadorIds: string[], fecha: string): Promise<Map<string, CondicionDelReparto>>;
  registradoDeVarios(
    trabajadorIds: string[],
    fecha: string,
    jornadaId: string,
  ): Promise<Map<string, RegistradoDeLaPersona>>;
  /** Solo los de las personas que el usuario ve. */
  nombres(trabajadorIds: string[]): Promise<Map<string, string>>;
  /** El valor del concepto, para saber si hay tarifa aunque la condición no la traiga. */
  valorDelConcepto(conceptoId: string): Promise<string | null>;
  conceptoJornal(): Promise<string>;
  sugeridas(consulta: ConsultaDeSugeridas): Promise<PersonaSugeridaDto[]>;
  /** Las propias de la cuadrilla anteriores a la fecha sin repartir, se vean o no. */
  jornadasAnteriores(cuadrillaId: string, antesDe: string): Promise<JornadaAnterior[]>;
  /** Quienes el usuario ve y cuyo nombre o código coincide, pero sin relación vigente ese día. */
  sinRelacionEnLaFecha(buscar: string, fecha: string): Promise<PersonaFueraDeLaFechaDto[]>;
}

export interface JornadaAnterior {
  jornadaId: string;
  fecha: string;
  personas: number;
}

export interface ConsultaDeSugeridas {
  jornadaId: string;
  cuadrillaId: string;
  grupoDePagoId: string;
  fecha: string;
  conceptoDeUnidadesId: string | null;
  buscar: string | null;
}
