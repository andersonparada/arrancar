import { describe, expect, it } from 'vitest';
import { medirLoDeMas } from './de-mas.js';
import { lineaRetenida, ordenDeRetencion, paraMedir, persona, recibo, type Mes } from './retenciones.soporte.js';
import { alimentos, descuento } from '../calculo/embargos.soporte.js';

const PEDIDO = { descuentoId: 'comun', siempre: false };

describe('el total corregido y otra orden en el recibo', () => {
  interface Orden {
    id: string;
    cuota: number;
    tomo: number[];
    saldo?: number;
  }
  const MESES_DE_LA_PRUEBA: Mes[] = ['noviembre', 'diciembre'];

  /** Cada orden con lo que tomó en noviembre y diciembre; `comun` es la que se revisa, con `sobre` de más. */
  function conOtras(ordenes: Orden[], sobre: number, clase = descuento) {
    const lineas = ordenes.flatMap(({ id, tomo }) =>
      tomo.map((monto, i) => {
        const mes = MESES_DE_LA_PRUEBA[i]!;
        return lineaRetenida(mes, { lineaId: `${id}-${mes}`, descuentoId: id, monto, huboOtro: true });
      }),
    );
    const deHoy = ordenes.map(({ id, cuota, saldo = null }, i) =>
      paraMedir(clase({ id, cuota, saldo, registradoEn: `2026-01-10 08:00:0${i}.000000` })),
    );
    const base = persona({ lineas: [], orden: { sobreElTotal: sobre } });
    const pidieron = Object.fromEntries(ordenes.map(({ id, cuota }) => [id, cuota]));
    return {
      ...base,
      lineas,
      ordenes: new Map(ordenes.map(({ id }) => [id, ordenDeRetencion({ descuentoId: id, sobreElTotal: sobre })])),
      recibos: new Map(MESES_DE_LA_PRUEBA.map((mes) => [mes, recibo(mes, pidieron)])),
      paraMedir: new Map(MESES_DE_LA_PRUEBA.map((mes) => [mes, deHoy])),
    };
  }

  const frenos = (dato: ReturnType<typeof conOtras>) =>
    Object.fromEntries(
      medirLoDeMas(dato, PEDIDO).map(({ lineaId, impedimento, devolvible }) => [lineaId, [impedimento, devolvible]]),
    );

  it.each([
    { caso: 'comunes', clase: descuento, cuota: 200_000, pide: 200_000, tomo: 150_000 },
    { caso: 'pensiones', clase: alimentos, cuota: 400_000, pide: 150_000, tomo: 100_000 },
  ])('entre $caso, lo que pasa del total no se devuelve si la otra lo habría tomado', (datos) => {
    const { clase, cuota, pide, tomo } = datos;
    const revisada = { id: 'comun', cuota, tomo: [cuota, cuota] };

    const medido = conOtras([revisada, { id: 'otra', cuota: pide, tomo: [tomo, tomo] }], cuota, clase);

    expect(frenos(medido)).toEqual({ 'comun-diciembre': ['otra_orden', 0] });
  });

  /** Una pensión de Q2,000 al mes, que es la que se revisa, y al lado un embargo común que pide Q3,500. */
  function pensionYComun(sobre: number, combinacion: 'adicional' | 'excluyentes', tomoElComun: number) {
    const ordenes = [
      { id: 'comun', cuota: 200_000, tomo: [200_000, 200_000] },
      { id: 'otra', cuota: 350_000, tomo: [tomoElComun, tomoElComun] },
    ];
    const dato = conOtras(ordenes, sobre, (datos) => (datos.id === 'comun' ? alimentos(datos) : descuento(datos)));
    const recibos = [...dato.recibos].map(([mes, foto]) => {
      const datos = { ...foto.datos, reglas: { base: 'literal', combinacion } };
      return [mes, { ...foto, datos }] as const;
    });
    return { ...dato, recibos: new Map(recibos) };
  }

  it.each([
    { combinacion: 'adicional' as const, tomo: 100_000 },
    { combinacion: 'excluyentes' as const, tomo: 0 },
  ])('una pensión ya cubierta no le quita lugar al común ($combinacion)', ({ combinacion, tomo }) => {
    expect(frenos(pensionYComun(200_000, combinacion, tomo))).toEqual({ 'comun-diciembre': ['otra_orden', 0] });
  });

  it('una pensión a la que todavía le quedaba algo sí cuenta como alimentos presentes', () => {
    expect(frenos(pensionYComun(100_000, 'adicional', 100_000))).toEqual({ 'comun-diciembre': [null, 100_000] });
  });

  it('si a la otra no le faltó nada, se devuelve', () => {
    const medido = conOtras(
      [
        { id: 'comun', cuota: 200_000, tomo: [200_000, 200_000] },
        { id: 'otra', cuota: 100_000, tomo: [100_000, 100_000] },
      ],
      200_000,
    );

    expect(frenos(medido)).toEqual({ 'comun-diciembre': [null, 200_000] });
  });

  it('una tercera con saldo negativo no tapa lo que le falta a la otra', () => {
    const medido = conOtras(
      [
        { id: 'comun', cuota: 100_000, tomo: [150_000] },
        { id: 'otra', cuota: 100_000, tomo: [50_000] },
        { id: 'pasada', cuota: 100_000, tomo: [100_000], saldo: -50_000 },
      ],
      0,
    );

    expect(frenos(medido)).toEqual({ 'comun-noviembre': ['otra_orden', 0] });
  });
});
