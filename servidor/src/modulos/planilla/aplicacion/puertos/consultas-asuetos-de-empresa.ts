import type { AsuetoDeEmpresaDto } from '../dto/asueto-de-empresa.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasAsuetosDeEmpresa {
  /** Ordenadas por localidad y nombre; solo las de las localidades que el operador ve. */
  listar(): Promise<AsuetoDeEmpresaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa o de una localidad que el operador ve. */
  obtener(asuetoDeEmpresaId: string): Promise<AsuetoDeEmpresaDto>;
  /**
   * ¿La localidad está activa?
   * @throws RecursoNoEncontrado si no existe o el operador no la ve.
   */
  /** ¿Se registró hace más de un año? (aproxima «lleva más de un año usándose» mientras el motor no registre su uso.) */
  tieneMasDeUnAnio(asuetoDeEmpresaId: string): Promise<boolean>;
  localidadEstaActiva(localidadId: string): Promise<boolean>;
}
