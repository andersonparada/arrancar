import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type {
  LineaDeSaldoDeAuxiliar,
  PropositoDeSaldos,
  SaldosDeAuxiliares,
} from '../../../../core/contratos/contabilidad.contratos.js';
import type { DatosDeLaEmpresaParaDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { SaldosDeComprasPagadas } from '../../puertos/puertos-de-pagos.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  consulta: SaldosDeComprasPagadas;
  empresa: Pick<DatosDeLaEmpresaParaDocumentos, 'fechaDeInicio'>;
}

/**
 * Responde `contabilidad.saldos_de_auxiliares` con lo que el libro sabe que se debe a cada proveedor por compras del
 * destino propio (acreedor = negativo). Sin compras de esas no informa nada: Proveedores lo lleva Cuentas por pagar.
 */
export class ResponderSaldosDeComprasPagadas {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(
    operador: Operador,
    { fecha, proposito }: { fecha: string; proposito: PropositoDeSaldos },
  ): Promise<SaldosDeAuxiliares> {
    const { unidadDeTrabajo, consulta, empresa } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fechaDeInicio = await empresa.fechaDeInicio(operador);
      const { hayCompras, saldos } = await consulta.alCorte({ fecha, fechaDeInicio });
      const conSaldo = saldos.map(({ netoCentavos, categoriaId, terceroId, nombre }): LineaDeSaldoDeAuxiliar => {
        const montoCentavos = -netoCentavos;
        return { rol: 'proveedores', llave: categoriaId, terceroId, montoCentavos, etiqueta: nombre };
      });
      const enCero = hayCompras && conSaldo.length === 0 && proposito === 'cuadratura';
      return { nombreDelModulo: 'Libro de compras', lineas: enCero ? [EN_CERO] : conSaldo, pendientes: [] };
    });
  }
}

/** En la cuadratura sin saldos se informa cero, para que lo que quede en Proveedores también se vea. */
const EN_CERO: LineaDeSaldoDeAuxiliar = {
  rol: 'proveedores',
  llave: null,
  terceroId: null,
  montoCentavos: 0,
  etiqueta: 'Proveedores',
};
