import {
  FacturaAnteriorInvalida,
  FacturaNoSirveParaLaNota,
  NotaAnteriorALaFactura,
  NotaConDosFacturas,
  NotaExcedeLaFactura,
  NotaSinFactura,
  NotaSobreFacturaEspecial,
} from './errores-de-notas.js';
import { DocumentoInvalido } from './errores-de-documento.js';
import { venceLaVispera } from './fechas-del-libro.js';
import { medirElTopeDeNotasDeCredito } from './tope-de-notas.js';
import { FAMILIAS_QUE_ADMITEN_NOTA, esNota, type TipoDeDocumento, type TipoDeNota } from './tipos-de-documento.js';

/** Meses desde la factura pasados los cuales se avisa; Soporte los cambia en la instalación. */
export const MESES_DE_PLAZO_DE_LA_NOTA_DE_CREDITO = 2;

export const avisoDeNotaTardia = (meses: number): string =>
  `Pasaron más de ${meses === 2 ? 'dos' : meses} meses desde la factura: la SAT podría no aceptar la rebaja del IVA. Consulte a su contador.`;

export const AVISO_DE_NOTA_DE_CREDITO_TARDIA = avisoDeNotaTardia(MESES_DE_PLAZO_DE_LA_NOTA_DE_CREDITO);

export const AVISO_DE_NOTA_DE_ABONO =
  'Esta nota baja el saldo del cliente. No rebaja los ingresos del mes en el libro; consulte a su contador.';

export const AVISO_DE_NOTA_DE_CREDITO_DE_PEQUENO =
  'Usted es pequeño contribuyente: la nota de crédito resta ingresos del libro. Consulte a su contador.';

/** La factura del sistema anterior que corrige una nota; no está en el libro de Arrancar. */
export interface FacturaAnteriorEscrita {
  serie: string | null;
  numero: string;
  fecha: string;
}

/** Lo que de la factura importa para saber si una nota puede corregirla. */
export interface FacturaDeLaNota {
  tipo: TipoDeDocumento;
  estado: 'vigente' | 'anulado';
  clienteId: string | null;
  fechaEmision: string;
}

/** La nota que se quiere registrar. */
export interface NotaPorRegistrar {
  tipo: TipoDeNota;
  clienteId: string | null;
  fechaEmision: string;
}

/**
 * Una nota corrige una factura del libro o una del sistema anterior (nunca las dos); lo que no es nota no corrige nada.
 * @throws NotaSinFactura, NotaConDosFacturas o DocumentoInvalido.
 */
export function exigirReferenciaCoherente(datos: {
  tipo: TipoDeDocumento;
  documentoAfectadoId: string | null;
  facturaAnterior: FacturaAnteriorEscrita | null;
}): void {
  const referencias = Number(datos.documentoAfectadoId !== null) + Number(datos.facturaAnterior !== null);
  if (!esNota(datos.tipo)) {
    if (referencias > 0) throw new DocumentoInvalido('Solo una nota corrige otra factura.');
    return;
  }
  if (referencias === 0) throw new NotaSinFactura();
  if (referencias === 2) throw new NotaConDosFacturas();
}

/**
 * La factura del sistema anterior es de antes de la fecha de inicio (si no, estaría en el libro) y no es posterior a la
 * nota. Sin fecha de inicio no hay sistema anterior que citar.
 * @throws FacturaAnteriorInvalida o NotaAnteriorALaFactura.
 */
export function exigirFacturaAnteriorValida(
  anterior: FacturaAnteriorEscrita,
  contexto: { fechaDeInicio: string | null; fechaDeLaNota: string },
): void {
  if (contexto.fechaDeInicio === null || anterior.fecha >= contexto.fechaDeInicio) {
    throw new FacturaAnteriorInvalida(
      'La factura del sistema anterior debe ser de antes de la fecha de inicio de la empresa; si no, regístrela en el libro.',
    );
  }
  if (contexto.fechaDeLaNota < anterior.fecha) throw new NotaAnteriorALaFactura();
}

/**
 * La factura de una nota debe ser de una familia que admite notas, vigente, del mismo cliente y no posterior a la nota.
 * @throws NotaSobreFacturaEspecial, FacturaNoSirveParaLaNota o NotaAnteriorALaFactura.
 */
