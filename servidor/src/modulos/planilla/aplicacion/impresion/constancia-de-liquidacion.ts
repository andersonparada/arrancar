import { numeroConAnio } from '../../../core/compartido/dominio/numero-con-anio.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';
import type { AvisoDeReciboDto, LineaDeReciboDto } from '../dto/recibo.dto.js';
import type { CitaDeLaOrdinaria, PlanillaCitada, ReciboImprimible } from '../dto/impresion.dto.js';
import { dondeSePaganLosSalarios, filaV4 } from './filas-v4-de-la-constancia.js';
import { lineaDelComputo } from './linea-del-computo.js';
import { notaDelComputoV4 } from './texto-v4-de-la-constancia.js';
import { armarBoleta, type Boleta } from './boleta-de-pago.js';
import {
  AVISOS_DESTACADOS_V1,
  LEYENDA_V1,
  LINEA_DE_EMBARGO_V1,
  NOMBRE_DE_LA_PRESTACION_V1 as NOMBRE_DE_LA_PRESTACION,
  NOTA_DEL_AVISO_V1,
  notasDelIgssV1,
} from './texto-v1-de-la-constancia.js';
import { notasDelSaldoCobradoDespues } from './saldo-cobrado-despues.js';
import { notaDelAvisoV2 } from './texto-v2-de-la-constancia.js';
import { cuentaDeLaSuspension } from './suspension-en-la-constancia.js';
import { ddmmaaaa, ddmmaaaaConBarras } from './marcas-del-impreso.js';

export { LEYENDA_V1 as LEYENDA_DE_LA_CONSTANCIA };

/**
 * La versión vigente del texto de la constancia (declaraciones, causa y leyendas). Cuando una palabra cambie, se copia la
 * versión actual en `VERSIONES_DEL_TEXTO`, se cambia la copia y se sube este número: las constancias ya emitidas se
 * reimprimen con la versión con que se emitieron (`planilla.emisiones_de_constancia`).
 */
export const VERSION_ACTUAL_DEL_TEXTO = 4;

const quetzales = (monto: string | null): string => `Q ${montoParaElPdf(aCentavos(monto ?? '0'))}`;

/** Lo que se paga de la prestación; si la línea se ajustó, el monto ajustado con el calculado y el motivo. */
function loAPagar(computo: ComputoDeFiniquitoDto, linea: LineaDeReciboDto | undefined): string {
  if (linea === undefined || linea.monto === null) return quetzales(computo.monto);
  const pagar = quetzales(linea.monto);
  if (linea.motivoDeAjuste === null || linea.monto === computo.monto) return pagar;
  return `${pagar} (ajustado de ${quetzales(computo.monto)}; motivo: ${linea.motivoDeAjuste})`;
}

/** Lo ya pagado que salió de un concepto fijo de la condición: la constancia lo dice aparte. */
const pagadoPorCondicion = (computo: ComputoDeFiniquitoDto): string =>
  aCentavos(computo.yaPagadoPorCondicion) > 0
    ? ` (de ello ${quetzales(computo.yaPagadoPorCondicion)} pagado por condición)`
    : '';

/** Lo que dice un período cerrado al corte: lo pendiente declarado, lo pagado después y lo que se paga (§26.7). */
function delPeriodoCerrado(computo: ComputoDeFiniquitoDto, lineas: readonly LineaDeReciboDto[]): string {
  const al = ddmmaaaa(computo.saldoInicialAl ?? '');
  return ` Pendiente según saldo inicial declarado al ${al}: ${quetzales(computo.calculado)}; pagado después: ${quetzales(computo.yaPagado)}; a pagar: ${loAPagar(computo, lineaDelComputo(computo, lineas))}.`;
}

/** Un período cerrado al corte sin pendiente ni pagos: no es una línea de pago sino una leyenda (§26.7). */
const estaSaldado = (computo: ComputoDeFiniquitoDto): boolean =>
  computo.cerradoAlCorte && aCentavos(computo.calculado) === 0 && aCentavos(computo.yaPagado) === 0;

function leyendaDelSaldado(computo: ComputoDeFiniquitoDto): string {
  const nombre = NOMBRE_DE_LA_PRESTACION[computo.prestacion];
  return `${nombre} (período desde ${computo.periodoDePrestacion}): saldado según saldo inicial declarado al ${ddmmaaaa(computo.saldoInicialAl ?? '')}.`;
}

