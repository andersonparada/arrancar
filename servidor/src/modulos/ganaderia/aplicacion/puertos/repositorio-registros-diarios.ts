import type { RegistroDiario } from '../../dominio/registro-diario.js';
import type { ResumenDelDiaDto } from '../dto/registro-diario.dto.js';

/** Los registros diarios de los lotes. La seguridad por empresa y por la finca del lote (RLS) limita lo que se ve. */
export interface RepositorioRegistrosDiarios {
  /** Falso si la clave de captura ya estaba usada. */
  agregar(registro: RegistroDiario): Promise<boolean>;
  buscar(registroId: string): Promise<RegistroDiario | null>;
  porClave(claveDeCaptura: string): Promise<{ registro: RegistroDiario; registradoPor: string | null } | null>;
  /** Todos los del lote, vigentes y anulados, del más reciente al más antiguo. */
  delLote(loteId: string): Promise<RegistroDiario[]>;
  guardarAnulacion(registro: RegistroDiario): Promise<void>;
  /** Lo anotado ese día, por lote: huevos y alimento de los registros, y muertes y descartes del libro. */
  resumenDelDia(fecha: string): Promise<ResumenDelDiaDto[]>;
}
