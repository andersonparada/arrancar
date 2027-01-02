import { RecursoDuplicado } from '../../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../../core/compartido/dominio/centavos.js';
import type { FacturaDeUnaVenta } from '../../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type {
  LigaPreparada,
  PeticionDeLiga,
  VentaLigada,
} from '../../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import { tipoDeIngresoDe, vaEnLaFactura } from '../../../../dominio/conceptos-de-la-factura.js';
import { VentaNoSePuedeLigar } from '../../../../dominio/liga-de-factura.js';
import type { BuscarVentasPorLigar } from '../../../casos-uso/ligas/buscar-ventas-por-ligar.js';
import type { PrepararLiga } from '../../../casos-uso/ligas/preparar-liga.js';
import type {
  FacturaPorLigar,
  SolicitudDeVentaConFactura,
  VentaLigadaSinAcceso,
} from '../../../dto/venta-con-factura.dto.js';
import { ligaYaGuardada } from './liga-ya-guardada.js';
import type { OrdenesDeFactura } from '../../../puertos/puertos-de-facturas.js';
import type { RepositorioDeLigas } from '../../../puertos/puertos-de-ligas.js';
import type { ConsultasParaVender } from '../../../puertos/puertos-de-ventas.js';

const MAXIMO_EN_LA_PREGUNTA = 10;
const YA_ANOTADA = 'La mercadería y el pago ya se anotaron; no se vuelven a registrar.';

export interface OpcionesDeLiga {
  lineas?: () => Promise<VentaLigada['lineas']>;
  puede?: VentanasDeQuienFactura;
}

/** El mismo código y la misma forma que la pregunta del Libro de ventas. */
export class FacturaDeVentaAnotadaAlVender extends RecursoDuplicado {
  override readonly codigo = 'factura_de_venta_anotada';
}

export interface DependenciasDeLaLigaDesdeLaVenta {
  buscarPorLigar: BuscarVentasPorLigar;
  prepararLiga: PrepararLiga;
  facturas: Pick<OrdenesDeFactura, 'registrar'>;
  ligas: Pick<RepositorioDeLigas, 'visibles' | 'paraLigar'>;
  paraVender: Pick<ConsultasParaVender, 'cliente'>;
}

/** La primera venta ligada; `sinAcceso` viene si quien factura no la puede abrir. */
export type VentaRecienLigada = Omit<VentaLigadaSinAcceso, 'sinAcceso'> & { visible: boolean };

/** Las ventanas que quien factura puede abrir; el mensaje no manda a las otras. */
export interface VentanasDeQuienFactura {
  /** «Registrar su factura», en la ficha de una venta que además vea. */
  suFactura: boolean;
  /** El registro de documentos del Libro de ventas. */
  libro: boolean;
}

function comoRegistrarla({ suFactura, libro }: VentanasDeQuienFactura): string {
  if (suFactura) return 'ábrala y use «Registrar su factura», que lo pide.';
  if (libro) return 'registre la factura desde el Libro de ventas, donde se elige.';
  return 'pida a la persona que administra la empresa o a su contador que registre su factura.';
}

/** Con «Registrar su factura» al alcance, el error lleva la venta para abrirla desde la pantalla. */
const sinConcepto = ({ numero, ventaId }: { numero: string; ventaId: string }, ventanas: VentanasDeQuienFactura) =>
  new VentaNoSePuedeLigar(
    `La venta ${numero} se hizo sin concepto de ingreso: ${comoRegistrarla(ventanas)}`,
    ventanas.suFactura ? { ventaId } : undefined,
  );

/**
 * Los renglones de la factura salen de lo vendido, juntos por concepto, clase fiscal y bien o servicio; de un combo, sus
 * componentes.
 */
