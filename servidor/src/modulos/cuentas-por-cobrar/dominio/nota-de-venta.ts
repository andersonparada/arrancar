/** Nota de débito y rebaja sobre una venta que facturó el certificador (§8.5, FEL-C12). Sin base ni red. */
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { tipoDeNotaDe } from './camino-de-devolucion.js';
import { lineasFacturables, type LineaPorCertificar } from './documento-por-certificar.js';
import type { ClaseFiscalDeProducto } from './producto.js';
import type { ReceptorDeLaVenta } from './receptor-de-factura.js';

export const CLASES_DE_NOTA_DE_VENTA = ['debito', 'rebaja'] as const;
export type ClaseDeNotaDeVenta = (typeof CLASES_DE_NOTA_DE_VENTA)[number];

export const ESTADOS_DE_NOTA_DE_VENTA = ['en_tramite', 'hecha', 'rechazada'] as const;
export type EstadoDeNotaDeVenta = (typeof ESTADOS_DE_NOTA_DE_VENTA)[number];

export type TipoDeNotaDeVenta = 'NDEB' | 'NCRE' | 'NABN';

/** La rebaja usa la nota que rebaja esa factura (crédito o abono); el débito, siempre la de débito. */
export const tipoDeNotaDeVenta = (clase: ClaseDeNotaDeVenta, tipoDteDeLaFactura: string): TipoDeNotaDeVenta =>
  clase === 'debito' ? 'NDEB' : tipoDeNotaDe(tipoDteDeLaFactura);

export class NotaDeVentaNoAdmitida extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_de_venta_no_admitida';
}

export class NotaDeVentaEnTramite extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_en_tramite';

  constructor() {
    super('Hay una nota de esta venta esperando al certificador: espere su respuesta antes de seguir.');
  }
}

export class InteresNoVaEnLaNota extends DatoInvalido {
  readonly codigo = 'interes_no_va_en_la_nota';
}

export interface VentaParaNota {
  estado: 'vigente' | 'anulada';
  estadoFiscal: string;
  entregada: boolean;
  clienteId: string | null;
  claseDeReceptor: ReceptorDeLaVenta['clase'] | null;
  /** Ante la SAT, la factura sigue vigente. */
  facturaVigente: boolean;
  /** Ajuste de la instalación. */
  notasAConsumidorFinal: boolean;
}

/** Por qué no cabe una nota sobre esta venta; `null` si cabe. */
export function razonParaNoHacerNota(venta: VentaParaNota): string | null {
  if (venta.estado !== 'vigente' || !venta.facturaVigente) return 'La venta o su factura ya no están vigentes.';
  if (venta.estadoFiscal !== 'certificado') return 'La venta todavía no tiene su factura certificada.';
  if (!venta.entregada) return 'La venta no se ha entregado.';
  if (venta.clienteId === null) {
    return 'La venta no tiene ficha de cliente: sin ella el Libro de ventas no puede anotar la nota.';
  }
  if (venta.claseDeReceptor === 'cf' && !venta.notasAConsumidorFinal) {
    return 'La factura es a consumidor final y no admite notas.';
  }
  return null;
}

export interface TratamientoFiscal {
  claseFiscal: ClaseFiscalDeProducto;
  escenarioDeExencion: number | null;
}

/** La nota lleva el tratamiento de lo que corrige: hay que decir qué línea cuando la factura mezcla tratamientos. */
export class NotaSinLineaElegida extends DatoInvalido {
  readonly codigo = 'elija_la_linea_que_corrige';

  constructor() {
    super('La factura tiene líneas con distinto tratamiento del IVA: elija la línea que corrige la nota.');
  }
}

const mismoTratamiento = (una: LineaPorCertificar, otra: LineaPorCertificar) =>
  una.claseFiscal === otra.claseFiscal && una.escenarioDeExencion === otra.escenarioDeExencion;

/** Las líneas de la factura entre las que hay que elegir; ninguna si todas llevan el mismo tratamiento. */
export function lineasPorElegir(lineas: readonly LineaPorCertificar[]): LineaPorCertificar[] {
  const facturadas = lineasFacturables(lineas);
  return facturadas.every((linea) => mismoTratamiento(linea, facturadas[0]!)) ? [] : facturadas;
}

