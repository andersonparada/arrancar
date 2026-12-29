import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { MESES, montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import { deCentavosEnteros, numeroDeTexto, parteDeTexto } from '../../dominio/calculo/dinero.js';
import { CLASE_EN_DESCANSO } from '../../dominio/datos-de-novedad.js';
import { aTexto, entre, por } from '../../dominio/calculo/fraccion.js';
import { textoDePrecio } from '../../dominio/calculo/piso-de-la-hora-extra.js';
import type { DetalleDeNovedad, LineaImprimible } from '../dto/impresion.dto.js';
import {
  cantidadEscrita,
  centavosDeLaCuenta,
  explicarGrupo,
  INCLUYE_AJUSTADO,
  sinCerosDeSobra,
  type RenglonAgrupado,
} from './explicacion-de-la-linea.js';
import type { FilaDeBoleta } from './fila-de-boleta.js';
import { ddmmaaaaConBarras } from './marcas-del-impreso.js';
import { notasDelRecargo } from './notas-del-recargo.js';

/** Una fila del detalle de lo trabajado: una novedad pagada (CT art. 27). */
export interface FilaTrabajada {
  fecha: string;
  /** Los nombres de las labores que la novedad paga; vacío si no se sabe o no es de ninguna. */
  labores: string[];
  sePagaPor: string;
  cantidad: string;
  precio: string;
  importe: string;
}

export interface LoTrabajado {
  filas: FilaTrabajada[];
  /** Que el precio de la hora extra lleva el recargo, y los días que la empresa o la lluvia cortaron. */
  notas: string[];
}

interface LineaConDetalle {
  linea: LineaImprimible;
  detalle: DetalleDeNovedad;
}

const PAGADA_APARTE = 'Se pagó aparte';

/** Lo que entra al detalle: días, horas y tareas; y el monto con que la oficina pagó aparte un día. */
const esDeLoTrabajado = ({ clase, pagadaAparte }: DetalleDeNovedad): boolean =>
  pagadaAparte || ['dias', 'horas', 'horas_ordinarias', 'unidades', CLASE_EN_DESCANSO].includes(clase);

function conDetalle(lineas: LineaImprimible[], detalle: DetalleDeNovedad[]): LineaConDetalle[] {
  const porNovedad = new Map(detalle.map((d) => [d.novedadId, d]));
  return lineas.flatMap((linea) => {
    const suyo = porNovedad.get(linea.novedadId ?? '');
    return suyo !== undefined && esDeLoTrabajado(suyo) ? [{ linea, detalle: suyo }] : [];
  });
}

const sumaDeMontos = (lineas: readonly LineaImprimible[]): string =>
  montoParaElPdf(lineas.reduce((suma, linea) => suma + aCentavos(linea.monto ?? '0'), 0));

/** `12 y 14 de enero`; si cambian de mes, `30 y 31 de diciembre y 2 de enero`. */
export function fechasEnPalabras(fechas: readonly string[]): string {
  const porMes = new Map<string, number[]>();
  for (const fecha of [...new Set(fechas)].sort()) {
    const mes = fecha.slice(0, 7);
    porMes.set(mes, [...(porMes.get(mes) ?? []), Number(fecha.slice(8))]);
  }
  const enLista = (cosas: (string | number)[]) =>
    cosas.length < 2 ? cosas.join('') : `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1)}`;
  return [...porMes].map(([mes, dias]) => `${enLista(dias)} de ${MESES[Number(mes.slice(5)) - 1]}`).join(' y ');
}

const ajustada = ({ motivoDeAjuste }: LineaImprimible): boolean => motivoDeAjuste !== null;

/** Las fechas de un complemento y, si la oficina fijó alguno a mano, que lo incluye. */
function notaDeLasFechas(grupo: LineaImprimible[]): string {
  const fechas = `(${fechasEnPalabras(grupo.map((linea) => linea.fecha!))})`;
  return grupo.some(ajustada) ? `${fechas}. ${INCLUYE_AJUSTADO}` : fechas;
}

/** La fila única de las líneas de un concepto: las de lo trabajado, o las de un complemento con sus fechas. */
function filaDelGrupo(grupo: LineaImprimible[], trabajadas: Map<string, LineaConDetalle>): FilaDeBoleta {
  const [primera] = grupo as [LineaImprimible];
  const base = { descripcion: primera.nombreDelConcepto, monto: sumaDeMontos(grupo), detalle: '' };
  if (primera.fecha !== null) return { ...base, nota: notaDeLasFechas(grupo) };
  return { ...base, ...explicarGrupo(grupo.map((linea) => renglonDe(trabajadas.get(linea.id)!))) };
}

/** Lo que la línea aporta a la cuenta de su fila: cuánto, de qué unidad, a qué precio y cuánto se pagó. */
function renglonDe(par: LineaConDetalle): RenglonAgrupado {
  const { monto } = par.linea;
  return {
    cantidad: cuantoDe(par) ?? '0',
    precio: precioDe(par),
    unidad: comoSeDice(par).sePagaPor,
    monto: aCentavos(monto ?? '0'),
    ajustado: ajustada(par.linea),
  };
}

/**
 * Los ingresos con una sola fila por concepto para lo trabajado y los complementos, en el lugar de la primera de sus
 * líneas; lo demás (condición, séptimo, montos) sale como está.
 */
export function ingresosAgrupados(
  lineas: LineaImprimible[],
  detalle: DetalleDeNovedad[],
  filaSuelta: (linea: LineaImprimible) => FilaDeBoleta,
): FilaDeBoleta[] {
  const trabajadas = new Map(
    conDetalle(lineas, detalle)
      .filter(({ detalle: { pagadaAparte } }) => !pagadaAparte)
      .map((par) => [par.linea.id, par]),
  );
  const grupos = new Map<string, LineaImprimible[]>();
  for (const linea of lineas) {
    const seAgrupa = linea.fecha !== null || trabajadas.has(linea.id);
    const llave = seAgrupa ? `concepto:${linea.conceptoId}` : linea.id;
    grupos.set(llave, [...(grupos.get(llave) ?? []), linea]);
  }
  return [...grupos].map(([llave, grupo]) =>
    llave.startsWith('concepto:') ? filaDelGrupo(grupo, trabajadas) : filaSuelta(grupo[0]!),
  );
}

/** «Corte · por caja» → «Corte»: cómo se paga ya lo dice su columna. */
const nombreDeLaLabor = (descripcion: string): string => descripcion.replace(/ · por [^·]*$/, '');

/** Las que no son una tarea ni horas; la tarea se paga por su unidad. */
const SE_PAGA_POR: Partial<Record<DetalleDeNovedad['clase'], string>> = {
  dias: 'día',
  horas_ordinarias: 'hora',
};

/** La misma regla con que el motor pone el recargo: las demás horas (nocturnas…) no son extraordinarias (CT art. 121). */
const esHoraExtra = ({ linea, detalle }: LineaConDetalle): boolean =>
  detalle.clase === CLASE_EN_DESCANSO || (detalle.clase === 'horas' && linea.naturaleza === 'salario_extraordinario');

/** El día que completa a quien va por hora nace de su misma labor por hora. */
const completaLasHoras = ({ clase, labores }: DetalleDeNovedad): boolean =>
  clase === 'dias' && labores.length > 0 && labores.every((labor) => labor.endsWith(' · por hora'));

/** Con el nombre de la labor se leería como otro trabajo: se dice qué es. */
function nombreDelComplemento({ fecha, causa }: DetalleDeNovedad): string {
  const sabado = new Date(`${fecha}T00:00:00Z`).getUTCDay() === 6;
  if (causa === 'horario_normal') return sabado ? 'Sábado de jornada completa' : 'Jornada completa';
  return sabado ? 'Complemento del sábado' : 'Complemento del día';
}

/** A destajo, el recargo se cuenta en lo producido; en lo demás, en horas. */
const unidadConRecargo = ({ producido, unidad }: DetalleDeNovedad): string =>
  producido ? (unidad ?? 'unidad') : 'hora';

/** Las horas que no son extra dicen además su concepto: la tabla no tiene otra columna que lo aclare. */
function comoSeDice(par: LineaConDetalle): Pick<FilaTrabajada, 'labores' | 'sePagaPor'> {
  const { linea, detalle } = par;
  const labores = [...new Set(detalle.labores.map(nombreDeLaLabor))];
  if (detalle.clase === CLASE_EN_DESCANSO) {
    const unidad = unidadConRecargo(detalle);
    return { labores: [...labores, linea.nombreDelConcepto], sePagaPor: `${unidad} con recargo` };
  }
  if (esHoraExtra(par)) return { labores, sePagaPor: 'hora extra' };
  if (detalle.clase === 'horas') return { labores: [...labores, linea.nombreDelConcepto], sePagaPor: 'hora' };
  if (completaLasHoras(detalle)) return { labores: [nombreDelComplemento(detalle)], sePagaPor: 'día' };
  return { labores, sePagaPor: SE_PAGA_POR[detalle.clase] ?? detalle.unidad ?? 'unidad' };
}

/** Lo que se cuenta en la fila: en un destajo con recargo, lo producido y no las horas. */
const cuantoDe = ({ linea, detalle }: LineaConDetalle): string | null => detalle.producido ?? linea.cantidad;

/**
 * El precio de la línea es el de la hora sin recargo (o ninguno, si sale del salario): el de la hora extra es lo que de
 * verdad se pagó por cada una, para que cantidad por precio dé el importe.
 */
function precioDe(par: LineaConDetalle): string {
  const { monto, cantidad, valor } = par.linea;
  // De un monto ajustado a mano no hay precio pactado que decir.
  if (ajustada(par.linea)) return '';
  if (!esHoraExtra(par) || cantidad === null) return valor === null ? '' : sinCerosDeSobra(valor);
  const porHora = entre(deCentavosEnteros(aCentavos(monto ?? '0')), numeroDeTexto(cuantoDe(par)!));
  return sinCerosDeSobra(textoDePrecio(porHora));
}

/** «2 de 6 horas» si ese día tenía horario corto y la línea es todo lo que la persona trabajó; si no, sin cifra. */
function parteEnHoras({ parte, horasDelDiaCorto }: DetalleDeNovedad, cantidad: string): string {
  const exacta = parte === null ? null : parteDeTexto(parte);
  if (!horasDelDiaCorto || exacta === null || aTexto(exacta) !== cantidad) return 'Parte del día';
  const horas = por(exacta, numeroDeTexto(horasDelDiaCorto));
  return `${enHoras(Number(horas.num) / Number(horas.den))} de ${enHoras(Number(horasDelDiaCorto))} horas`;
}

/** Una parte del día que, escrita con dos decimales, no da el importe («0.33 × 128.00») no se escribe como número. */
function cantidadDelDia({ linea, detalle }: LineaConDetalle, precio: string): string {
  const cantidad = cuantoDe({ linea, detalle })!;
  const seDejaMultiplicar =
    detalle.clase !== 'dias' || precio === '' || centavosDeLaCuenta(cantidad, precio) === aCentavos(linea.monto ?? '0');
  return seDejaMultiplicar ? cantidadEscrita(cantidad) : parteEnHoras(detalle, cantidad);
}

function filaTrabajada(par: LineaConDetalle): FilaTrabajada {
  const { linea, detalle } = par;
  const comun = { fecha: ddmmaaaaConBarras(detalle.fecha), importe: montoParaElPdf(aCentavos(linea.monto ?? '0')) };
  if (detalle.pagadaAparte) return { ...comun, labores: [PAGADA_APARTE], sePagaPor: '', cantidad: '', precio: '' };
  const precio = precioDe(par);
  const cantidad = linea.cantidad === null ? '' : cantidadDelDia(par, precio);
  return { ...comun, ...comoSeDice(par), cantidad, precio };
}

const CORTES = { lluvia: 'por lluvia', empresa: 'porque la empresa cortó el día' } as const;

function notaDelCorte(fecha: string, causa: keyof typeof CORTES | 'horario_normal', parte: number): string {
  const dia = ddmmaaaaConBarras(fecha);
  if (causa === 'horario_normal') return `${dia}: Sábado de jornada normal: cuenta el día completo.`;
  return `${dia}: ${parte === 0.5 ? 'Medio día' : 'Día incompleto'} pagado completo ${CORTES[causa]}.`;
}

const enHoras = (horas: number) => `${Math.round(horas * 100) / 100}`;

/** La nota de un día con horario corto: quién hizo sus horas y quién se fue antes. Nula si no le toca ninguna. */
function notaDelDiaCorto({ fecha, causa, parte, horasDelDiaCorto }: DetalleDeNovedad): string | null {
  const horas = Number(horasDelDiaCorto);
  const dia = ddmmaaaaConBarras(fecha);
  if (causa === 'horario_normal') return `${dia}: Jornada normal de ${enHoras(horas)} horas: cuenta el día completo.`;
  if (causa !== 'acordado') return null;
  return `${dia}: Trabajó ${enHoras(Number(parte) * horas)} de las ${enHoras(horas)} horas de ese día.`;
}

function notaDeLaFecha(detalle: DetalleDeNovedad): string | null {
  const { fecha, causa, parte, horasDelDiaCorto } = detalle;
  const corto = horasDelDiaCorto ? notaDelDiaCorto(detalle) : null;
  if (corto) return corto;
  if (causa === null || causa === 'acordado' || parte === null || Number(parte) >= 1) return null;
  return notaDelCorte(fecha, causa, Number(parte));
}

/** Una nota por fecha cortada por la lluvia o por la empresa, o de jornada normal corta. */
function notasDeLosCortes(detalle: readonly DetalleDeNovedad[]): string[] {
  const notas = new Map<string, string>();
  for (const uno of detalle) {
    const nota = notaDeLaFecha(uno);
    if (nota) notas.set(uno.fecha, nota);
  }
  return [...notas].sort().map(([, nota]) => nota);
}

const notasDeLosAjustes = (pares: readonly LineaConDetalle[]): string[] => [
  ...new Set(
    pares
      .filter(({ linea }) => ajustada(linea))
      .map(({ detalle }) => `${ddmmaaaaConBarras(detalle.fecha)}: monto ajustado por la empresa.`),
  ),
];

/** «Detalle de lo trabajado»: una fila por novedad pagada, por fecha, y los días cortados. */
export function loTrabajado(lineas: LineaImprimible[], detalle: DetalleDeNovedad[]): LoTrabajado | undefined {
  const pares = conDetalle(lineas, detalle).sort((a, b) => a.detalle.fecha.localeCompare(b.detalle.fecha));
  if (pares.length === 0) return undefined;
  const notas = [
    ...notasDelRecargo(pares.filter((par) => esHoraExtra(par) && !ajustada(par.linea)).map((par) => par.detalle)),
    ...notasDeLosAjustes(pares),
    ...notasDeLosCortes(pares.map((par) => par.detalle)),
  ];
  return { filas: pares.map(filaTrabajada), notas };
}