function lineasDe(ventas: readonly VentaLigada[], ventanas: VentanasDeQuienFactura): FacturaDeUnaVenta['lineas'] {
  const juntas = new Map<string, FacturaDeUnaVenta['lineas'][number]>();
  const vendido = ventas.flatMap(({ numero, ventaId, lineas }) =>
    lineas.filter(vaEnLaFactura).map((l) => ({ ...l, venta: { numero, ventaId } })),
  );
  for (const { venta, conceptoDeIngresoId, claseFiscal, totalCentavos, ...linea } of vendido) {
    if (!conceptoDeIngresoId) throw sinConcepto(venta, ventanas);
    const tipo = tipoDeIngresoDe(linea.tipo);
    const llave = `${conceptoDeIngresoId}|${claseFiscal}|${tipo}`;
    const total = (juntas.get(llave)?.totalCentavos ?? 0) + totalCentavos;
    juntas.set(llave, {
      ...{ conceptoDeIngresoId, totalCentavos: total, descripcion: null, tipo },
      claseFiscal: claseFiscal as 'gravada',
    });
  }
  return [...juntas.values()];
}

function peticionDe(factura: FacturaPorLigar): PeticionDeLiga {
  const { ventasAnotadas, clienteId, fechaDeEmision, localidadId, facturaDelDia } = factura;
  const { serie, numero, autorizacion } = factura;
  return {
    ...{ ventaIds: ventasAnotadas!, clienteId, fecha: fechaDeEmision },
    factura: { serie: serie.trim(), numero: numero.trim(), autorizacion },
    ...(facturaDelDia && { delDia: { motivo: factura.motivoDeLaFacturaDelDia ?? null, localidadId } }),
  };
}

/** La diferencia de la factura del día, que pide su motivo, va al renglón mayor. */
function conLaDiferencia(
  lineas: FacturaDeUnaVenta['lineas'],
  diferencia: number,
  motivo: string | null | undefined,
): FacturaDeUnaVenta['lineas'] {
  if (diferencia === 0) return lineas;
  if (!motivo) throw new VentaNoSePuedeLigar('El total de la factura no es la suma de las ventas elegidas.');
  const mayor = [...lineas].sort((a, b) => b.totalCentavos - a.totalCentavos)[0]!;
  if (mayor.totalCentavos + diferencia <= 0) {
    throw new VentaNoSePuedeLigar('La diferencia es muy grande: registre la factura desde el Libro de ventas.');
  }
  return lineas.map((linea) =>
    linea === mayor ? { ...linea, totalCentavos: linea.totalCentavos + diferencia } : linea,
  );
}

/** «Registrar su factura» es de una sola venta que se pueda abrir, y no de la factura del día. */
function ventanasPara({ ventas, delDia }: LigaPreparada, puede: VentanasDeQuienFactura): VentanasDeQuienFactura {
  const unaQueSeVe = ventas.length === 1 && !delDia && !ventas[0]!.oculta;
  return { ...puede, suFactura: puede.suFactura && unaQueSeVe };
}

/** La factura debe sumar lo vendido; al Libro nunca llegan renglones que sumen otra cosa que su total. */
function renglonesDe(
  factura: FacturaPorLigar,
  preparada: LigaPreparada,
  puede: VentanasDeQuienFactura,
): FacturaDeUnaVenta['lineas'] {
  const { ventas, delDia } = preparada;
  const total = aCentavos(factura.total);
  const vendido = ventas.reduce((suma, venta) => suma + venta.totalCentavos, 0);
  const lineas = conLaDiferencia(lineasDe(ventas, ventanasPara(preparada, puede)), total - vendido, delDia?.motivo);
  if (lineas.reduce((suma, linea) => suma + linea.totalCentavos, 0) !== total) {
    throw new VentaNoSePuedeLigar('Lo vendido por línea no suma la factura: regístrela desde el Libro de ventas.');
  }
  return lineas;
}

