/** Las reglas de la factura que cubre ventas ya anotadas sin factura y de su mes del impuesto (VCJ-9, D1 y D4). */
import { deCentavosConMiles } from '../../core/compartido/dominio/centavos.js';
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { sinIvaPorLlave } from '../../core/compartido/dominio/iva-de-la-factura.js';
import { periodoParaElPdf } from '../../core/impresion/pdf/monto-del-pdf.js';
import type { VentaLigada } from '../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import { primerDiaDelMes } from './fechas-del-libro.js';
import type { TipoDeDocumento } from './tipos-de-documento.js';

export class LigaNoValida extends ReglaDeNegocioInfringida {
  readonly codigo = 'liga_no_valida';
}

export const NO_SE_PUEDE_SOLTAR = 'Active Ventas y cobros para anularla: cubre ventas anotadas allí.';

export class MesDelImpuestoNoValido extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_del_impuesto_no_valido';
}

/** Lleva servicios, o varias razones: el mes no se propone y hay que elegirlo. */
export class ElijaElMesDelImpuesto extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_del_impuesto_por_elegir';
}

/** Las facturas que emite quien vende: ni notas, ni recibos, ni la especial que emite el comprador. */
export const esFacturaDeVenta = (tipo: TipoDeDocumento): boolean =>
  tipo.startsWith('factura') && tipo !== 'factura_especial_recibida';

const mesesDeEntrega = (ventas: readonly VentaLigada[]): string[] => [
  ...new Set(ventas.map(({ fecha }) => primerDiaDelMes(fecha))),
];

const llevaServicios = (ventas: readonly VentaLigada[]): boolean =>
  ventas.some((venta) => venta.lineas.some(({ tipo }) => tipo === 'servicio'));

/**
 * De una venta de una caja que el usuario no ve, el mes del impuesto se rechaza siempre con el mismo texto y código: así
 * no se sabe si lleva servicios ni si tiene saldo (VCJ-9).
 */
const DE_OTRA_CAJA =
  'Es de una caja que usted no ve: elija el mes del IVA y del ISR y, si queda en el mes de la factura, escriba el motivo. Si no le deja, pida ayuda a quien la maneja.';

const deOtraCaja = (ventas: readonly VentaLigada[]): boolean => ventas.some(({ oculta }) => oculta);

const AVISO_DE_SERVICIO =
  'Si ya cobró completo el servicio, el IVA es del mes del cobro: elija el mes del IVA y del ISR.';

/**
 * El mes que se propone si no se dijo ninguno: el de la entrega, solo si son bienes de un mismo mes anterior.
 * @throws ElijaElMesDelImpuesto si hay servicios entregados en un mes anterior, o si la venta es de una caja que el
 *   usuario no ve.
 */
export function mesPropuesto(ventas: readonly VentaLigada[], fechaEmision: string): string | null {
  const meses = mesesDeEntrega(ventas);
  const anterior = meses.length === 1 && meses[0]! < primerDiaDelMes(fechaEmision);
  if (!anterior) return null;
  if (deOtraCaja(ventas)) throw new ElijaElMesDelImpuesto(DE_OTRA_CAJA);
  if (llevaServicios(ventas)) throw new ElijaElMesDelImpuesto(AVISO_DE_SERVICIO);
  return meses[0]!;
}

export interface MesPorRevisar {
  tipo: TipoDeDocumento;
  periodo: string;
  fechaEmision: string;
  fechaDeInicio: string | null;
  motivo: string | null;
  ligadas: { ventas: readonly VentaLigada[]; serviciosSinCobrar: boolean } | null;
}

/** Con ventas ligadas, el mes anterior tiene que salir de ellas; sin ellas, pide motivo. */
function exigirQueSalgaDeLasVentas({ periodo, motivo, ligadas }: MesPorRevisar): void {
  if (!ligadas) {
    if (!motivo) throw new MesDelImpuestoNoValido('Para declarar el IVA en un mes anterior diga el motivo.');
    return;
  }
  const meses = mesesDeEntrega(ligadas.ventas);
  if (meses.length > 1) {
    throw new MesDelImpuestoNoValido('Las ventas son de varios meses: la factura queda en el mes de su emisión.');
  }
  if (ligadas.serviciosSinCobrar) {
    throw new MesDelImpuestoNoValido('Un servicio sin cobrar completo debe el IVA en el mes de la factura.');
  }
  if (!llevaServicios(ligadas.ventas) && periodo !== meses[0]) {
    throw new MesDelImpuestoNoValido('El mes del impuesto de bienes es el de la entrega o el de la factura.');
  }
}

