import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MONEDA_DE_LIBROS } from '../../../dominio/conversion-de-moneda.js';
import type { SaldoDelProveedorDto, SaldoDelProveedorEnMonedaDto } from '../../dto/documento-por-pagar.dto.js';
import type { ConsultasDeSaldos, NotaConSaldoLibre, TotalesDelProveedor } from '../../puertos/puertos-de-consultas.js';
import type { DependenciasDeConsultas } from './dependencias-de-consultas.js';

type Dependencias = Omit<DependenciasDeConsultas, 'consultas'> & { saldos: ConsultasDeSaldos };

/** La deuda del proveedor con lo vencido, lo comprometido con posfechados y lo disponible. */
function cifrasDeLaDeuda(totales: TotalesDelProveedor) {
  return {
    porPagar: deCentavos(totales.porPagarCentavos),
    vencido: deCentavos(totales.vencidoCentavos),
    comprometido: deCentavos(totales.comprometidoCentavos),
    disponible: deCentavos(totales.porPagarCentavos - totales.comprometidoCentavos),
    vencidoComprometido: deCentavos(totales.vencidoComprometidoCentavos),
    posfechados: totales.posfechados.map(({ montoCentavos, ...cheque }) => ({
      ...cheque,
      monto: deCentavos(montoCentavos),
    })),
    cargosConSaldo: totales.cargosConSaldo,
    chequesDeAperturaSinLigar: {
      cantidad: totales.chequesDeAperturaSinLigar.cantidad,
      total: deCentavos(totales.chequesDeAperturaSinLigar.totalCentavos),
    },
  };
}

const sumaDeLasNotas = (notas: readonly NotaConSaldoLibre[], moneda: string): number =>
  notas.filter((nota) => nota.moneda === moneda).reduce((suma, { saldoLibreCentavos }) => suma + saldoLibreCentavos, 0);

/** La deuda de una moneda extranjera: sin posfechados ni cheques de apertura, que Bancos solo admite en quetzales. */
function deudaEnMoneda(moneda: string, totales: TotalesDelProveedor, aFavor: number): SaldoDelProveedorEnMonedaDto {
  const { porPagar, vencido, comprometido, disponible, vencidoComprometido, cargosConSaldo } = cifrasDeLaDeuda(totales);
  return {
    moneda,
    porPagar,
    vencido,
    comprometido,
    disponible,
    vencidoComprometido,
    cargosConSaldo,
    saldosDeudores: deCentavos(aFavor),
  };
}

/**
 * Lo que la empresa activa le debe a un proveedor. Los saldos deudores (el saldo libre de las notas de crédito, que el
 * proveedor le debe a la empresa porque la retención ya se practicó) se muestran aparte y no se restan de la deuda: se
 * compensan en una factura futura o con un reintegro del proveedor (U13). Las cifras de siempre son las de los documentos en
 * quetzales; cada moneda extranjera va aparte en `porMoneda`, nunca sumada con otra.
 */
export class ObtenerSaldoDelProveedor {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado si el proveedor no existe en la cuenta. */
  ejecutar(operador: Operador, proveedorId: string): Promise<SaldoDelProveedorDto> {
    const { unidadDeTrabajo, saldos, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      const totales = await saldos.totalesDelProveedor(proveedorId, hoy, MONEDA_DE_LIBROS);
      if (!totales) throw new RecursoNoEncontrado('El proveedor');
      const notas = await saldos.notasConSaldoLibre(proveedorId);
      return {
        proveedorId,
        proveedorNombre: totales.proveedorNombre,
        ...cifrasDeLaDeuda(totales),
        saldosDeudores: deCentavos(sumaDeLasNotas(notas, MONEDA_DE_LIBROS)),
        notasConSaldoLibre: notas.map(({ saldoLibreCentavos, ...nota }) => ({
          ...nota,
          saldoLibre: deCentavos(saldoLibreCentavos),
        })),
        porMoneda: await this.enMonedasExtranjeras(proveedorId, hoy, notas),
      };
    });
  }

  private async enMonedasExtranjeras(
    proveedorId: string,
    hoy: string,
    notas: readonly NotaConSaldoLibre[],
  ): Promise<SaldoDelProveedorEnMonedaDto[]> {
    const { saldos } = this.dependencias;
    const resultado: SaldoDelProveedorEnMonedaDto[] = [];
    for (const moneda of await saldos.monedasExtranjerasDelProveedor(proveedorId)) {
      const totales = await saldos.totalesDelProveedor(proveedorId, hoy, moneda);
      if (totales) resultado.push(deudaEnMoneda(moneda, totales, sumaDeLasNotas(notas, moneda)));
    }
    return resultado;
  }
}
