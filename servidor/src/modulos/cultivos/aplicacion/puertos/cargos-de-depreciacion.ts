import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { CargoDeDepreciacion, CargoId } from '../../dominio/cargo-de-depreciacion.js';
import type { CargoDto, FiltrosDeCargos } from '../dto/cargo-de-depreciacion.dto.js';
import type { ReferenciasDeAsignaciones } from './asignaciones.js';

/** Cómo se toma el candado de los cargos de un mes: la carga lo comparte; quien reabre lo toma solo. */
export type ModoDeCandadoDelMes = 'compartido' | 'exclusivo';

/** Guarda y recupera los cargos por depreciación. La seguridad por empresa y localidad (RLS) limita lo que se ve. */
export interface RepositorioDeCargos {
  /** El cargo con su fila bloqueada hasta el fin de la transacción. */
  buscarBloqueando(id: CargoId): Promise<CargoDeDepreciacion | null>;
  agregar(cargo: CargoDeDepreciacion): Promise<void>;
  /** Guarda la anulación (lo único que cambia de un cargo registrado). */
  guardarAnulacion(cargo: CargoDeDepreciacion): Promise<void>;
  /** Toma el candado de los cargos del mes de la empresa hasta el fin de la transacción (ver `CargosVigentesDelMes`). */
  bloquearMes(mes: string, modo: ModoDeCandadoDelMes): Promise<void>;
  /** Toma el candado del activo hasta el fin de la transacción: dos cargos a la vez no pasan de su depreciación. */
  bloquearActivo(activoFijoId: string): Promise<void>;
  /** Lo cargado en vigente del activo en el mes, a cualquier destino, en centavos. */
  cargadoVigente(entrada: { activoFijoId: string; mes: string }): Promise<number>;
  /** Si el activo ya tiene un cargo vigente de ese mes a ese destino (`cicloId` nulo = la bolsa). */
  existeVigente(entrada: { activoFijoId: string; mes: string; cicloId: string | null }): Promise<boolean>;
}

/** Lecturas para pantallas, con el dinero completo (todas exigen `costos.ver`). */
export interface ConsultasDeCargos {
  listar(filtros: FiltrosDeCargos): Promise<CargoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no lo ve. */
  obtener(cargoId: string): Promise<CargoDto>;
}

/** La depreciación contable de un activo en un mes, como la da Activos fijos. */
export interface DepreciacionDelActivo {
  activoId: string;
  localidadId: string | null;
  montoCentavos: number;
  /** El mes ya está cerrado en Activos fijos; si no, el monto es cero y no se carga. */
  cerrada: boolean;
}

/** Activos fijos calcula la depreciación; Cultivos solo la pide (orden `activos-fijos.depreciacion_del_mes`). */
export interface DepreciacionDeActivos {
  delMes(
    operador: Operador,
    entrada: { activoIds?: string[]; localidadId?: string; mes: string },
  ): Promise<DepreciacionDelActivo[]>;
}

/** Lo que Cultivos sabe de un activo para cargarlo: cómo se llama y si es la plantación de alguna de sus plantaciones. */
export interface DatosDelActivo {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseId: string;
  /** La plantación a la que pertenece el activo; nulo si es maquinaria o un activo dedicado. */
  plantacionId: string | null;
}

export interface CampanaAbierta {
  cicloId: string;
  codigo: string;
}

export interface ActivosDeCultivos {
  /** Los activos que existen y el operador ve, por id. */
  datosDe(activoIds: string[]): Promise<Map<string, DatosDelActivo>>;
  /** La campaña de la plantación abierta en el mes (la que empezó a más tardar el último día del mes); `null` si no hay. */
  campanaAbierta(entrada: { plantacionId: string; mes: string }): Promise<CampanaAbierta | null>;
}

export interface RubroPorOmision {
  id: string;
  nombre: string;
}

/** Lo que un cargo comprueba de otros registros de la empresa. */
export interface ReferenciasDeCargos extends ReferenciasDeAsignaciones {
  /** El rubro activo con ese nombre; `null` si la empresa no lo tiene. */
  rubroPorNombre(nombre: string): Promise<RubroPorOmision | null>;
}
