import { numeroConAnio } from '../../../core/compartido/dominio/numero-con-anio.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { fechaParaElPdf, montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';
import type { DetalleDeNovedad, LineaImprimible, ReciboImprimible } from '../dto/impresion.dto.js';
import { prestacionEnLaBoleta, type PrestacionEnLaBoleta } from './boleta-de-prestacion.js';
import { ingresosAgrupados, loTrabajado, type LoTrabajado } from './detalle-de-lo-trabajado.js';
import { filaDe, filaDelRecibo, sinCerosDeSobra, type FilaDeBoleta } from './fila-de-boleta.js';

export type { FilaDeBoleta };

/** Lo que dice un recibo al trabajador, ya con el texto y los montos como se imprimen. */
export interface Boleta {
  numero: string;
  trabajador: { nombre: string; codigo: string; puesto: string };
  diasPagados: string;
  /** En un recibo de vacaciones, los días del goce: el período de la planilla solo dice cuándo empiezan. */
  periodo?: { desde: string; hasta: string };
  /** El día de la entrega de un recibo ya pagado: es el que se imprime para firmar. */
  pagadoEl?: string;
  ingresos: FilaDeBoleta[];
  descuentos: FilaDeBoleta[];
  /** Solo si la empresa decide mostrar lo que ella paga además del sueldo. */
  aportes: FilaDeBoleta[];
  devengado: string;
  totalDeDescuentos: string;
  neto: string;
  notas: string[];
  /** El detalle por fecha y labor que va bajo los ingresos; sin él, no se dibuja. */
  trabajado?: LoTrabajado;
  /** El encabezado lleva las fechas y el NIT escritos como en el recibo (la constancia desde la versión 4). */
  fechasEscritas?: boolean;
  /** En un recibo de Bono 14 o aguinaldo: su título, el período que paga y cómo se calculó. */
  prestacion?: PrestacionEnLaBoleta;
}

export interface OpcionesDeBoleta {
  mostrarAportesPatronales: boolean;
  /** Bajo un embargo que tomó de más de una fuente del finiquito, una fila «de ellos» con lo de cada fuente (versión 2). */
  conReparto?: boolean;
  /** Con él, las líneas de un mismo concepto se agrupan y sale «Detalle de lo trabajado» (solo el recibo de pago). */
  detalle?: DetalleDeNovedad[];
  /** Cómo se escribe cada fila, si no es como de costumbre. */
  fila?: (linea: LineaImprimible) => FilaDeBoleta;
  /** Los cómputos de la planilla, si es de Bono 14 o aguinaldo. */
  computos?: readonly ComputoDeFiniquitoDto[] | undefined;
}

const SIN_CUOTA_POR_NO_AFILIADO = 'Trabajador no afiliado al IGSS: no se descontó la cuota laboral.';
const SIN_CUOTA_POR_EMPRESA = 'La empresa no cotizó al IGSS en este período: no se descontó la cuota laboral.';

/** Las líneas de un tipo que se imprimen y valen algo; las provisiones nunca se muestran al trabajador. */
const lineasDe = (recibo: ReciboImprimible, tipo: LineaImprimible['tipo']): LineaImprimible[] =>
  recibo.lineas.filter((linea) => linea.tipo === tipo && linea.imprimir && aCentavos(linea.monto ?? '0') !== 0);

type FilaDeLaLinea = (linea: LineaImprimible) => FilaDeBoleta;

/** Solo el recibo de pago (el que trae el detalle) explica sus cuentas; la constancia conserva su texto. */
function filaSegun(recibo: ReciboImprimible, { detalle, fila }: OpcionesDeBoleta): FilaDeLaLinea {
  if (fila !== undefined) return fila;
  return detalle === undefined ? filaDe : (linea) => filaDelRecibo(linea, recibo.horasSemanales ?? null);
}

function filasDe(lineas: LineaImprimible[], fila: FilaDeLaLinea, conReparto = false): FilaDeBoleta[] {
  return lineas.flatMap((linea) => [fila(linea), ...(conReparto ? filaDelReparto(linea) : [])]);
}

/** Los ingresos de la boleta: con el detalle a mano, agrupados por concepto y con lo trabajado aparte. */
function ingresosDe(
  lineas: LineaImprimible[],
  fila: FilaDeLaLinea,
  detalle?: DetalleDeNovedad[],
): Pick<Boleta, 'ingresos' | 'trabajado'> {
  if (detalle === undefined) return { ingresos: filasDe(lineas, fila) };
  return { ingresos: ingresosAgrupados(lineas, detalle, fila), trabajado: loTrabajado(lineas, detalle) };
}

