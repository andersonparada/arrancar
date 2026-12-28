import type { CondicionDto, RelacionDto, TrabajadorDto } from '../dto/trabajador.dto.js';

/** Filtros de la lista de trabajadores. */
export interface FiltroDeTrabajadores {
  activo?: boolean;
  soloConDatosIncompletos?: boolean;
  /** Solo quienes tenían una relación laboral ese día (ya habían entrado y no se habían ido). */
  enFecha?: string;
}

/**
 * Lecturas para pantallas: datos planos, sin reconstruir entidades. Traen **todos** los montos y la cuenta completa:
 * quien entrega el resultado al usuario los pasa por el proyector.
 */
export interface ConsultasDeTrabajadores {
  /** Ordenados por nombre. */
  listar(filtro: FiltroDeTrabajadores): Promise<TrabajadorDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el usuario no lo ve. */
  obtener(trabajadorId: string): Promise<TrabajadorDto>;
  relacionesDe(trabajadorId: string): Promise<RelacionDto[]>;
  /** Todas las condiciones de la persona, la más reciente primero. */
  condicionesDe(trabajadorId: string): Promise<CondicionDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el usuario no la ve. */
  condicion(condicionId: string): Promise<CondicionDto>;
  /** Las condiciones vigentes en la fecha que usan el puesto y que el usuario ve. */
  condicionesVigentesDelPuesto(puestoId: string, fecha: string): Promise<CondicionDelPuesto[]>;
  /** ¿Existe el municipio de Guatemala? */
  existeMunicipio(departamentoCodigo: string, municipioCodigo: string): Promise<boolean>;
  /** Por cada persona (en el mismo orden), si ya hay un trabajador con su nombre, sexo y municipio (`posibles_duplicados`). */
  posiblesDuplicados(personas: PersonaParaDuplicados[]): Promise<boolean[]>;
}

/** Una condición vigente con el nombre de su titular, para «Aplicar a condiciones vigentes». */
export interface CondicionDelPuesto {
  condicion: CondicionDto;
  trabajadorId: string;
  trabajadorNombre: string;
  trabajadorCodigo: string;
}

export interface PersonaParaDuplicados {
  nombres: string;
  apellidos: string;
  sexo: string;
  departamento: string;
  municipio: string;
}
