import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Cuenta } from '../../dominio/cuenta.js';
import type { Partida, PartidaId } from '../../dominio/partida.js';
import type { Periodo, PropiedadesDePeriodo } from '../../dominio/periodo.js';
import type { FiltroDePartidas, PaginaDePartidasDto, PartidaDto } from '../dto/partida.dto.js';

/** Guarda y recupera las partidas con sus líneas. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioPartidas {
  buscar(id: PartidaId): Promise<Partida | null>;
  /** La busca y la bloquea (`for update`) hasta el fin de la transacción: nadie la cambia a la vez. */
  buscarParaCambiar(id: PartidaId): Promise<Partida | null>;
  /** Guarda la partida nueva con todas sus líneas; nace en borrador. */
  agregar(partida: Partida): Promise<void>;
  /** Lo mismo para muchas, por tandas. */
  agregarVarias(partidas: readonly Partida[]): Promise<void>;
  /**
   * Guarda como contabilizadas las ya agregadas, todas del mismo año y con números seguidos en el orden en que van.
   */
  guardarContabilizadas(partidas: readonly Partida[]): Promise<void>;
  /** Guarda los datos de la partida (no sus líneas). */
  guardar(partida: Partida): Promise<void>;
  /** Cambia las líneas del borrador por las de la partida. */
  reemplazarLineas(partida: Partida): Promise<void>;
  /** Borra un borrador con sus líneas. */
  eliminar(partida: Partida): Promise<void>;
  /** Si otra partida vigente la reversa. */
  tieneReversa(id: PartidaId): Promise<boolean>;
}

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasPartidas {
  listar(filtro: FiltroDePartidas): Promise<PaginaDePartidasDto>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(partidaId: string): Promise<PartidaDto>;
}

/** Los períodos nacen abiertos al necesitarlos. */
export interface RepositorioPeriodos {
  /**
   * Crea el período si no existe y lo devuelve bloqueado contra cierres (`for share`) hasta el fin de la transacción:
   * quien lo cierra espera a quien escribe en él.
   */
  bloquearParaEscribir(periodo: PropiedadesDePeriodo): Promise<Periodo>;
}

/** Las cuentas que usan las líneas, todas de una vez. */
export interface CuentasParaPartidas {
  /** Las que existen en la empresa; las que falten no vienen. */
  buscarVarias(ids: readonly string[]): Promise<Cuenta[]>;
}

/** Los ids de lo que escribe una línea y que vive fuera de Contabilidad. */
export interface AuxiliaresDeLineas {
  terceros: string[];
  localidades: string[];
  departamentos: string[];
}

/** Revisa que los terceros, localidades y departamentos de las líneas existan y los pueda ver quien escribe. */
export interface VerificadorDeAuxiliares {
  /** De los ids pedidos, los que existen. */
  existentes(ids: AuxiliaresDeLineas): Promise<AuxiliaresDeLineas>;
}

/** Cómo trabaja la empresa con las partidas. */
export interface ConfiguracionDePartidas {
  /** `contabilidad.partidas.requieren_aprobacion` de la empresa. */
  requiereAprobacion(operador: Operador): Promise<boolean>;
}
