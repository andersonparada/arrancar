import { describe, expect, it } from 'vitest';
import type { ConceptoDeCalculo } from '../entrada.js';
import { conceptoDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import { pisoDelFiniquito, type DatosDelPiso } from './piso-del-finiquito.js';

const MINIMO = 10_000;

/** Un concepto de salario ordinario con esa forma de cálculo, y la línea que lo paga con esa cantidad. */
function salario(forma: ConceptoDeCalculo['formaDeCalculo'], cantidad: string | null) {
  const concepto = conceptoDe('jornal', { id: `salario-${forma}`, formaDeCalculo: forma });
  return { concepto, linea: lineaDe(concepto, { monto: 100_000, origen: 'novedad', cantidad }) };
}

function datosDe(conceptos: ConceptoDeCalculo[], cambios: Partial<DatosDelPiso> = {}): DatosDelPiso {
  return { minimoDiario: MINIMO, conceptoPorId: new Map(conceptos.map((c) => [c.id, c])), ...cambios };
}

function pisoDe(
  forma: ConceptoDeCalculo['formaDeCalculo'],
  cantidad: string | null,
  cambios: Partial<DatosDelPiso> = {},
) {
  const { concepto, linea } = salario(forma, cantidad);
  return pisoDelFiniquito([linea], datosDe([concepto], cambios));
}

describe('finiquito: el piso de total_con_piso se mide en días según la unidad de cada línea', () => {
  const vacaciones = (cantidad: string | null) =>
    lineaDe(conceptoDe('vacaciones_compensadas'), { monto: 1, origen: 'sistema', cantidad });

  it('las vacaciones van en días: el mínimo diario por los días compensados', () => {
    expect(pisoDelFiniquito([vacaciones('7.50')], datosDe([]))).toMatchObject({ monto: 75_000, desconocido: false });
  });

  it('sin mínimo o sin días es cero', () => {
    expect(pisoDelFiniquito([vacaciones('7.50')], datosDe([], { minimoDiario: null })).monto).toBe(0);
    expect(pisoDelFiniquito([vacaciones(null)], datosDe([])).monto).toBe(0);
  });

  it('por día cuenta su cantidad', () => {
    expect(pisoDe('por_dia', '5.00').monto).toBe(50_000);
  });

  it('16 horas de jornada diurna son 2 días', () => {
    expect(pisoDe('por_hora', '16.00', { jornada: 'diurna' })).toMatchObject({ monto: 20_000, jornadaSupuesta: false });
  });

  it('12 horas nocturnas son 2 días y 14 horas nocturnas son 14/6 de día', () => {
    expect(pisoDe('por_hora', '12.00', { jornada: 'nocturna' }).monto).toBe(20_000);
    expect(pisoDe('por_hora', '14.00', { jornada: 'nocturna' }).monto).toBe(23_333);
  });

  it('la jornada parcial usa 8 horas', () => {
    expect(pisoDe('por_hora', '16.00', { jornada: 'parcial' }).monto).toBe(20_000);
  });

  it('sin jornada se suponen 8 horas y se avisa', () => {
    expect(pisoDe('por_hora', '16.00')).toMatchObject({ monto: 20_000, jornadaSupuesta: true });
  });

  it('a destajo, 40 quintales en 5 días trabajados dan 5 días, nunca 40', () => {
    expect(pisoDe('por_unidad', '40.00', { diasDeSalario: '5.00' })).toMatchObject({
      monto: 50_000,
      desconocido: false,
    });
  });

  it('un destajo o un monto fijo sin los días que paga el finiquito dan piso desconocido y no suman', () => {
    expect(pisoDe('por_unidad', '40.00')).toMatchObject({ monto: 0, desconocido: true });
    expect(pisoDe('monto_fijo', null)).toMatchObject({ monto: 0, desconocido: true });
  });

  it('el monto fijo cuenta los días del período que paga el finiquito', () => {
    expect(pisoDe('monto_fijo', null, { diasDeSalario: '10.00' }).monto).toBe(100_000);
  });

  it('sin forma de cálculo conocida se usa la unidad del salario de la condición', () => {
    expect(pisoDe('formula', '16.00', { unidadDelSalario: 'hora', jornada: 'diurna' }).monto).toBe(20_000);
    expect(pisoDe('formula', '3.00', { unidadDelSalario: 'dia' }).monto).toBe(30_000);
    expect(pisoDe('formula', '3.00', { unidadDelSalario: 'mes' })).toMatchObject({ monto: 0, desconocido: true });
  });
});
