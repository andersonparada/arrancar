import type { Ciclo, CicloId } from '../../dominio/ciclo.js';
import type { CicloDto, FiltrosDeCiclos, FilaDeCicloDto } from '../dto/ciclo.dto.js';

/** Lo que responde la función de la base que borra un ciclo o una plantación sin historia. */
export type ResultadoDeEliminarSinHistoria =
  | 'ok'
  | 'no_encontrado'
  | 'no_planificado'
  | 'formacion_vigente'
  | 'no_en_formacion'
  | 'con_movimientos'
  | 'con_ciclos_ligados';

/** Guarda y recupera los ciclos con sus parcelas. La seguridad por empresa y localidad (RLS) limita lo que se ve. */
export interface RepositorioCiclos {
  /** El ciclo con su fila bloqueada hasta el fin de la transacción (todo cambio lo pide así). */
  buscarBloqueando(id: CicloId): Promise<Ciclo | null>;
  /** El ciclo sin bloquearlo: para lo que solo lee, como proponer un cierre. */
  buscar(id: CicloId): Promise<Ciclo | null>;
  buscarPorCodigo(codigo: string): Promise<Ciclo | null>;
  agregar(ciclo: Ciclo): Promise<void>;
  /** Guarda sus datos y deja sus parcelas como están en la entidad. */
  guardar(ciclo: Ciclo): Promise<void>;
  /**
   * Borra el ciclo planificado y sin historia con `cultivos.eliminar_ciclo`: la aplicación no tiene `delete` sobre los
   * ciclos. La función revisa de nuevo que el operador vea la localidad y que no haya nada registrado.
   */
  eliminarSinHistoria(id: CicloId): Promise<ResultadoDeEliminarSinHistoria>;
}

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasCiclos {
  listar(filtros: FiltrosDeCiclos): Promise<CicloDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  obtener(cicloId: string): Promise<CicloDto>;
  /** Una fila por parcela de cada ciclo, para el Excel. */
  filasParaExcel(): Promise<FilaDeCicloDto[]>;
}
