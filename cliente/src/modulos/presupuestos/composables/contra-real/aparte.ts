import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { aCentavos, sumar } from '../presupuestos/montos';
import type { ContraReal } from '../../servicios/contra-real.api';
import type { Periodo } from './como-va';
import { notasDelMes, notasDeSinRubro } from './notas-de-como-va';
import { PALABRAS } from './textos-de-como-va';

const PALABRAS_DEL_COSTO = { ...PALABRAS.gasto, hecho: 'Costo' };

/** Lo que se ve debajo y no resta presupuesto: costo de lo vendido y siembras. */
export interface Aparte {
  clave: string;
  titulo: string;
  explicacion: string;
  total: string;
  partes: string[];
  /** Montos que no están en el total, o no solo en él: ajustes, apertura y lo pendiente. */
  notas: string[];
}

function costoDeLoVendido({ costoDeLoVendido: costo }: ContraReal, periodo: Periodo): Aparte[] {
  if (!costo) return [];
  const mes = costo.porMes.find((m) => m.mes === periodo);
  const total = periodo === 'todo' ? costo.real : mes?.real;
  return [
    {
      clave: 'costo',
      titulo: 'Costo de lo vendido',
      explicacion: 'Lo que costó la mercadería que ya se vendió. No resta presupuesto.',
      total: total ?? '0.00',
      partes: periodo === 'todo' ? costo.detalle.map((d) => `${d.nombre}: ${formatearMonto(d.monto)}`) : [],
      notas: periodo === 'todo' ? notasDeSinRubro(costo, PALABRAS_DEL_COSTO) : notasDelMes([costo]),
    },
  ];
}

function siembras({ siembras: s }: ContraReal, periodo: Periodo): Aparte[] {
  if (!s) return [];
  const clases = [
    ['Insumos', s.insumos],
    ['Mano de obra', s.manoDeObra],
    ['Otros', s.otros],
  ] as const;
  const total =
    periodo === 'todo' ? sumar(clases.map(([, monto]) => monto)) : s.porMes.find((m) => m.mes === periodo)?.monto;
  return [
    {
      clave: 'siembras',
      titulo: 'Siembras',
      explicacion: 'Lo que ya se cargó a las siembras. Va aparte: no resta presupuesto.',
      total: total ?? '0.00',
      partes: periodo === 'todo' ? clases.map(([nombre, monto]) => `${nombre}: ${formatearMonto(monto)}`) : [],
      notas: [],
    },
  ];
}

export const loAparte = (reporte: ContraReal, periodo: Periodo): Aparte[] =>
  [...costoDeLoVendido(reporte, periodo), ...siembras(reporte, periodo)].filter(
    (a) => aCentavos(a.total) !== 0 || a.notas.length > 0,
  );
