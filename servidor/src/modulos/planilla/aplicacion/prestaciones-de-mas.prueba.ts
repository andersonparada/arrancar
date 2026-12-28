import { describe, expect, it } from 'vitest';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PropiedadesDePlanilla } from '../dominio/planilla.js';
import type { LineaDePrestacion } from '../dominio/pagos-de-mas-de-prestacion.js';
import { PrestacionesDeMas } from './prestaciones-de-mas.js';
import type { ComputoDePrestacion } from './puertos/puertos-de-prestaciones-de-la-planilla.js';

const operador = {} as Operador;
const planilla = { id: { valor: 'p' }, fechaDeDevengo: '2027-07-04' } as unknown as PropiedadesDePlanilla;

const linea = (monto: number, aCuenta = 0): LineaDePrestacion => ({
  trabajadorId: 't',
  relacionId: 'r',
  prestacion: 'aguinaldo',
  periodo: '2025-12-01',
  monto,
  aCuenta,
  porCondicion: false,
});

/** Con un aguinaldo de Q3,485.43 (en centavos) y lo ya pagado que se diga. */
function control(datos: {
  lineas: LineaDePrestacion[];
  yaPagado: number;
  computos?: ComputoDePrestacion[];
  corresponde?: number | null;
  /** La relación que resta lo que pagan las líneas, si no es la de su recibo. */
  recibe?: string;
  ingresoPosterior?: string;
  tolerancia?: number;
}) {
  const { corresponde = 348543 } = datos;
  return new PrestacionesDeMas({
    prestaciones: {
      lineas: async () => datos.lineas,
      computos: async () => datos.computos ?? [],
      recibosPropios: async () => new Map(),
    },
    loDebido: {
      ejecutar: async () => ({
        corresponde,
        yaPagado: datos.yaPagado,
        abierto: false,
        finDelPeriodo: '2026-11-30',
        ...(datos.ingresoPosterior && { ingresoPosterior: datos.ingresoPosterior }),
      }),
    },
    relaciones: { recibenLoPosterior: async (pagos) => pagos.map(() => datos.recibe ?? null) },
    historial: { nombres: async () => new Map([['t', 'Ana']]) },
    politica: { toleranciaDeMas: async () => datos.tolerancia ?? 1 },
  });
}