export function exigirFacturaQueAdmiteLaNota(factura: FacturaDeLaNota, nota: NotaPorRegistrar): void {
  if (factura.tipo === 'factura_especial_recibida') throw new NotaSobreFacturaEspecial();
  if (factura.estado !== 'vigente' || !FAMILIAS_QUE_ADMITEN_NOTA.includes(factura.tipo)) {
    throw new FacturaNoSirveParaLaNota('La nota debe corregir una factura vigente.');
  }
  if (factura.clienteId !== nota.clienteId) {
    throw new FacturaNoSirveParaLaNota('La factura debe ser del mismo cliente que la nota.');
  }
  if (nota.fechaEmision < factura.fechaEmision) throw new NotaAnteriorALaFactura();
}

/** La factura con lo que ya corrigieron sus notas vigentes, por familia de nota. Montos en centavos. */
export interface FacturaConNotas {
  total: number;
  iva: number;
  totalDeNotasDeCredito: number;
  ivaDeNotasDeCredito: number;
  /** Cuántas notas de crédito vigentes tiene: cada una redondea su IVA por su cuenta (tolerancia del tope). */
  cantidadDeNotasDeCredito: number;
  totalDeNotasDeDebito: number;
  ivaDeNotasDeDebito: number;
}

/** El aviso de que el IVA acumulado de las notas de crédito pasa de la factura por el redondeo de cada nota. */
export function avisoDeIvaDeNotasPorRedondeo(excesoEnCentavos: number): string {
  const monto = `Q${Math.floor(excesoEnCentavos / 100)}.${String(excesoEnCentavos % 100).padStart(2, '0')}`;
  return `El IVA acumulado de las notas de crédito pasa del IVA de la factura por ${monto} (redondeo de cada nota). Se registró el IVA del DTE.`;
}

/**
 * El tope de las notas de crédito: su suma, en total y en IVA, no pasa de la factura más sus notas de débito vigentes
 * (`medirElTopeDeNotasDeCredito`: dos topes absolutos; el IVA admite el redondeo de cada nota). Dentro de la tolerancia
 * se registra el IVA exacto del DTE y, si pasa del IVA de la factura, devuelve un aviso con los centavos de exceso. La
 * nota de débito aumenta la factura, así que no tiene tope; la de abono tampoco. La fila de la factura debe estar
 * bloqueada (`for update`) para que dos notas a la vez no se pasen.
 * @throws NotaExcedeLaFactura
 */
export function exigirQueLaNotaNoSupereLaFactura(
  factura: FacturaConNotas,
  nota: { tipo: TipoDeNota; total: number; iva: number },
): string[] {
  if (nota.tipo !== 'nota_de_credito') return [];
  const tope = { total: factura.total + factura.totalDeNotasDeDebito, iva: factura.iva + factura.ivaDeNotasDeDebito };
  const acumulado = {
    total: factura.totalDeNotasDeCredito + nota.total,
    iva: factura.ivaDeNotasDeCredito + nota.iva,
    notasDeCredito: factura.cantidadDeNotasDeCredito + 1,
  };
  const medida = medirElTopeDeNotasDeCredito(tope, acumulado);
  if (!medida.cabe) throw new NotaExcedeLaFactura();
  return medida.excesoDeIva > 0 ? [avisoDeIvaDeNotasPorRedondeo(medida.excesoDeIva)] : [];
}

/** `true` si la nota de crédito se emite pasados los meses de aviso desde su factura (vence la víspera). */
export function esNotaDeCreditoTardia(
  fechaDeLaNota: string,
  fechaDeLaFactura: string,
  meses = MESES_DE_PLAZO_DE_LA_NOTA_DE_CREDITO,
): boolean {
  return fechaDeLaNota > venceLaVispera(fechaDeLaFactura, meses);
}

/** Lo de la empresa que cambia los avisos de una nota. */
export interface EmpresaDeLaNota {
  mesesDeAviso?: number | undefined;
  esPequenoContribuyente?: boolean;
}

/** Avisos de la nota (no bloquean). `fechaDeLaFactura` es la del libro o la anterior. */
export function avisosDeLaNota(
  nota: { tipo: TipoDeNota; fechaEmision: string },
  fechaDeLaFactura: string,
  { mesesDeAviso = MESES_DE_PLAZO_DE_LA_NOTA_DE_CREDITO, esPequenoContribuyente = false }: EmpresaDeLaNota = {},
): string[] {
  if (nota.tipo === 'nota_de_abono') return [AVISO_DE_NOTA_DE_ABONO];
  if (nota.tipo !== 'nota_de_credito') return [];
  const tardia = esNotaDeCreditoTardia(nota.fechaEmision, fechaDeLaFactura, mesesDeAviso);
  return [
    ...(tardia ? [avisoDeNotaTardia(mesesDeAviso)] : []),
    ...(esPequenoContribuyente ? [AVISO_DE_NOTA_DE_CREDITO_DE_PEQUENO] : []),
  ];
}
