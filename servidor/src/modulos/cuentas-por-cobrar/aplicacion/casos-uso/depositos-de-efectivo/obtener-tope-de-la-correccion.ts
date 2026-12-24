import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { topesDeLaCorreccion } from '../../../dominio/cobros/tope-de-la-correccion.js';
import { cifrasDeLaCorreccion } from '../../apoyo/depositos-de-efectivo/dinero-sin-el-anterior.js';
import { anteriorPorCorregir, type PiezasDeCorreccion } from '../../apoyo/depositos-de-efectivo/preparar-correccion.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

export interface PedidoDeTopeDeCorreccion {
  id: string;
  fecha?: string | undefined;
}

/** El tope de lo sin recibo al corregir, como si el depósito anterior ya estuviera revertido. Un solo número. */
export class ObtenerTopeDeLaCorreccion extends CasoDeUsoConFuncion<
  PedidoDeTopeDeCorreccion,
  { montoSinRecibo: string }
> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: PiezasDeCorreccion & { guardia: GuardiaDeFunciones }) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, DepositoYaAnulado */
  protected async correr(operador: Operador, pedido: PedidoDeTopeDeCorreccion) {
    const anterior = await anteriorPorCorregir(this.dependencias, pedido.id);
    const hoy = await this.dependencias.reloj.hoy(operador);
    const pedida = pedido.fecha && pedido.fecha < hoy ? pedido.fecha : (pedido.fecha && hoy) || anterior.fecha;
    const cerrado =
      (await this.dependencias.cierres.estaCerrada(operador, anterior.cuentaBancariaId, anterior.fecha)) ||
      (await this.dependencias.cierres.estaCerrada(operador, anterior.cuentaBancariaId, pedida));
    const fecha = cerrado ? hoy : pedida;
    const del = { ...anterior, totalCentavos: anterior.totalDeRecibosCentavos };
    const cifras = await cifrasDeLaCorreccion(
      this.dependencias.dinero,
      { fecha, fechaDelAnterior: anterior.fecha, hoy },
      { ...del, fechaDeReversa: cerrado ? hoy : anterior.fecha },
    );
    return { montoSinRecibo: deCentavos(topesDeLaCorreccion(cifras, del).topeCentavos) };
  }
}
