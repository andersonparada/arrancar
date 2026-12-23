import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type {
  BajaVigente,
  BancosParaLiquidar,
  RepositorioDeLiquidaciones,
} from '../aplicacion/puertos/puertos-de-liquidaciones.js';
import type { ComponentesDelSaldoSinCartera } from '../dominio/liquidacion/liquidacion-de-anulacion.js';
import type { LiquidacionDeDocumento } from '../dominio/liquidacion/liquidacion-de-documento.js';

const SIN_COMPONENTES: ComponentesDelSaldoSinCartera = {
  porCobrar: 0,
  bajasVigentes: 0,
  rebajasDeNotas: 0,
  retencionesVigentes: 0,
  retencionesAlRegistrar: 0,
};

/** Liquidaciones en memoria; los componentes del saldo se fijan a mano por documento en `componentes`. */
export class RepositorioDeLiquidacionesEnMemoria implements RepositorioDeLiquidaciones {
  readonly filas: LiquidacionDeDocumento[] = [];
  readonly componentes = new Map<string, ComponentesDelSaldoSinCartera>();

  async agregar(liquidaciones: readonly LiquidacionDeDocumento[]): Promise<void> {
    this.filas.push(...liquidaciones);
  }

  async delDocumento(documentoId: string): Promise<LiquidacionDeDocumento[]> {
    return this.filas.filter((fila) => fila.documentoId === documentoId);
  }

  readonly bajas = new Map<string, BajaVigente[]>();

  async bajasVigentes(documentoId: string): Promise<BajaVigente[]> {
    return this.bajas.get(documentoId) ?? [];
  }

  /** Sin componentes fijados a mano, lo que el propio registro dejó por cobrar sin cartera. */
  async componentesDelSaldo(documentoId: string): Promise<ComponentesDelSaldoSinCartera> {
    const fijados = this.componentes.get(documentoId);
    if (fijados) return fijados;
    const porCobrar = this.filas
      .filter((f) => f.documentoId === documentoId && f.momento === 'registro' && f.clase === 'por_cobrar_sin_cartera')
      .reduce((suma, f) => suma + f.monto, 0);
    return { ...SIN_COMPONENTES, porCobrar };
  }
}

/** Bancos en memoria: apagado por omisión, con las cuentas que se le den de alta. */
export class BancosEnMemoria implements BancosParaLiquidar {
  activo = false;
  readonly cuentas = new Set<string>();

  async estaActivo(_operador: Operador): Promise<boolean> {
    return this.activo;
  }

  async cuentaExiste(cuentaBancariaId: string): Promise<boolean> {
    return this.cuentas.has(cuentaBancariaId);
  }
}
