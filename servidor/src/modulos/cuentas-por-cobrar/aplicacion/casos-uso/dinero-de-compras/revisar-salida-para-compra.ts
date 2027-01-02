import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  DineroMovidoPorCompra,
  RevisionDeSalidaParaCompra,
} from '../../../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import type { DependenciasDeCompras } from '../../apoyo/compras/dependencias-de-entradas.js';
import { prepararSalidaDeCompra } from '../../apoyo/compras/preparar-salida-de-compra.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

/** La vista previa de la bandeja: lo que diría la salida, sin escribir nada. */
export class RevisarSalidaParaCompra extends CasoDeUsoConFuncion<RevisionDeSalidaParaCompra, DineroMovidoPorCompra> {
  readonly requisito = bajandoElDinero(segunLaOperacion('El dinero sin caja existe sin ninguna función'));

  constructor(private readonly dependencias: DependenciasDeCompras) {
    super(dependencias.guardia);
  }

  /** @throws AccesoDenegado, MesDeSalidaCerrado, EfectivoGuardadoInsuficiente */
  protected async correr(operador: Operador, pedido: RevisionDeSalidaParaCompra): Promise<DineroMovidoPorCompra> {
    const { fecha: _fecha, ...movido } = await prepararSalidaDeCompra(this.dependencias, operador, pedido);
    return movido;
  }
}
