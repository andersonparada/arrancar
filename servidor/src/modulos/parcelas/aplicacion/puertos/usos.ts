import type { Uso, UsoId } from '../../dominio/uso.js';
import type { UsoDto } from '../dto/uso.dto.js';

/** Guarda y recupera los períodos de uso. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioUsos {
  buscar(id: UsoId): Promise<Uso | null>;
  agregar(uso: Uso): Promise<void>;
  guardar(uso: Uso): Promise<void>;
  eliminar(uso: Uso): Promise<void>;
}

export interface ConsultasUsos {
  /** Todos los de la parcela, el más reciente primero, con los avisos de cada cambio. */
  listar(parcelaId: string): Promise<UsoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de una parcela que el operador ve. */
  obtener(usoId: string): Promise<UsoDto>;
  /** El uso que regía en la fecha, o `null` si no había ninguno. */
  enFecha(parcelaId: string, fecha: string): Promise<UsoDto | null>;
  /** Los períodos que abrió un contrato otorgado (uso `cedida_a_terceros`), en cualquier parcela. */
  delContrato(contratoId: string): Promise<UsoDto[]>;
  /** Si la parcela tiene algún período de uso (con uno, no se elimina). */
  hay(parcelaId: string): Promise<boolean>;
}
