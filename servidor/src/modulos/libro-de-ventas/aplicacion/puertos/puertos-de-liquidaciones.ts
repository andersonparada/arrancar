import type { ClaseSinCartera } from '../../../core/contratos/libro-de-ventas.contratos.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ComponentesDelSaldoSinCartera } from '../../dominio/liquidacion/liquidacion-de-anulacion.js';
import type { LiquidacionDeDocumento } from '../../dominio/liquidacion/liquidacion-de-documento.js';

/** Guarda y lee cómo se liquidó cada documento sin destino; RLS limita todo a la empresa de la transacción. */
export interface RepositorioDeLiquidaciones {
  agregar(liquidaciones: readonly LiquidacionDeDocumento[]): Promise<void>;
  /** Todas las filas del documento (de registro y de anulación), en el orden en que nacieron. */
  delDocumento(documentoId: string): Promise<LiquidacionDeDocumento[]>;
  /** Con qué se calcula lo que aún se debe de «Clientes sin auxiliar» en ese documento (§24.10-L1). */
  componentesDelSaldo(documentoId: string): Promise<ComponentesDelSaldoSinCartera>;
  /** Lo que ya pasó a la cartera y sigue allá, por clase, en centavos. */
  bajasVigentes(documentoId: string): Promise<BajaVigente[]>;
}

export interface BajaVigente {
  clase: ClaseSinCartera;
  montoCentavos: number;
}

/** Lo que las liquidaciones saben de Bancos: si está activo y si una cuenta es de la empresa. */
export interface BancosParaLiquidar {
  estaActivo(operador: Operador): Promise<boolean>;
  /** La cuenta existe en la empresa de la transacción (RLS oculta las de otras). */
  cuentaExiste(cuentaBancariaId: string): Promise<boolean>;
}