/** Lo que viene del saldo inicial que la empresa declaró: la constancia lo dice aparte (§26.7). */
function delSaldoInicial(computo: ComputoDeFiniquitoDto): string {
  if (computo.saldoInicialAl === null) return '';
  const partes = [
    aCentavos(computo.yaPagadoPorSaldoInicial) > 0 ? `ya pagado ${quetzales(computo.yaPagadoPorSaldoInicial)}` : null,
    aCentavos(computo.pendienteDelSaldoInicial) > 0 ? `pendiente ${quetzales(computo.pendienteDelSaldoInicial)}` : null,
    computo.diasDelSaldoInicial === null ? null : `${computo.diasDelSaldoInicial} días de vacaciones pendientes`,
    // Solo lo traen los cómputos calculados con este dato: lo ya emitido se reimprime igual, sin otra versión del texto.
    computo.diasACuentaDelSaldoInicial
      ? `${computo.diasACuentaDelSaldoInicial} días de vacaciones ya gozados por adelantado`
      : null,
  ].filter((parte) => parte !== null);
  const detalle = partes.length === 0 ? '' : `: ${partes.join(', ')}`;
  return ` Según saldo inicial declarado al ${ddmmaaaa(computo.saldoInicialAl)}${detalle}.`;
}

/** Los días de las vacaciones: derecho, gozados y pendientes de años anteriores; vacío en las demás prestaciones. */
const detalleDeVacaciones = (computo: ComputoDeFiniquitoDto): string =>
  computo.prestacion === 'vacaciones'
    ? `, derecho ${computo.diasDeDerecho ?? '0.00'} días, gozados ${computo.diasGozados ?? '0.00'}, pendientes de años anteriores ${computo.diasPendientesIniciales ?? '0.00'}`
    : '';

/** Cómo una versión del texto cuenta una prestación. */
type NotaDelComputo = (computo: ComputoDeFiniquitoDto, lineas: readonly LineaDeReciboDto[]) => string;

/** Una línea de texto por prestación: período, días, salario o promedio usado, divisor, lo ya pagado y lo que se paga. */
function notaDelComputo(computo: ComputoDeFiniquitoDto, lineas: readonly LineaDeReciboDto[]): string {
  if (estaSaldado(computo)) return leyendaDelSaldado(computo);
  const nombre = NOMBRE_DE_LA_PRESTACION[computo.prestacion];
  const periodo = computo.periodoDePrestacion === null ? '' : ` (período desde ${computo.periodoDePrestacion})`;
  if (computo.cerradoAlCorte) return `${nombre}${periodo}.${delPeriodoCerrado(computo, lineas)}`;
  const base = `${nombre}${periodo}: ${computo.diasComputados} días del ${computo.computoDesde} al ${computo.computoHasta}`;
  const salario = `${computo.metodo === 'salario_vigente' ? 'salario' : 'promedio'} ${quetzales(computo.salarioUsado)}`;
  const vacaciones = detalleDeVacaciones(computo);
  const cierre = `calculado ${quetzales(computo.calculado)}, ya pagado ${quetzales(computo.yaPagado)}${pagadoPorCondicion(computo)}, a pagar ${loAPagar(computo, lineaDelComputo(computo, lineas))}`;
  return `${base}${vacaciones}, ${salario}, divisor ${computo.divisorAnual}; ${cierre}.${delSaldoInicial(computo)}`;
}

/** La versión 3 agrega la cuenta de los días suspendidos a la línea de cada prestación. */
const notaDelComputoV3: NotaDelComputo = (computo, lineas) =>
  `${notaDelComputo(computo, lineas)}${cuentaDeLaSuspension(computo)}`;

/** La nota que la constancia pone por un aviso del recibo; `null` si ese aviso no se escribe. */
type NotaDelAviso = (aviso: AvisoDeReciboDto, recibo: ReciboImprimible) => string | null;

interface DatosDeLaConstancia {
  computos: readonly ComputoDeFiniquitoDto[];
  fechaDeFin: string;
  /** Lo que citan las versiones 1 a 3; sin ella, «la planilla ordinaria de su período». */
  ordinaria: CitaDeLaOrdinaria | null;
  /** Desde la versión 4: las planillas que de verdad le pagan el salario hasta la fecha de fin. */
  planillas?: readonly PlanillaCitada[];
  /** Los recibos de la misma persona y planilla que van después de este (PL-8f). */
  posteriores?: readonly ReciboImprimible[];
}

/** La línea de los salarios con las palabras de las versiones 1 a 3. */
function salariosEnLaOrdinaria({ fechaDeFin, ordinaria }: DatosDeLaConstancia): string {
  const numero = ordinaria === null ? '' : ` ${numeroConAnio(ordinaria.numero, ordinaria.anio, '/')}`;
  return `Los salarios, séptimos y asuetos hasta el ${fechaDeFin} se pagan en la planilla ordinaria${numero} de su período.`;
}

/** En qué cambia una versión del texto respecto de las demás. */
interface FormaDelTexto {
  notaDe: NotaDelAviso;
  conLineaDeEmbargo: boolean;
  delComputo?: NotaDelComputo;
  /** Desde la versión 4: la cuenta de cada fila, la línea de los salarios y las fechas como dd/mm/aaaa. */
  v4?: boolean;
}