describe('PrestacionesDeMas', () => {
  it('la mitad y la otra mitad del aguinaldo no se señalan', async () => {
    expect(await control({ lineas: [linea(174272)], yaPagado: 0 }).de(operador, planilla)).toEqual([]);
    expect(await control({ lineas: [linea(174271)], yaPagado: 174272 }).de(operador, planilla)).toEqual([]);
  });

  it('un centavo de más sí, con lo que corresponde y lo pagado', async () => {
    const [exceso] = await control({ lineas: [linea(174272)], yaPagado: 174272 }).de(operador, planilla);

    expect(exceso).toMatchObject({ nombre: 'Ana', corresponde: 348543, pagado: 348544 });
  });

  it('con el período ya pagado (corresponde Q0) cualquier pago se señala', async () => {
    const [exceso] = await control({ lineas: [linea(100)], yaPagado: 0, corresponde: 0 }).de(operador, planilla);

    expect(exceso).toMatchObject({ corresponde: 0, pagado: 100 });
  });

  it('sin con qué calcular, el primer pago pasa y el segundo se señala', async () => {
    const primero = control({ lineas: [linea(100)], yaPagado: 0, corresponde: null });
    const segundo = control({ lineas: [linea(100)], yaPagado: 100, corresponde: null });

    expect(await primero.de(operador, planilla)).toEqual([]);
    expect(await segundo.de(operador, planilla)).toMatchObject([{ corresponde: null, pagado: 200 }]);
  });

  it('con cómputo, lo pagado a cuenta por las novedades del recibo no se cuenta dos veces', async () => {
    const computo = {
      trabajadorId: 't',
      relacionId: 'r',
      prestacion: 'aguinaldo' as const,
      periodo: '2025-12-01',
      calculado: 1000,
      yaPagado: 400,
    };
    const lineas = [linea(400, 400), linea(600)];

    expect(await control({ lineas, yaPagado: 0, computos: [computo] }).de(operador, planilla)).toEqual([]);
  });

  it('lo que resta el cómputo de otra relación de la planilla se mide con él, y solo señala si pasa de lo calculado', async () => {
    const computo = {
      trabajadorId: 't',
      relacionId: 'anterior',
      prestacion: 'aguinaldo' as const,
      periodo: '2025-12-01',
    };
    const con = (monto: number) =>
      control({
        lineas: [linea(monto, monto)],
        yaPagado: 0,
        computos: [{ ...computo, calculado: 1000, yaPagado: monto }],
        recibe: 'anterior',
      }).de(operador, planilla);

    expect(await con(1000)).toEqual([]);
    expect(await con(1100)).toMatchObject([{ corresponde: 1000, pagado: 1100 }]);
  });

  it('un cómputo con más pagado que calculado se señala aunque el finiquito no tenga línea', async () => {
    const computo = {
      trabajadorId: 't',
      relacionId: 'r',
      prestacion: 'aguinaldo' as const,
      periodo: '2025-12-01',
      calculado: 21441,
      yaPagado: 60000,
    };

    expect(await control({ lineas: [], yaPagado: 0, computos: [computo] }).de(operador, planilla)).toMatchObject([
      { nombre: 'Ana', corresponde: 21441, pagado: 60000, deComputo: true },
    ]);
  });

  it('el que ya salió por una línea no se repite por su cómputo', async () => {
    const computo = {
      trabajadorId: 't',
      relacionId: 'r',
      prestacion: 'aguinaldo' as const,
      periodo: '2025-12-01',
      calculado: 1000,
      yaPagado: 1200,
    };

    const excesos = await control({ lineas: [linea(100)], yaPagado: 0, computos: [computo] }).de(operador, planilla);

    expect(excesos).toMatchObject([{ pagado: 1300, deComputo: false }]);
  });

  it('la línea de una novedad del finiquito bajada a mano a lo que corresponde no se señala por su cómputo', async () => {
    const computo = {
      trabajadorId: 't',
      relacionId: 'r',
      prestacion: 'aguinaldo' as const,
      periodo: '2025-12-01',
      calculado: 21441,
      yaPagado: 60000,
    };

    const ajustada = control({ lineas: [linea(21441, 60000)], yaPagado: 0, computos: [computo] });

    expect(await ajustada.de(operador, planilla)).toEqual([]);
  });

  it('un solo pago de un período anterior al ingreso se señala, con la fecha', async () => {
    const despues = control({ lineas: [linea(100)], yaPagado: 0, corresponde: 0, ingresoPosterior: '2027-01-05' });

    expect(await despues.de(operador, planilla)).toMatchObject([{ corresponde: 0, ingreso: '2027-01-05' }]);
  });

  it('Q319.49 de Q317.99 se señala como tolerado, y con la tolerancia en 0 no', async () => {
    const con = (tolerancia: number) =>
      control({ lineas: [linea(31949)], yaPagado: 0, corresponde: 31799, tolerancia }).de(operador, planilla);

    expect(await con(1)).toMatchObject([{ corresponde: 31799, pagado: 31949, tolerada: true }]);
    expect(await con(0)).toMatchObject([{ tolerada: false }]);
  });

  it('lo ya pagado en planillas anteriores se acumula: el tercer pago pequeño pasa del tope', async () => {
    const con = (yaPagado: number) =>
      control({ lineas: [linea(150)], yaPagado, corresponde: 31799 }).de(operador, planilla);

    expect(await con(31799)).toMatchObject([{ tolerada: true }]);
    expect(await con(31949)).toMatchObject([{ pagado: 32099, tolerada: true }]);
    expect(await con(32099)).toMatchObject([{ pagado: 32249, tolerada: false }]);
  });

  it('un pago doble partido no se tolera, ni lo que dice un cómputo pasado del tope', async () => {
    const doble = control({ lineas: [linea(15900), linea(15899)], yaPagado: 31799, corresponde: 31799 });
    const computo = {
      trabajadorId: 't',
      relacionId: 'r',
      prestacion: 'aguinaldo' as const,
      periodo: '2025-12-01',
      calculado: 31799,
      yaPagado: 31949,
    };

    expect(await doble.de(operador, planilla)).toMatchObject([{ pagado: 63598, tolerada: false }]);
    expect(await control({ lineas: [], yaPagado: 0, computos: [computo] }).de(operador, planilla)).toMatchObject([
      { deComputo: true, tolerada: true },
    ]);
  });
});
