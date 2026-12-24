import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { RepositorioDeAnulacionDeCobros } from '../aplicacion/puertos/puertos-de-anulacion.js';
import type {
  BancoDelRechazo,
  DebitoPorRegistrar,
  RechazoPorGuardar,
  RepositorioDeRechazos,
} from '../aplicacion/puertos/puertos-de-rechazos.js';
import type { LineaDevuelta } from '../dominio/cobros/cargo-por-devolucion.js';
import type { Cobro } from '../dominio/cobros/cobro.js';
import type { CobrosEnMemoria } from './dobles-de-cobros.js';

/** El rechazo sobre los mismos cobros en memoria con que se registraron. */
export class RechazosEnMemoria implements RepositorioDeRechazos {
  devueltas: LineaDevuelta[] = [];
  responsableDelTurno: string | null = null;

  constructor(private readonly cobros: CobrosEnMemoria) {}

  async bloquearElPago(cobroId: string): Promise<Cobro[]> {
    const pedido = this.cobros.cobros.find(({ id }) => id === cobroId);
    if (!pedido) return [];
    return this.cobros.cobros.filter(
      (cobro) => cobro.id === cobroId || (pedido.grupoDePagoId && cobro.grupoDePagoId === pedido.grupoDePagoId),
    );
  }

  async lineasDevueltas(cobroIds: readonly string[]): Promise<LineaDevuelta[]> {
    return this.devueltas.filter(({ cobroId }) => cobroIds.includes(cobroId));
  }

  async cargosPagados(cobroIds: readonly string[]): Promise<string[]> {
    const suyas = this.cobros.aplicaciones.filter(({ cobroId }) => cobroIds.includes(cobroId));
    return [...new Set(suyas.map(({ cargoId }) => cargoId))];
  }

  async rechazar(
    _operador: Operador,
    { cobroIds, fecha, motivo, movimientoDeRechazoId }: RechazoPorGuardar,
  ): Promise<void> {
    for (const cobro of this.cobros.cobros.filter(({ id }) => cobroIds.includes(id))) {
      cobro.estado = 'rechazado';
      cobro.rechazo = { fecha, motivo, movimientoId: movimientoDeRechazoId };
    }
    this.cobros.aplicaciones = this.cobros.aplicaciones.filter(({ cobroId }) => !cobroIds.includes(cobroId));
  }

  async responsableDelTurnoConElCheque(): Promise<string | null> {
    return this.responsableDelTurno;
  }
}

/**
 * Las aplicaciones vigentes de los cobros en memoria; `cruces` dice cuál autorizó la de cada cargo y `despues`, qué
 * cargos se pagaron con saldo a favor y desde cuándo.
 */
export class AplicacionesVigentesEnMemoria implements Pick<RepositorioDeAnulacionDeCobros, 'aplicacionesVigentes'> {
  cruces = new Map<string, string>();
  despues = new Map<string, string>();

  constructor(private readonly cobros: CobrosEnMemoria) {}

  async aplicacionesVigentes(cobroId: string) {
    return this.cobros.aplicaciones
      .filter((linea) => linea.cobroId === cobroId)
      .map(({ id, cargoId, montoCentavos, fecha }) => ({
        id,
        cargoId,
        montoCentavos,
        cruceId: this.cruces.get(cargoId) ?? null,
        fecha: this.despues.get(cargoId) ?? fecha,
        delSaldoAFavor: this.cruces.has(cargoId) || this.despues.has(cargoId),
      }));
  }
}

export class BancoDelRechazoEnMemoria implements BancoDelRechazo {
  debitos: DebitoPorRegistrar[] = [];
  cuenta = crypto.randomUUID();

  async cuentaDelMovimiento(): Promise<string | null> {
    return this.cuenta;
  }

  async registrarDebito(_operador: Operador, debito: DebitoPorRegistrar): Promise<{ movimientoId: string }> {
    this.debitos.push(debito);
    return { movimientoId: crypto.randomUUID() };
  }
}
