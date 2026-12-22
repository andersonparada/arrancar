import type { ClaseDeDeterioro, EstadoDeDeterioro } from '../../dominio/deterioro.js';
import type { DeterioroDto, FiltrosDeDeterioros } from '../dto/deterioro.dto.js';

/** Un deterioro o reversión tal como se guarda (§5.20): dinero en centavos, cantidad en diezmilésimas, VNR en millonésimas. */
export interface DeterioroGuardado {
  id: string;
  numero: number;
  fecha: string;
  articuloId: string;
  clase: ClaseDeDeterioro;
  montoCentavos: bigint;
  cantidadEvaluada: bigint;
  vnrUnitario: bigint;
  motivo: string;
  estado: EstadoDeDeterioro;
}

/** El saldo del kardex de un artículo en toda la empresa. */
export interface SaldoDelKardex {
  valorCentavos: bigint;
  cantidad: bigint;
}

export interface AnulacionDeDeterioro {
  usuarioId: string;
  ahora: Date;
  motivo: string;
}

/** Guarda los deterioros. La seguridad por empresa (RLS) limita lo que cada usuario encuentra. */
export interface RepositorioDeDeterioros {
  /** Toma el candado del artículo hasta el fin de la transacción: dos deterioros del mismo artículo no se cruzan. */
  bloquearElArticulo(articuloId: string): Promise<void>;
  /** Si el artículo existe en la empresa y está activo; nulo si no existe. */
  articulo(
    articuloId: string,
  ): Promise<{ id: string; nombre: string; activo: boolean; tipoDeInventario: string } | null>;
  /** Lo que dice el kardex del artículo (toda la empresa) al final del día `fecha`: valor en centavos y existencia en diezmilésimas. */
  saldoDelKardexAl(articuloId: string, fecha: string): Promise<SaldoDelKardex>;
  /** Σ deterioros − Σ reversiones vigentes del artículo con fecha hasta `fecha` (inclusive), en centavos. */
  estimacionVigente(articuloId: string, fecha: string): Promise<bigint>;
  /** Si el artículo tiene deterioros o reversiones vigentes con fecha posterior a `fecha`. */
  hayVigentesPosteriores(articuloId: string, fecha: string): Promise<boolean>;
  agregar(deterioro: DeterioroGuardado): Promise<void>;
  /** Con `bloqueo` toma la fila hasta el fin de la transacción. */
  buscar(id: string, bloqueo?: 'exclusivo'): Promise<DeterioroGuardado | null>;
  anular(id: string, anulacion: AnulacionDeDeterioro): Promise<void>;
}

/** Lecturas para pantallas. */
export interface ConsultasDeDeterioros {
  listar(filtros: FiltrosDeDeterioros): Promise<DeterioroDto[]>;
  /** @throws RecursoNoEncontrado si no existe. */
  obtener(id: string): Promise<DeterioroDto>;
}
