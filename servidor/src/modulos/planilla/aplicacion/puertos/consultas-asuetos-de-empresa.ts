import type { AsuetoDeEmpresaDto } from '../dto/asueto-de-empresa.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasAsuetosDeEmpresa {
  /** Ordenadas por localidad y nombre; solo las de las localidades que el operador ve. */
  listar(): Promise<AsuetoDeEmpresaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa o de una localidad que el operador ve. */
  obtener(asuetoDeEmpresaId: string): Promise<AsuetoDeEmpresaDto>;
  /** ¿Se registró hace más de un año? (aproxima «lleva más de un año usándose» mientras el motor no registre su uso.) */
  tieneMasDeUnAnio(asuetoDeEmpresaId: string): Promise<boolean>;
  /**
   * ¿La localidad está activa?
   * @throws RecursoNoEncontrado si no existe o el operador no la ve.
   */
  localidadEstaActiva(localidadId: string): Promise<boolean>;
  /** ¿Una planilla aprobada o pagada ya lo pagó o debió pagarlo? */
  usadoEnPlanilla(asuetoDeEmpresaId: string): Promise<boolean>;
  /** El último día suyo que cae en una planilla aprobada o pagada, haya llegado o no; nulo si ninguno. */
  ultimoDiaPagado(asuetoDeEmpresaId: string): Promise<string | null>;
  /** Las fechas ancla de los grupos con personas que ganan por día en la localidad (o en cualquiera). */
  anclasDeQuienGanaPorDia(localidadId: string | null): Promise<string[]>;
  /** El nombre de la fiesta de la localidad (o de alguna, sin localidad) que cae en la fecha; nulo si ninguna. */
  fiestaLocalEn(localidadId: string | null, fecha: string): Promise<string | null>;
}