/** Dejar en el mes de la factura bienes entregados antes se puede, pero se dice por qué. */
function exigirMotivoDelMesDeLaFactura({ fechaEmision, motivo, ligadas }: MesPorRevisar): void {
  const meses = ligadas ? mesesDeEntrega(ligadas.ventas) : [];
  const deAntes = meses.length === 1 && meses[0]! < primerDiaDelMes(fechaEmision);
  if (!deAntes || motivo) return;
  // De otra caja el motivo se pide lleve lo que lleve: pedirlo solo con mercadería lo delataría.
  if (deOtraCaja(ligadas!.ventas)) throw new ElijaElMesDelImpuesto(DE_OTRA_CAJA);
  if (llevaServicios(ligadas!.ventas) || ligadas!.serviciosSinCobrar) return;
  throw new MesDelImpuestoNoValido(
    'El IVA de bienes se debe en el mes de la entrega: para dejarlo en el mes de la factura diga el motivo. Si ya lo declaró en el otro mes, no lo pague otra vez.',
  );
}

/** @throws MesDelImpuestoNoValido */
export function exigirMesDelImpuesto(datos: MesPorRevisar): void {
  const { tipo, periodo, fechaEmision, fechaDeInicio } = datos;
  if (periodo === primerDiaDelMes(fechaEmision)) return exigirMotivoDelMesDeLaFactura(datos);
  if (!esFacturaDeVenta(tipo)) throw new MesDelImpuestoNoValido('Solo una factura puede ir a un mes anterior.');
  if (fechaDeInicio && periodo < primerDiaDelMes(fechaDeInicio)) {
    throw new MesDelImpuestoNoValido('El mes del impuesto es anterior al mes de inicio del libro.');
  }
  exigirQueSalgaDeLasVentasSinDelatar(datos);
}

/** El mismo rechazo para cualquier venta de otra caja, sea cual sea la razón. */
function exigirQueSalgaDeLasVentasSinDelatar(datos: MesPorRevisar): void {
  try {
    exigirQueSalgaDeLasVentas(datos);
  } catch (error) {
    if (datos.ligadas && deOtraCaja(datos.ligadas.ventas)) throw new ElijaElMesDelImpuesto(DE_OTRA_CAJA);
    throw error;
  }
}

/** El IVA que las ventas dejaron pendiente de documentar (solo el régimen general lo separa). */
export function ivaPendienteDe(ventas: readonly VentaLigada[]): number {
  return ventas.reduce((suma, { inscrita, regimenIva, lineas }) => {
    const conIva = inscrita && regimenIva === 'general';
    const { ivaCentavos } = sinIvaPorLlave(
      // La línea del combo repite el total de sus componentes: se cuenta una sola vez.
      lineas
        .filter(({ tipo }) => tipo !== 'combo')
        .map(({ totalCentavos, claseFiscal }) => ({
          ...{ llave: '', totalCentavos },
          gravado: conIva && claseFiscal === 'gravada',
        })),
    );
    return suma + ivaCentavos;
  }, 0);
}

function avisoDeVariosMeses(ventas: readonly VentaLigada[]): string[] {
  const meses = mesesDeEntrega(ventas).sort();
  if (meses.length < 2) return [];
  const porMes = meses.map((mes) => {
    const delMes = ventas.filter(({ fecha }) => primerDiaDelMes(fecha) === mes);
    return `${periodoParaElPdf(mes)} Q${deCentavosConMiles(ivaPendienteDe(delMes))}`;
  });
  const otroAnio = new Set(meses.map((mes) => mes.slice(0, 4))).size > 1 ? ' Cruza de año: revise también el ISR.' : '';
  return [
    `Cada entrega debe su IVA en su mes: ${porMes.join(', ')}. Su contador revisa si rectifica.${otroAnio} En adelante conviene una factura por mes.`,
  ];
}

/** Lo que conviene saber al ligar: los meses de las entregas y si el IVA no coincide con el anotado. */
export function avisosDeLaLiga(
  ventas: readonly VentaLigada[],
  documento: { ivaCentavos: number; lineas: number },
): string[] {
  const pendiente = ivaPendienteDe(ventas);
  const tolerancia = Math.max(5, documento.lineas) + ventas.length;
  // De una venta que el usuario no ve no se repite el monto.
  const deLasVentas = ventas.some(({ oculta }) => oculta) ? '' : ` (Q${deCentavosConMiles(pendiente)})`;
  const distinto =
    Math.abs(documento.ivaCentavos - pendiente) > tolerancia
      ? [
          `El IVA de la factura (Q${deCentavosConMiles(documento.ivaCentavos)}) no coincide con el de las ventas${deLasVentas}. La venta queda ligada; lo resuelve su contador.`,
        ]
      : [];
  return [...avisoDeVariosMeses(ventas), ...distinto];
}