/** Cómo se ofrece la línea en el selector: qué es, por cuánto y cómo tributa. */
export function nombreDeLaLinea({ descripcion, totalCentavos, claseFiscal, escenarioDeExencion }: LineaPorCertificar) {
  const escenario = escenarioDeExencion === null ? '' : `, escenario ${escenarioDeExencion}`;
  const tratamiento = claseFiscal === 'exenta' ? `exenta${escenario}` : 'gravada';
  return `${descripcion} · Q${deCentavos(totalCentavos)} (${tratamiento})`;
}

/**
 * El interés es de toda la venta: hereda su tratamiento si es uno solo. Mezclado habría que repartirlo, y mientras la
 * nota lleve una sola línea va todo como gravado, que es lo que no declara IVA de menos.
 */
function tratamientoDelInteres(lineas: readonly LineaPorCertificar[]): TratamientoFiscal {
  if (lineasPorElegir(lineas).length > 0) return { claseFiscal: 'gravada', escenarioDeExencion: null };
  const { claseFiscal, escenarioDeExencion } = lineasFacturables(lineas)[0]!;
  return { claseFiscal, escenarioDeExencion };
}

/**
 * El tratamiento que hereda la nota: el de la factura si es uno solo y, si no, el de la línea elegida. Nunca se supone.
 * El del interés no depende de una línea.
 * @throws NotaSinLineaElegida
 */
export function tratamientoDeLaNota(
  lineas: readonly LineaPorCertificar[],
  lineaId?: string | null,
  interes = false,
): TratamientoFiscal {
  if (interes) return tratamientoDelInteres(lineas);
  const porElegir = lineasPorElegir(lineas);
  const linea =
    porElegir.length === 0 ? lineasFacturables(lineas)[0] : porElegir.find((una) => una.lineaId === lineaId);
  if (!linea) throw new NotaSinLineaElegida();
  return { claseFiscal: linea.claseFiscal, escenarioDeExencion: linea.escenarioDeExencion };
}

/** Una nota de débito mayor que la factura suele ser un cero de más: se avisa, sin impedirla. */
export function avisosDelMonto(clase: ClaseDeNotaDeVenta, montoCentavos: number, facturaCentavos: number): string[] {
  if (clase !== 'debito' || montoCentavos <= facturaCentavos) return [];
  return [
    `La nota de débito (Q${deCentavos(montoCentavos)}) es mayor que el total de la factura ` +
      `(Q${deCentavos(facturaCentavos)}): revise que no sobre un cero.`,
  ];
}

export type InteresSobreLoExento = 'heredar' | 'gravar';

const CONFIRME_EL_CRITERIO =
  'Exento de IVA no quiere decir exento de ISR: el interés es ingreso. Confirme este criterio con su contador.';

/**
 * Lo que se dice del IVA de un interés.
 * @throws InteresNoVaEnLaNota si la empresa grava el interés y la venta no lo está: entonces va en factura aparte.
 */
export function avisosDelTratamientoDelInteres(
  lineas: readonly LineaPorCertificar[],
  ajuste: InteresSobreLoExento,
): string[] {
  if (lineasPorElegir(lineas).length > 0) {
    return ['La venta mezcla tratamientos del IVA: todo el interés va como gravado.'];
  }
  if (tratamientoDelInteres(lineas).claseFiscal === 'gravada') return [];
  if (ajuste === 'gravar') {
    throw new InteresNoVaEnLaNota(
      'Su empresa grava el interés de lo exento: cóbrelo con una factura aparte, no con una nota de esta venta.',
    );
  }
  return [CONFIRME_EL_CRITERIO];
}

/** El interés solo se cobra con nota de débito, y nunca más de lo pendiente. */
export function exigirInteresDeLaNota(
  nota: { clase: ClaseDeNotaDeVenta; montoCentavos: number },
  pendienteCentavos: number | null,
): void {
  if (nota.clase !== 'debito') throw new InteresNoVaEnLaNota('El interés por mora se cobra con nota de débito.');
  if (pendienteCentavos === null) {
    throw new InteresNoVaEnLaNota(
      'El interés de esta venta no se puede cobrar con nota de débito: revíselo en la pantalla de intereses.',
    );
  }
  if (nota.montoCentavos > pendienteCentavos) {
    throw new InteresNoVaEnLaNota(
      `El interés pendiente es Q${(pendienteCentavos / 100).toFixed(2)}: la nota no puede cobrar más.`,
    );
  }
}
