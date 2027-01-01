import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  DineroMovidoPorCompra,
  SalidaParaCompra,
} from '../../../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import { contenidoDeLaSalida } from '../../../dominio/salidas/salida-de-valores.js';
import type { DependenciasDeCompras } from '../../apoyo/compras/dependencias-de-entradas.js';
import { prepararSalidaDeCompra } from '../../apoyo/compras/preparar-salida-de-compra.js';
import { registrarLaSalida } from '../../apoyo/salidas-de-valores/registrar-la-salida.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

/**
 * Atiende la orden del Libro de compras de pagar una factura con el dinero guardado (LC-DP-9): corre dentro de la
 * transacción del pago, así que si no se puede sacar, tampoco queda la factura ni el pago.
 */
export class SacarParaCompra extends CasoDeUsoConFuncion<SalidaParaCompra, DineroMovidoPorCompra> {
  readonly requisito = bajandoElDinero(segunLaOperacion('El dinero sin caja existe sin ninguna función'));

  constructor(private readonly dependencias: DependenciasDeCompras) {
    super(dependencias.guardia);
  }

  /** @throws AccesoDenegado, MesDeSalidaCerrado, EfectivoGuardadoInsuficiente */
  protected async correr(operador: Operador, pedido: SalidaParaCompra): Promise<DineroMovidoPorCompra> {
    const revision = { ...pedido, apartadoCentavos: 0 };
    const { fecha, ...movido } = await prepararSalidaDeCompra(this.dependencias, operador, revision);
    const { pagoDeCompraId, montoCentavos, entregadoA, motivo } = pedido;
    const contenido = contenidoDeLaSalida({
      ...{ destino: 'compra', efectivoCentavos: montoCentavos, entregadoA, motivo, pagoDeCompraId },
    });
    await registrarLaSalida(this.dependencias, {
      ...{ empresaId: operador.empresaId, contenido, fecha, conceptoNombre: null },
      huella: { claveDeIdempotencia: null, hashDelContenido: null },
    });
    return movido;
  }
}