function facturaDeLoAnotado(
  factura: FacturaPorLigar,
  preparada: LigaPreparada,
  puede: VentanasDeQuienFactura,
): FacturaDeUnaVenta {
  const { tipoDte, serie, numero, autorizacion, fechaDeEmision, clienteId, localidadId } = factura;
  return {
    ...{ tipoDte, serie, numero, clienteId, localidadId },
    ...{ autorizacionFel: autorizacion, fechaEmision: fechaDeEmision },
    tipoConfirmado: factura.tipoConfirmado ?? false,
    fechaDelImpuesto: factura.fechaDelImpuesto ?? null,
    motivoDelImpuesto: factura.motivoDelImpuesto ?? null,
    lineas: renglonesDe(factura, preparada, puede),
    ventasAnotadas: factura.ventasAnotadas!,
    facturaDelDia: factura.facturaDelDia ?? false,
    motivoDeLaFacturaDelDia: factura.motivoDeLaFacturaDelDia ?? null,
  };
}

/** «¿Es la factura de una venta ya anotada?» en «Venta con factura»: se pregunta antes de mover nada (VCJ-9). */
export class LigaDesdeLaVenta {
  constructor(private readonly dependencias: DependenciasDeLaLigaDesdeLaVenta) {}

  /** @throws FacturaDeVentaAnotadaAlVender si hay ventas que pueden ser las de la factura y nadie contestó. */
  async preguntar(operador: Operador, factura: SolicitudDeVentaConFactura): Promise<void> {
    if (factura.ventasAnotadas?.length || factura.esOtraVenta) return;
    const { ventas, delDia } = await this.dependencias.buscarPorLigar.ejecutar(operador, {
      clienteId: factura.clienteId,
      localidadId: factura.localidadId,
      totalCentavos: aCentavos(factura.total),
      fecha: factura.fechaDeEmision,
      diaDeLasVentas: (await this.puedeSerLaDelDia(factura)) ? factura.fechaDeEmision : null,
    });
    if (ventas.length === 0 && !delDia?.cuantas) return;
    throw new FacturaDeVentaAnotadaAlVender(
      'Puede ser la factura de una venta ya anotada: diga si lo es o si es otra venta.',
      {
        ventas: ventas.slice(0, MAXIMO_EN_LA_PREGUNTA),
        mas: Math.max(ventas.length - MAXIMO_EN_LA_PREGUNTA, 0),
        delDia,
      },
    );
  }

  /** La de pequeño contribuyente a un cliente sin NIT ni CUI puede ser la de las ventas del día (D1-i). */
  private async puedeSerLaDelDia({ tipoDte, clienteId }: SolicitudDeVentaConFactura): Promise<boolean> {
    if (tipoDte !== 'FPEQ') return false;
    return (await this.dependencias.paraVender.cliente(clienteId))?.consumidorFinal === true;
  }

  /**
   * «Sí»: anota la factura en el libro ligada a esas ventas; no crea venta, cobro ni salida. `lineas` da las de la venta
   * ya bloqueada con el concepto que se haya elegido («Registrar su factura», de una sola venta); `puede`, las ventanas
   * a las que se puede mandar a quien factura.
   */
  async ligar(
    operador: Operador,
    factura: FacturaPorLigar,
    { lineas, puede = { suFactura: false, libro: false } }: OpcionesDeLiga = {},
  ): Promise<VentaRecienLigada> {
    const guardada = await ligaYaGuardada(this.dependencias.ligas, factura);
    if (guardada) return this.recienLigada(guardada.venta, guardada.documentoId, []);
    const preparada = await this.dependencias.prepararLiga.ejecutar(operador, peticionDe(factura));
    const elegida = lineas
      ? { ...preparada, ventas: [{ ...preparada.ventas[0]!, lineas: await lineas() }] }
      : preparada;
    const registrada = await this.dependencias.facturas.registrar(
      operador,
      facturaDeLoAnotado(factura, elegida, puede),
    );
    return this.recienLigada(preparada.ventas[0]!, registrada.documentoId, registrada.avisos);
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
