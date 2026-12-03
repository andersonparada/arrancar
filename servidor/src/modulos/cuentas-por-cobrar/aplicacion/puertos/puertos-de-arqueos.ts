import type { Arqueo } from '../../dominio/arqueo.js';
import type { ArqueoDto, FiltroDeArqueos } from '../dto/arqueo.dto.js';

/** Guarda y recupera los arqueos. La seguridad por empresa y por alcance (RLS) limita lo que se ve. */
export interface RepositorioDeArqueos {
  /** @throws ValorUnicoRepetido si otra persona registró el arqueo de cierre al mismo tiempo. */
  agregar(arqueo: Arqueo): Promise<void>;
  /** Busca el arqueo y toma su bloqueo hasta el fin de la transacción. */
  bloquear(id: string): Promise<Arqueo | null>;
  /** El arqueo de cierre vigente del turno, si lo hay. */
  deCierreVigente(turnoId: string): Promise<Arqueo | null>;
  guardarAnulacion(arqueo: Arqueo, anulacion: { anuladoPor: string; motivo: string }): Promise<void>;
}

/** Quién ve lo esperado cuando el arqueo fue ciego (§5.3, S-18): lo decide la API, no la pantalla. */
export interface OpcionesDeLecturaDeArqueos {
  verEsperado: boolean;
}

/** Lecturas de arqueos: lo esperado y las diferencias de un arqueo ciego salen nulos si no se puede verlos. */
export interface ConsultasDeArqueos {
  listar(filtro: FiltroDeArqueos, opciones: OpcionesDeLecturaDeArqueos): Promise<ArqueoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no ve su caja. */
  obtener(arqueoId: string, opciones: OpcionesDeLecturaDeArqueos): Promise<ArqueoDto>;
}

/** Los controles de la empresa que usa la caja (`ventas y cobros` §14.4). */
export interface ControlesDeCaja {
  /** Diferencia de efectivo que se acepta sin motivo, en centavos. */
  toleranciaEnCentavos(cuentaId: string, empresaId: string): Promise<number>;
  /** Desde este monto (exclusive) el gasto lleva comprobante y segunda persona. */
  topeDeGastoEnCentavos(cuentaId: string, empresaId: string): Promise<number>;
  arqueoCiego(cuentaId: string, empresaId: string): Promise<'segun_usuarios' | 'siempre' | 'nunca'>;
}
