/** Las siembras: los jornales de antes de Planilla, lo cosechado y el costo de M-1 y S-1. */
import { diaDeLaSemana } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { FIESTAS_DE_LA_FINCA, habil } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { sumar, type Diferencias } from '../comparar.js';
import { jornalesDe } from './cifras-de-temporada.js';
import { COSECHA_DE_MAIZ } from './datos.js';
import type { PlanDeLaFinca } from './plan.js';
import { TONELADAS_DE_S1 } from './s1.js';
import { cortesDe } from './ventas-plan.js';

/** El costo de cada siembra cerrada o cortada (punto 18); el redondeo por labor mueve unos centavos. */
const COSTOS = { 'M-1': 6_880_628, 'S-1': 1_956_674 } as const;
const REDONDEO = 100;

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

async function comprobarCostos(duena: ClienteDeDemo, d: Diferencias): Promise<void> {
  const ciclos = await duena.get<{ id: string; codigo: string }[]>('/api/cultivos/ciclos');
  for (const [codigo, esperado] of Object.entries(COSTOS)) {
    const id = ciclos.find((ciclo) => ciclo.codigo === codigo)!.id;
    const { costoReal, filas } = await duena.get<Costos>(`/api/cultivos/ciclos/${id}/costos`);
    const de = (...origenes: string[]) =>
      sumar(filas.filter(({ origen }) => origenes.includes(origen)).map(({ monto }) => monto));
    const costo = aCentavos(costoReal);
    d.monto(`costo de ${codigo} contra labores, insumos y facturas`, costo, de('jornales', 'insumos', 'asignacion'));
    d.exigir(`el costo de ${codigo} es ${costoReal}`, Math.abs(costo - esperado) <= REDONDEO);
    d.monto(`costo de ${codigo} que llegó a lo cosechado`, -de('cosecha'), costo);
  }
}

export async function comprobarCampo(duena: ClienteDeDemo, plan: PlanDeLaFinca, d: Diferencias): Promise<void> {
  await comprobarJornales(duena, plan, d);
  await comprobarCosechas(duena, plan, d);
  await comprobarCostos(duena, d);
}
