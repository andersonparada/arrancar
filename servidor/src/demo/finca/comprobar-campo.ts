/** Las siembras: los jornales de antes de Planilla, lo cosechado y el costo de M-1 y S-1. */
import { diaDeLaSemana } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { FIESTAS_DE_LA_FINCA, habil } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { sumar, type Diferencias } from '../comparar.js';
import { jornalesDe } from './cifras-de-temporada.js';
import { costoDeSiembra } from './costo-esperado.js';
import { ventasDeLaFinca } from './historia.js';
import { COSECHA_DE_MAIZ, TONELADAS_DE_S1 } from './datos.js';
import type { PlanDeLaFinca } from './plan.js';
import { cortesDe } from './ventas-plan.js';

interface Labor {
  fecha: string;
  jornales: string;
  origenDeJornales: string;
}

interface Cosecha {
  fecha: string;
  cicloCodigo: string;
  renglones: { cantidad: string }[];
}

/** Ni domingo ni asueto ni fiesta de la finca. */
const esHabil = (fecha: string): boolean => diaDeLaSemana(fecha) !== 0 && habil(fecha, FIESTAS_DE_LA_FINCA) === fecha;

async function comprobarJornales(duena: ClienteDeDemo, plan: PlanDeLaFinca, d: Diferencias): Promise<void> {
  const labores = await duena.get<Labor[]>('/api/cultivos/labores');
  const desde = plan.calendario.origenDesde;
  const antes = labores.filter(({ fecha }) => fecha < desde);
  const jornales = antes.reduce((suma, labor) => suma + Number(labor.jornales), 0);
  d.exigir(`hay ${jornales} jornales antes de Planilla y no ${jornalesDe()}`, jornales === jornalesDe());
  d.exigir(
    'hay jornales en domingo o en asueto',
    antes.every(({ fecha }) => esHabil(fecha)),
  );
  const aMano = labores.filter((labor) => labor.fecha >= desde && labor.origenDeJornales !== 'planilla');
  d.exigir(
    `hay labores anotadas en Cultivos desde el ${desde}`,
    aMano.every(({ jornales: j }) => Number(j) === 0),
  );
}

async function comprobarCosechas(duena: ClienteDeDemo, plan: PlanDeLaFinca, d: Diferencias): Promise<void> {
  const cosechas = await duena.get<Cosecha[]>('/api/cultivos/cosechas');
  const cantidadDe = (ciclo: string) =>
    cosechas
      .filter(({ cicloCodigo }) => cicloCodigo === ciclo)
      .flatMap(({ renglones }) => renglones)
      .reduce((suma, { cantidad }) => suma + Number(cantidad), 0);
  const cajas = cortesDe(plan).reduce((suma, corte) => suma + corte.cajas, 0);
  d.exigir(`se cortaron ${cantidadDe('P-1')} cajas y no ${cajas}`, cantidadDe('P-1') === cajas);
  d.exigir(`se cosecharon ${cantidadDe('M-1')} qq de maíz`, cantidadDe('M-1') === COSECHA_DE_MAIZ.quintales);
  d.exigir(`se cosecharon ${cantidadDe('S-1')} t para silo`, cantidadDe('S-1') === TONELADAS_DE_S1);
  const cortes = cosechas.filter(({ cicloCodigo }) => cicloCodigo === 'P-1');
  d.exigir(
    'hay cortes en domingo o en asueto',
    cortes.every(({ fecha }) => esHabil(fecha)),
  );
}

interface Costos {
  costoReal: string;
  filas: { origen: string; monto: string }[];
}

/** Las siembras ya cosechadas y vendidas enteras, con el producto que dieron. */
const SIEMBRAS_VENDIDAS = [
  ['M-1', 'MAIZ'],
  ['S-1', 'SILO'],
] as const;

async function comprobarCostos(duena: ClienteDeDemo, d: Diferencias): Promise<void> {
  const ciclos = await duena.get<{ id: string; codigo: string }[]>('/api/cultivos/ciclos');
  for (const [codigo] of SIEMBRAS_VENDIDAS) {
    const id = ciclos.find((ciclo) => ciclo.codigo === codigo)!.id;
    const { costoReal, filas } = await duena.get<Costos>(`/api/cultivos/ciclos/${id}/costos`);
    const de = (...origenes: string[]) =>
      sumar(filas.filter(({ origen }) => origenes.includes(origen)).map(({ monto }) => monto));
    const costo = aCentavos(costoReal);
    d.monto(`costo de ${codigo} contra labores, insumos y facturas`, costo, de('jornales', 'insumos', 'asignacion'));
    d.monto(`costo de ${codigo} contra las tablas`, costo, costoDeSiembra(codigo));
    d.monto(`costo de ${codigo} que llegó a lo cosechado`, -de('cosecha'), costo);
  }
}

interface Rentabilidad {
  filas: Record<'ciclo' | 'ingresos' | 'costoVendido' | 'ajusteVendido' | 'deterioroVendido' | 'margen', string>[];
  secciones: { clave: string; filas: { concepto?: string }[] }[];
}

/** La cifra del guion: lo que se ve en Rentabilidad es la venta, el costo y lo que quedó. */
async function comprobarGanancia(duena: ClienteDeDemo, plan: PlanDeLaFinca, d: Diferencias): Promise<void> {
  const periodo = `desde=${plan.inicio}&hasta=${plan.dia}`;
  const { filas, secciones } = await duena.get<Rentabilidad>(`/api/cultivos/reportes/rentabilidad?${periodo}`);
  const sueltas = secciones.find(({ clave }) => clave === 'sin-asignar')?.filas ?? [];
  const conceptos = [...new Set(sueltas.map(({ concepto }) => concepto))].join(', ');
  d.exigir(`Rentabilidad tiene líneas sin asignar (${conceptos})`, sueltas.length === 0);
  for (const [codigo, producto] of SIEMBRAS_VENDIDAS) {
    const fila = filas.find(({ ciclo }) => ciclo === codigo);
    const de = (clave: keyof Rentabilidad['filas'][number]) => aCentavos(fila?.[clave] ?? '0');
    const venta = ventasDeLaFinca(plan)
      .filter((una) => una.codigo === producto)
      .reduce((suma, { total }) => suma + total, 0);
    const costo = costoDeSiembra(codigo);
    d.monto(`ingreso de ${codigo} en Rentabilidad`, de('ingresos'), venta);
    const vendido = de('costoVendido') + de('ajusteVendido') + de('deterioroVendido');
    d.monto(`costo de lo vendido de ${codigo} en Rentabilidad`, vendido, costo);
    d.monto(`ganancia de ${codigo} en Rentabilidad`, de('margen'), venta - costo);
  }
}

export async function comprobarCampo(duena: ClienteDeDemo, plan: PlanDeLaFinca, d: Diferencias): Promise<void> {
  await comprobarJornales(duena, plan, d);
  await comprobarCosechas(duena, plan, d);
  await comprobarCostos(duena, d);
  await comprobarGanancia(duena, plan, d);
}
