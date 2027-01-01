import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  ReversaDePagoDeCompra,
  ReversaDeMovimientoDeCompra,
} from '../../../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import { SalidaDelPagoNoCoincide } from '../../../dominio/salidas/errores-de-salidas.js';
import type { DependenciasDeCompras } from '../../apoyo/compras/dependencias-de-entradas.js';
import { fechaParaRevertir } from '../../apoyo/compras/fecha-del-dinero.js';
import { anularLaSalida } from '../../apoyo/salidas-de-valores/anular-la-salida.js';
import { motivoRotulado } from '../../apoyo/salidas-de-valores/motivo-rotulado.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

/**
 * El Libro de compras quitó o corrigió un pago: su salida se anula y el dinero vuelve a estar guardado, con la fecha
 * original si nadie ha contado desde ese día. No pide permiso propio: basta el de quitar el pago.
 */
export class DevolverDeCompra extends CasoDeUsoConFuncion<ReversaDePagoDeCompra, ReversaDeMovimientoDeCompra> {
  readonly requisito = bajandoElDinero(segunLaOperacion('Anular una salida no pide ninguna función'));

  constructor(private readonly dependencias: DependenciasDeCompras) {
    super(dependencias.guardia);
  }

  /** @throws SalidaDelPagoNoCoincide, MesDeSalidaCerrado */
  protected async correr(operador: Operador, pedido: ReversaDePagoDeCompra): Promise<ReversaDeMovimientoDeCompra> {
    const salida = await this.dependencias.salidas.bloquearVigenteDeCompra(pedido.pagoDeCompraId);
    if (!salida) throw new SalidaDelPagoNoCoincide();
    const dias = { original: salida.fecha, reemplazo: pedido.fechaDelReemplazo };
    const { fecha, causaDeHoy } = await fechaParaRevertir(this.dependencias, operador, dias);
    const motivo = motivoRotulado('Anulado desde el Libro de compras', pedido.motivo);
    await anularLaSalida(this.dependencias, operador, { salida, motivo, fecha });
    const ajustes = await this.dependencias.ajustesDeConteo.desde(salida.fecha);
    return { causaDeHoy, sobranteAjustado: ajustes.some(({ tipo }) => tipo === 'sobrante') };
  }
}