const FUENTES_DEL_REPARTO = [
  ['salarial', 'del salario'],
  ['indemnizacion', 'de la indemnización'],
  ['aguinaldo', 'del aguinaldo'],
  ['bono14', 'del Bono 14'],
] as const;

/** «de ellos: de la indemnización Q x; del salario Q y», solo si el embargo tomó de más de una fuente. */
function filaDelReparto({ repartoPorFuente }: LineaImprimible): FilaDeBoleta[] {
  if (repartoPorFuente === null || repartoPorFuente === undefined) return [];
  const tomadas = FUENTES_DEL_REPARTO.filter(([fuente]) => aCentavos(repartoPorFuente[fuente]) > 0);
  if (tomadas.length < 2) return [];
  const partes = tomadas.map(
    ([fuente, nombre]) => `${nombre} Q ${montoParaElPdf(aCentavos(repartoPorFuente[fuente]))}`,
  );
  return [{ descripcion: `de ellos: ${partes.join('; ')}`, detalle: '', monto: '' }];
}

function notasDelIgss(recibo: ReciboImprimible): string[] {
  if (!recibo.afiliadoIgss) return [SIN_CUOTA_POR_NO_AFILIADO];
  return recibo.cotizaIgss ? [] : [SIN_CUOTA_POR_EMPRESA];
}

const montoDe = (cifra: string | null): string => montoParaElPdf(aCentavos(cifra ?? '0'));

/** Desde el primer día del goce que paga el recibo hasta el último. Un finiquito con un complemento guarda el suyo. */
function periodoDelGoce({ lineas, periodoDesde }: ReciboImprimible): Pick<Boleta, 'periodo'> {
  const suyo = ({ cantidad, goce }: LineaImprimible) => cantidad !== null || goce?.primerDia === periodoDesde;
  const goce = lineas.find((linea) => linea.goce && suyo(linea))?.goce;
  return goce ? { periodo: { desde: goce.primerDia, hasta: goce.ultimoDia } } : {};
}

/** El renglón de cada semana cuyo séptimo quitó una falta; sin monto, que no todos ven. */
const notasDeFaltas = ({ avisos }: ReciboImprimible): string[] =>
  avisos.flatMap(({ codigo, detalle }) =>
    codigo === 'septimo_perdido_por_falta' && detalle
      ? [`Falta sin justificar del ${fechaParaElPdf(detalle)}: no se paga el séptimo.`]
      : [],
  );

/** Arma lo que se imprime de un recibo; es función pura. */
export function armarBoleta(recibo: ReciboImprimible, opciones: OpcionesDeBoleta): Boleta {
  const fila = filaSegun(recibo, opciones);
  const prestacion = prestacionEnLaBoleta(recibo, opciones.computos ?? []);
  return {
    numero: numeroConAnio(recibo.numero, recibo.anio),
    trabajador: {
      nombre: recibo.nombreDelTrabajador,
      codigo: recibo.codigoDelTrabajador,
      puesto: recibo.nombreDelPuesto,
    },
    diasPagados: sinCerosDeSobra(recibo.diasPagados),
    ...periodoDelGoce(recibo),
    ...(recibo.pagadoEl ? { pagadoEl: recibo.pagadoEl } : {}),
    ...ingresosDe(lineasDe(recibo, 'ingreso'), fila, opciones.detalle),
    descuentos: filasDe(lineasDe(recibo, 'descuento'), fila, opciones.conReparto),
    aportes: opciones.mostrarAportesPatronales ? filasDe(lineasDe(recibo, 'aporte_patronal'), fila) : [],
    devengado: montoDe(recibo.devengado),
    totalDeDescuentos: montoDe(recibo.descuentos),
    neto: montoDe(recibo.neto),
    // Una prestación anual no paga días ni lleva cuota del IGSS: no hay nada que explicar de ella.
    notas: prestacion ? [] : [...notasDelIgss(recibo), ...notasDeFaltas(recibo)],
    ...(prestacion && { prestacion }),
  };
}

/** Qué fecha se imprime: la de la entrega; sin pagar aún, la prevista, dicha como prevista. */
export function fechaDelRecibo(boleta: Pick<Boleta, 'pagadoEl'>, prevista: string): { rotulo: string; fecha: string } {
  return boleta.pagadoEl
    ? { rotulo: 'Fecha de pago', fecha: boleta.pagadoEl }
    : { rotulo: 'Pago previsto', fecha: prevista };
}
