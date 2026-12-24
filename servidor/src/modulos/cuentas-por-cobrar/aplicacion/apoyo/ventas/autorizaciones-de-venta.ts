import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AccionAutorizable } from '../../../dominio/acciones-autorizables.js';
import { ACCION_DEL_COBRO_DIRECTO, huellaDeLaVentaDirecta } from '../../../dominio/cobros/controles-del-directo.js';
import { AutorizacionInvalida, AutorizacionRequerida } from '../../../dominio/errores-de-turnos.js';
import type { AutorizacionConsumida, AutorizacionesDeCaja } from '../../puertos/puertos-de-autorizaciones.js';
import { hashDeAutorizacionDeVenta, type OperacionDeVenta } from './hashes-de-venta.js';

export interface GastoPorHuella {
  autorizacionId: string;
  accion: AccionAutorizable;
  cajaId: string;
  hash: string;
  montoEnCentavos: number | null;
}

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
    const { accion, cajaId, montoEnCentavos } = operacion;
    const calculada = hashDeAutorizacionDeVenta(operacion);
    const hash = accion === ACCION_DEL_COBRO_DIRECTO ? huellaDeLaVentaDirecta(calculada) : calculada;
    return this.gastarPorHuella(operador, { autorizacionId, accion, cajaId, hash, montoEnCentavos });
  }

  /** Para las operaciones cuya huella no sale de la fórmula común. @throws AutorizacionInvalida */
  async gastarPorHuella(
    operador: Pick<Operador, 'usuarioId'>,
    { autorizacionId, accion, cajaId, hash, montoEnCentavos }: GastoPorHuella,
  ): Promise<AutorizacionConsumida> {
    const consumida = await this.autorizaciones.consumir({
      autorizacionId,
      accion,
      cajaId,
      solicitadaPor: operador.usuarioId,
      hashDeOperacion: hash,
      monto: montoEnCentavos === null ? null : deCentavos(montoEnCentavos),
    });
    if (!consumida) throw new AutorizacionInvalida(accion);
    return consumida;
  }
}
