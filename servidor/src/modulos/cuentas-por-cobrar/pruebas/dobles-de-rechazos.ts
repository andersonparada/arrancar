import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type {
  BancoDelRechazo,
  ConcesionesAnuladas,
  DebitoPorRegistrar,
  RechazoPorGuardar,
  RepositorioDeRechazos,
} from '../aplicacion/puertos/puertos-de-rechazos.js';
import type { Cobro } from '../dominio/cobros/cobro.js';
import type { CobrosEnMemoria } from './dobles-de-cobros.js';

/** El rechazo sobre los mismos cobros en memoria con que se registraron. */
export class RechazosEnMemoria implements RepositorioDeRechazos {
  conDevoluciones = false;
  concesiones: ConcesionesAnuladas = { ajustes: [], cruces: [] };

  constructor(private readonly cobros: CobrosEnMemoria) {}

  async bloquearElPago(cobroId: string): Promise<Cobro[]> {
    const pedido = this.cobros.cobros.find(({ id }) => id === cobroId);
    if (!pedido) return [];
    return this.cobros.cobros.filter(
      (cobro) => cobro.id === cobroId || (pedido.grupoDePagoId && cobro.grupoDePagoId === pedido.grupoDePagoId),
    );
  }

  async tienenDevoluciones(): Promise<boolean> {
    return this.conDevoluciones;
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

  async anularConcesiones(): Promise<ConcesionesAnuladas> {
    return this.concesiones;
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
