import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { AutorizacionInvalida, AutorizacionRequerida } from '../../../dominio/errores-de-turnos.js';
import type { AutorizacionConsumida, AutorizacionesDeCaja } from '../../puertos/puertos-de-autorizaciones.js';
import { hashDeAutorizacionDeVenta, type OperacionDeVenta } from './hashes-de-venta.js';

/** Gasta las autorizaciones de una segunda persona que piden las ventas (§4.8): un solo uso, ligadas a la venta. */
export class AutorizacionesDeVenta {
  constructor(private readonly autorizaciones: AutorizacionesDeCaja) {}

  /**
   * @returns quién autorizó y si fue una autoaprobación.
   * @throws AutorizacionRequerida si no se trajo la autorización.
   * @throws AutorizacionInvalida si no existe, no es de esta venta, ya se usó o venció.
   */
  async gastar(
    operador: Pick<Operador, 'usuarioId'>,
    { autorizacionId, operacion }: { autorizacionId: string | null; operacion: OperacionDeVenta },
  ): Promise<AutorizacionConsumida> {
    if (!autorizacionId) throw new AutorizacionRequerida();
    const consumida = await this.autorizaciones.consumir({
      autorizacionId,
      accion: operacion.accion,
      cajaId: operacion.cajaId,
      solicitadaPor: operador.usuarioId,
      hashDeOperacion: hashDeAutorizacionDeVenta(operacion),
      monto: operacion.montoEnCentavos === null ? null : deCentavos(operacion.montoEnCentavos),
    });
    if (!consumida) throw new AutorizacionInvalida(operacion.accion);
    return consumida;
  }
}
