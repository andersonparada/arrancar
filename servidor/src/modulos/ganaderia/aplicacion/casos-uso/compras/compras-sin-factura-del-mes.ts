import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AvisoDeCierreDeModulo } from '../../../../core/contratos/contabilidad.contratos.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { ListarCompras } from './consultar-compras.js';

const ETIQUETA = 'Compras de ganado del mes sin factura ligada (compruebe que estén en la contabilidad)';

/**
 * Lo que Ganadería avisa a quien revisa un mes: solo la cantidad. Sin Libro de compras no hay nada que ligar y no
 * responde. Cuenta las de las fincas que ve quien revisa.
 */
export class ComprasSinFacturaDelMes {
  constructor(
    private readonly compras: Pick<ListarCompras, 'ejecutar'>,
    private readonly modulos: ModulosActivosDeLaCuenta,
  ) {}

  async ejecutar(
    operador: Operador,
    { desde, hasta }: { desde: string; hasta: string },
  ): Promise<AvisoDeCierreDeModulo[] | null> {
    if (!(await this.modulos.activosPara(operador.cuentaId)).has('libro-de-compras')) return null;
    const pendientes = await this.compras.ejecutar(operador, { sinFactura: true, limite: 5000 });
    const cantidad = pendientes.filter(({ fecha }) => fecha >= desde && fecha <= hasta).length;
    return [{ codigo: 'compras_de_ganado_sin_factura', etiqueta: ETIQUETA, cantidad, montoCentavos: null }];
  }
}
