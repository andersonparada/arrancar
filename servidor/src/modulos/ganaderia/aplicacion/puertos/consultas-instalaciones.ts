import type { UsoDeInstalacion } from '../../dominio/instalacion.js';
import type { InstalacionDto } from '../dto/instalacion.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasInstalaciones {
  listar(): Promise<InstalacionDto[]>;
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtener(instalacionId: string): Promise<InstalacionDto>;
  /** Los lotes que están en la instalación, abiertos o cerrados. */
  uso(instalacionId: string): Promise<UsoDeInstalacion>;
}
