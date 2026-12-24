/** Las tablas de las siembras: su costo, cuándo se echa cada insumo, a qué rubro va cada labor y los cortes. */
import { describe, expect, it } from 'vitest';
import { LISTAS_DE_LABORES } from '../../modulos/cultivos/dominio/labores-sugeridas.js';
import { calendarioDeLaDemo } from '../calendario.js';
import { comprasDeLaFinca, renglonesDe, totalDe, type CompraDeInsumosDeLaFinca } from './compras-de-la-finca.js';
import { costoDeSiembra } from './costo-esperado.js';
import { LABORES_DE_TEMPORADA, LUNES_DE_LA_TEMPORADA, TIPOS_DE_LABOR_PROPIOS } from './datos.js';
import { planDeLaFinca } from './plan.js';
import { cortesDe } from './ventas-plan.js';

const aplicacionesDe = (numero: string): [fecha: string, codigo: string, rubro: string][] =>
  (comprasDeLaFinca().find((compra) => compra.numero === numero) as CompraDeInsumosDeLaFinca).aplicaciones.flatMap(
    ({ fecha, rubro, renglones }) => renglones.map(([codigo]) => [fecha, codigo, rubro] as [string, string, string]),
  );

describe('las siembras de la finca', () => {
  it('cuestan M-1 68,806.24 y S-1 19,566.72, labor por labor', () => {
    expect(costoDeSiembra('M-1')).toBe(6_880_624);
    expect(costoDeSiembra('S-1')).toBe(1_956_672);
  });

  it('partir las aplicaciones no cambia lo que se compra', () => {
    const totales = new Map(comprasDeLaFinca().map((compra) => [compra.numero, totalDe(compra)]));
    expect(totales.get('M1-1')).toBe(1_900_000);
    expect(totales.get('S1-1')).toBe(712_500);
  });

  it('echan el abono y el insecticida cuando tocan, no el día de la siembra', () => {
    expect(aplicacionesDe('M1-1')).toEqual([
      ['2026-06-08', 'SEM', 'Siembra'],
      ['2026-06-08', 'HER', 'Labores culturales'],
      ['2026-06-20', 'F15', 'Fertilización'],
      ['2026-07-11', 'URE', 'Fertilización'],
      ['2026-07-18', 'INS', 'Control fitosanitario'],
      ['2026-08-15', 'INS', 'Control fitosanitario'],
    ]);
    const despues = aplicacionesDe('S1-1').filter(([, codigo]) => ['F15', 'URE', 'INS'].includes(codigo));
    expect(despues.map(([fecha]) => fecha)).toEqual(['2026-08-01', '2026-08-01', '2026-08-01']);
  });

  it('dan producto a cada fumigación de M-1, sin cambiar lo que dice la factura', () => {
    const fumigaciones = aplicacionesDe('M1-1').filter(([, codigo]) => codigo === 'INS');
    const semanas = LABORES_DE_TEMPORADA.filter(([, lote, tipo]) => lote === 'M-1' && tipo === 'Fumigación');
    expect(fumigaciones).toHaveLength(semanas.length);
    const m1 = comprasDeLaFinca().find((compra) => compra.numero === 'M1-1') as CompraDeInsumosDeLaFinca;
    expect(renglonesDe(m1).filter(([codigo]) => codigo === 'INS')).toEqual([['INS', 8, 12_000]]);
  });

  it('llevan el fungicida de la papaya al control fitosanitario', () => {
    expect(aplicacionesDe('P-2026-06').map(([, codigo, rubro]) => [codigo, rubro])).toEqual([
      ['FPA', 'Fertilización'],
      ['FUN', 'Control fitosanitario'],
    ]);
  });

  it('ponen cada labor propia en el rubro que sugiere Cultivos', () => {
    const sugeridas = new Map(LISTAS_DE_LABORES.flatMap(({ labores }) => labores).map((l) => [l.nombre, l.rubro]));
    const otroNombre: Record<string, string> = { Deshije: 'Deshije de tabaco', 'Corte de papaya': 'Corte' };
    for (const [nombre, rubro] of TIPOS_DE_LABOR_PROPIOS) {
      expect([nombre, rubro]).toEqual([nombre, sugeridas.get(otroNombre[nombre] ?? nombre)]);
    }
  });

  it('dan a cada jornal de corte de papaya al menos 10 cajas', () => {
    const lunes = Date.parse(LUNES_DE_LA_TEMPORADA);
    const cortes = cortesDe(planDeLaFinca(calendarioDeLaDemo('2027-01-04', '2027-01-04')));
    for (const { fecha, cajas } of cortes) {
      const semana = Math.floor((Date.parse(fecha) - lunes) / (7 * 86_400_000));
      const jornales = LABORES_DE_TEMPORADA.filter(([s, , tipo]) => s === semana && tipo === 'Corte').reduce(
        (suma, [, , , n]) => suma + n,
        0,
      );
      if (jornales > 0) expect(cajas / jornales).toBeGreaterThanOrEqual(10);
    }
  });
});