/** La boleta de la constancia, sin sus notas propias. */
function boletaDe(recibo: ReciboImprimible, datos: DatosDeLaConstancia & FormaDelTexto): Boleta {
  const opciones = { mostrarAportesPatronales: false, conReparto: !datos.conLineaDeEmbargo };
  if (!datos.v4) return armarBoleta(recibo, opciones);
  return { ...armarBoleta(recibo, { ...opciones, fila: filaV4(datos.computos) }), fechasEscritas: true };
}

/** Lo que va después de las prestaciones: salarios, avisos, saldos, embargo e IGSS. */
function notasDelFinal(recibo: ReciboImprimible, datos: DatosDeLaConstancia & FormaDelTexto): string[] {
  const salarios = datos.v4
    ? dondeSePaganLosSalarios(datos.fechaDeFin, datos.planillas ?? [])
    : salariosEnLaOrdinaria(datos);
  const fecha = datos.v4 ? ddmmaaaaConBarras : ddmmaaaa;
  return [
    salarios,
    ...avisosDe(recibo, datos, false),
    ...(datos.conLineaDeEmbargo ? [] : notasDelSaldoCobradoDespues(recibo, datos.posteriores ?? [], fecha)),
    ...(datos.conLineaDeEmbargo ? [LINEA_DE_EMBARGO_V1] : []),
    ...notasDelIgssV1(recibo),
  ];
}

const avisosDe = (recibo: ReciboImprimible, { notaDe }: FormaDelTexto, destacados: boolean): string[] =>
  recibo.avisos.flatMap((aviso) =>
    AVISOS_DESTACADOS_V1.has(aviso.codigo) === destacados ? (notaDe(aviso, recibo) ?? []) : [],
  );

/**
 * Lo que dice la constancia de liquidación de un recibo de finiquito: sus ingresos y descuentos, el detalle de cada
 * prestación (período, días, salario o promedio, divisor, ya pagado) y lo que el documento no incluye. Función pura.
 * Con `conLineaDeEmbargo` (versión 1) lleva la línea fija del embargo; con `notaDe`, las palabras de cada aviso.
 */
function armarConstanciaCon(recibo: ReciboImprimible, datos: DatosDeLaConstancia & FormaDelTexto): Boleta {
  return {
    ...boletaDe(recibo, datos),
    notas: [
      ...avisosDe(recibo, datos, true),
      ...datos.computos.map((computo) => (datos.delComputo ?? notaDelComputo)(computo, recibo.lineas)),
      ...notasDelFinal(recibo, datos),
    ],
  };
}

const armarConstanciaV1 = (recibo: ReciboImprimible, datos: DatosDeLaConstancia): Boleta =>
  armarConstanciaCon(recibo, {
    ...datos,
    notaDe: ({ codigo }) => NOTA_DEL_AVISO_V1[codigo] ?? null,
    conLineaDeEmbargo: true,
  });

const armarConstanciaV2 = (recibo: ReciboImprimible, datos: DatosDeLaConstancia): Boleta =>
  armarConstanciaCon(recibo, { ...datos, notaDe: notaDelAvisoV2, conLineaDeEmbargo: false });

const armarConstanciaV3 = (recibo: ReciboImprimible, datos: DatosDeLaConstancia): Boleta =>
  armarConstanciaCon(recibo, {
    ...datos,
    notaDe: notaDelAvisoV2,
    conLineaDeEmbargo: false,
    delComputo: notaDelComputoV3,
  });

const armarConstanciaV4 = (recibo: ReciboImprimible, datos: DatosDeLaConstancia): Boleta =>
  armarConstanciaCon(recibo, {
    ...datos,
    notaDe: notaDelAvisoV2,
    conLineaDeEmbargo: false,
    delComputo: notaDelComputoV4,
    v4: true,
  });

/** Cada versión congelada del texto: su leyenda y cómo arma las notas. Una versión emitida nunca se edita. */
const VERSIONES_DEL_TEXTO: Readonly<
  Record<number, { leyenda: string; armar: (recibo: ReciboImprimible, datos: DatosDeLaConstancia) => Boleta }>
> = {
  1: { leyenda: LEYENDA_V1, armar: armarConstanciaV1 },
  2: { leyenda: LEYENDA_V1, armar: armarConstanciaV2 },
  3: { leyenda: LEYENDA_V1, armar: armarConstanciaV3 },
  4: { leyenda: LEYENDA_V1, armar: armarConstanciaV4 },
};

function versionDelTexto(version: number) {
  const texto = VERSIONES_DEL_TEXTO[version];
  if (texto === undefined) throw new Error(`No existe la versión ${version} del texto de la constancia.`);
  return texto;
}

/** La leyenda sobre la firma de esa versión del texto. */
export const leyendaDeLaVersion = (version: number): string => versionDelTexto(version).leyenda;

/** La constancia armada con el texto de la versión con que se emitió; sin versión, la vigente (en proyecto y en la primera impresión). */
export function armarConstancia(recibo: ReciboImprimible, datos: DatosDeLaConstancia & { version?: number }): Boleta {
  return versionDelTexto(datos.version ?? VERSION_ACTUAL_DEL_TEXTO).armar(recibo, datos);
}
