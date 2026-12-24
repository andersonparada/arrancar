import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { topesDelDeposito } from '../../../dominio/cobros/tope-del-deposito.js';
import { cifrasDelDeposito } from '../../apoyo/depositos-de-efectivo/cifras-del-deposito.js';
import type { DineroGuardado } from '../../puertos/puerto-del-dinero-guardado.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/**
 * El único número que ve quien deposita: hasta cuánto puede llevar de ventas de contado y otros movimientos hoy con esa
 * fecha (o el faltante que arrastra, si el resto es negativo). No da saldos, días ni conceptos.
 */
export class ObtenerTopeDelDeposito extends CasoDeUsoConFuncion<
  { fecha?: string | undefined },
  { montoSinRecibo: string }
> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: { guardia: GuardiaDeFunciones; dinero: DineroGuardado; reloj: Reloj }) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, pedido: { fecha?: string | undefined }) {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = pedido.fecha && pedido.fecha < hoy ? pedido.fecha : hoy;
    const cifras = await cifrasDelDeposito(this.dependencias.dinero, fecha, hoy);
    const { deHoyCentavos, minimoCentavos } = topesDelDeposito(cifras);
    return { montoSinRecibo: deCentavos(minimoCentavos < 0 ? minimoCentavos : deHoyCentavos) };
  }
}
