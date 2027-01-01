import { RecursoDuplicado } from '../../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../../core/compartido/dominio/centavos.js';
import type { FacturaDeUnaVenta } from '../../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { VentaLigada } from '../../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import { VentaNoSePuedeLigar } from '../../../../dominio/liga-de-factura.js';
import type { BuscarVentasPorLigar } from '../../../casos-uso/ligas/buscar-ventas-por-ligar.js';
import type { PrepararLiga } from '../../../casos-uso/ligas/preparar-liga.js';
import type { SolicitudDeVentaConFactura, VentaLigadaSinAcceso } from '../../../dto/venta-con-factura.dto.js';
import { ligaYaGuardada } from './liga-ya-guardada.js';
import type { OrdenesDeFactura } from '../../../puertos/puertos-de-facturas.js';
import type { RepositorioDeLigas } from '../../../puertos/puertos-de-ligas.js';

const MAXIMO_EN_LA_PREGUNTA = 10;
const YA_ANOTADA = 'La mercadería y el pago ya se anotaron; no se vuelven a registrar.';

/** El mismo código y la misma forma que la pregunta del Libro de ventas. */
export class FacturaDeVentaAnotadaAlVender extends RecursoDuplicado {
  override readonly codigo = 'factura_de_venta_anotada';
}

export interface DependenciasDeLaLigaDesdeLaVenta {
  buscarPorLigar: BuscarVentasPorLigar;
  prepararLiga: PrepararLiga;
  facturas: Pick<OrdenesDeFactura, 'registrar'>;
  ligas: Pick<RepositorioDeLigas, 'visibles' | 'paraLigar'>;
}

/** La primera venta ligada; `sinAcceso` viene si quien factura no la puede abrir. */
export type VentaRecienLigada = Omit<VentaLigadaSinAcceso, 'sinAcceso'> & { visible: boolean };

/** Los renglones de la factura salen de lo vendido, juntos por concepto y clase fiscal; de un combo, sus componentes. */
function lineasDe(ventas: readonly VentaLigada[]): FacturaDeUnaVenta['lineas'] {
  const juntas = new Map<string, FacturaDeUnaVenta['lineas'][number]>();
  // La línea del combo repite el total que ya reparten sus componentes, y lo que suma cero no va en la factura.
  const vendido = ventas
    .flatMap((venta) => venta.lineas)
    .filter(({ tipo, totalCentavos }) => tipo !== 'combo' && totalCentavos > 0);
  for (const linea of vendido) {
    const { conceptoDeIngresoId, claseFiscal, totalCentavos } = linea;
    if (!conceptoDeIngresoId) {
      throw new VentaNoSePuedeLigar('La venta no dice el concepto de ingreso: registre la factura en el Libro.');
    }
    const llave = `${conceptoDeIngresoId}|${claseFiscal}`;
    const total = (juntas.get(llave)?.totalCentavos ?? 0) + totalCentavos;
    juntas.set(llave, {
      ...{ conceptoDeIngresoId, totalCentavos: total, descripcion: null },
      claseFiscal: claseFiscal as 'gravada',
    });
  }
  return [...juntas.values()];
}

/** «¿Es la factura de una venta ya anotada?» en «Venta con factura»: se pregunta antes de mover nada (VCJ-9). */
export class LigaDesdeLaVenta {
  constructor(private readonly dependencias: DependenciasDeLaLigaDesdeLaVenta) {}

  /** @throws FacturaDeVentaAnotadaAlVender si hay ventas que pueden ser las de la factura y nadie contestó. */
  async preguntar(operador: Operador, factura: SolicitudDeVentaConFactura): Promise<void> {
    if (factura.ventasAnotadas?.length || factura.esOtraVenta) return;
    const { ventas } = await this.dependencias.buscarPorLigar.ejecutar(operador, {
      clienteId: factura.clienteId,
      totalCentavos: aCentavos(factura.total),
      fecha: factura.fechaDeEmision,
      conLoDelDia: false,
    });
    if (ventas.length === 0) return;
    throw new FacturaDeVentaAnotadaAlVender(
      'Puede ser la factura de una venta ya anotada: diga si lo es o si es otra venta.',
      {
        ventas: ventas.slice(0, MAXIMO_EN_LA_PREGUNTA),
        mas: Math.max(ventas.length - MAXIMO_EN_LA_PREGUNTA, 0),
        delDia: null,
      },
    );
  }

  /** «Sí»: anota la factura en el libro ligada a esas ventas; no crea venta, cobro ni salida. */
  async ligar(operador: Operador, factura: SolicitudDeVentaConFactura): Promise<VentaRecienLigada> {
    const ventaIds = factura.ventasAnotadas!;
    const guardada = await ligaYaGuardada(this.dependencias.ligas, factura);
    if (guardada) return this.recienLigada(guardada.venta, guardada.documentoId, []);
    const { clienteId, fechaDeEmision: fecha } = factura;
    const { ventas } = await this.dependencias.prepararLiga.ejecutar(operador, { ventaIds, clienteId, fecha });
    const total = ventas.reduce((suma, venta) => suma + venta.totalCentavos, 0);
    if (total !== aCentavos(factura.total)) {
      throw new VentaNoSePuedeLigar('El total de la factura no es la suma de las ventas elegidas.');
    }
    const registrada = await this.dependencias.facturas.registrar(operador, {
      ...{ tipoDte: factura.tipoDte, serie: factura.serie, numero: factura.numero },
      ...{ autorizacionFel: factura.autorizacion, fechaEmision: fecha, clienteId },
      ...{ localidadId: factura.localidadId, tipoConfirmado: factura.tipoConfirmado ?? false },
      fechaDelImpuesto: factura.fechaDelImpuesto ?? null,
      motivoDelImpuesto: factura.motivoDelImpuesto ?? null,
      lineas: lineasDe(ventas),
      ventasAnotadas: ventaIds,
    });
    return this.recienLigada(ventas[0]!, registrada.documentoId, registrada.avisos);
  }

  private async recienLigada(
    { ventaId: id, numero }: { ventaId: string; numero: string },
    documentoDeLibroId: string,
    delLibro: readonly string[],
  ): Promise<VentaRecienLigada> {
    const visible = (await this.dependencias.ligas.visibles([id])).has(id);
    return { id, numero, documentoDeLibroId, visible, avisos: [YA_ANOTADA, ...delLibro] };
  }
}
