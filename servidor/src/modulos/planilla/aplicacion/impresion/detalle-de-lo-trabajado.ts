import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { MESES, montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import { deCentavosEnteros, numeroDeTexto } from '../../dominio/calculo/dinero.js';
import { entre } from '../../dominio/calculo/fraccion.js';
import { textoDePrecio } from '../../dominio/calculo/piso-de-la-hora-extra.js';
import type { DetalleDeNovedad, LineaImprimible } from '../dto/impresion.dto.js';
import { filaDe, sinCerosDeSobra, type FilaDeBoleta } from './fila-de-boleta.js';
import { ddmmaaaa } from './marcas-del-impreso.js';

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
  pagadaAparte || ['dias', 'horas', 'horas_ordinarias', 'unidades'].includes(clase);

function conDetalle(lineas: LineaImprimible[], detalle: DetalleDeNovedad[]): LineaConDetalle[] {
  const porNovedad = new Map(detalle.map((d) => [d.novedadId, d]));
  return lineas.flatMap((linea) => {
    const suyo = porNovedad.get(linea.novedadId ?? '');
    return suyo !== undefined && esDeLoTrabajado(suyo) ? [{ linea, detalle: suyo }] : [];
  });
}

const enPlural = (cuantos: number, uno: string): string =>
  `${sinCerosDeSobra(cuantos.toFixed(2)).replace(/\.00$/, '')} ${uno}${cuantos === 1 ? '' : 's'}`;

const sumaDeCantidades = (lineas: readonly LineaConDetalle[]): number =>
  lineas.reduce((suma, { linea }) => suma + Math.round(Number(linea.cantidad ?? 0) * 100), 0) / 100;

/** Cuánto junta un grupo: los días o las horas sumadas; del destajo, en cuántos días se hizo. */
function cuantoJunta(grupo: readonly LineaConDetalle[]): string {
  const { clase } = grupo[0]!.detalle;
  if (clase === 'unidades') return enPlural(new Set(grupo.map(({ detalle }) => detalle.fecha)).size, 'día');
  return enPlural(sumaDeCantidades(grupo), clase === 'dias' ? 'día' : 'hora');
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

/** La fila única de las líneas de un concepto: las de lo trabajado, o las de un complemento con sus fechas. */
function filaDelGrupo(grupo: LineaImprimible[], trabajadas: Map<string, LineaConDetalle>): FilaDeBoleta {
  const [primera] = grupo as [LineaImprimible];
  const base = { descripcion: primera.nombreDelConcepto, monto: sumaDeMontos(grupo), detalle: '' };
  if (primera.fecha !== null) return { ...base, nota: `(${fechasEnPalabras(grupo.map((l) => l.fecha!))})` };
  return { ...base, detalle: cuantoJunta(grupo.map((linea) => trabajadas.get(linea.id)!)) };
}

/**
 * Los ingresos con una sola fila por concepto para lo trabajado y los complementos, en el lugar de la primera de sus
 * líneas; lo demás (condición, séptimo, montos) sale como está.
 */
export function ingresosAgrupados(lineas: LineaImprimible[], detalle: DetalleDeNovedad[]): FilaDeBoleta[] {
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
    llave.startsWith('concepto:') ? filaDelGrupo(grupo, trabajadas) : filaDe(grupo[0]!),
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
  detalle.clase === 'horas' && linea.naturaleza === 'salario_extraordinario';

/** Las horas que no son extra dicen además su concepto: la tabla no tiene otra columna que lo aclare. */
function comoSeDice(par: LineaConDetalle): Pick<FilaTrabajada, 'labores' | 'sePagaPor'> {
  const { linea, detalle } = par;
  const labores = [...new Set(detalle.labores.map(nombreDeLaLabor))];
  if (esHoraExtra(par)) return { labores, sePagaPor: 'hora extra' };
  if (detalle.clase === 'horas') return { labores: [...labores, linea.nombreDelConcepto], sePagaPor: 'hora' };
  return { labores, sePagaPor: SE_PAGA_POR[detalle.clase] ?? detalle.unidad ?? 'unidad' };
}

/**
 * El precio de la línea es el de la hora sin recargo (o ninguno, si sale del salario): el de la hora extra es lo que de
 * verdad se pagó por cada una, para que cantidad por precio dé el importe.
 */
function precioDe(par: LineaConDetalle): string {
  const { monto, cantidad, valor } = par.linea;
  if (!esHoraExtra(par) || cantidad === null) return valor === null ? '' : sinCerosDeSobra(valor);
  const porHora = entre(deCentavosEnteros(aCentavos(monto ?? '0')), numeroDeTexto(cantidad));
  return sinCerosDeSobra(textoDePrecio(porHora));
}

function filaTrabajada(par: LineaConDetalle): FilaTrabajada {
  const { linea, detalle } = par;
  const comun = { fecha: ddmmaaaa(detalle.fecha), importe: montoParaElPdf(aCentavos(linea.monto ?? '0')) };
  if (detalle.pagadaAparte) return { ...comun, labores: [PAGADA_APARTE], sePagaPor: '', cantidad: '', precio: '' };
  const cantidad = linea.cantidad === null ? '' : sinCerosDeSobra(linea.cantidad).replace(/\.00$/, '');
  return { ...comun, ...comoSeDice(par), cantidad, precio: precioDe(par) };
}

const CON_RECARGO = 'El precio de la hora extra ya incluye su recargo.';

const CORTES = { lluvia: 'por lluvia', empresa: 'porque la empresa cortó el día' } as const;

/** Una nota por fecha cortada por la lluvia o por la empresa. */
function notasDeLosCortes(detalle: readonly DetalleDeNovedad[]): string[] {
  const notas = new Map<string, string>();
  for (const { fecha, causa, parte } of detalle) {
    if (causa === null || causa === 'acordado' || parte === null || Number(parte) >= 1) continue;
    const cuanto = Number(parte) === 0.5 ? 'Medio día' : 'Día incompleto';
    notas.set(fecha, `${ddmmaaaa(fecha)}: ${cuanto} pagado completo ${CORTES[causa]}.`);
  }
  return [...notas].sort().map(([, nota]) => nota);
}

/** «Detalle de lo trabajado»: una fila por novedad pagada, por fecha, y los días cortados. */
export function loTrabajado(lineas: LineaImprimible[], detalle: DetalleDeNovedad[]): LoTrabajado | undefined {
  const pares = conDetalle(lineas, detalle).sort((a, b) => a.detalle.fecha.localeCompare(b.detalle.fecha));
  if (pares.length === 0) return undefined;
  const notas = [
    ...(pares.some(esHoraExtra) ? [CON_RECARGO] : []),
    ...notasDeLosCortes(pares.map((par) => par.detalle)),
  ];
  return { filas: pares.map(filaTrabajada), notas };
}
