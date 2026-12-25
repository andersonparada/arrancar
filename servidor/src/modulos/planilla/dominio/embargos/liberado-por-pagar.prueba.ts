import { describe, expect, it } from 'vitest';
import { descuento } from '../calculo/embargos.soporte.js';
import { medirRetenciones } from './disputa-de-la-retencion.js';
import { liberadoPorPagar } from './liberado-por-pagar.js';
import { estadoDeLaLinea } from './partes-de-la-retencion.js';
import type { LiberacionDeLaLinea, LineaRetenida, RetencionesDeUnaPersona } from './retencion.js';
import {
  comun,
  lineaRetenida,
  oficio,
  ordenDeRetencion,
  paraMedir,
  persona,
  posteriores,
  recibo,
} from './retenciones.soporte.js';

const liberacion = (autorizacionId: string, monto: number, nombradas: string[]): LiberacionDeLaLinea => ({
  monto,
  nombradas,
  porPagar: { autorizacionId, monto, propia: false },
});

const autorizada = (mes: 'octubre' | 'noviembre', nombradas: string[], monto = 30_000): LineaRetenida =>
  lineaRetenida(mes, { liberable: monto, liberaciones: [liberacion(mes, monto, nombradas)] });

/** Unos alimentos que llegan después y traen atrasos sin cifra: frenan lo común entero. */
const conAlimentos = (lineas: LineaRetenida[], montoDeAtrasos: number | null = null) =>
  persona({
    lineas,
    ordenesDeHoy: [comun(), posteriores()],
    oficios: [oficio({ traeAtrasos: 'si', montoDeAtrasos })],
  });

const delante = (cuota: number) => paraMedir(descuento({ id: 'delante', cuota, fechaDeNotificacion: '2026-01-02' }));

/** Otra orden común delante disputa las líneas; `cuota` es lo que ella toma. */
function conDelante(
  lineas: LineaRetenida[],
  { cuota, atrasos }: { cuota: number; atrasos: number },
): RetencionesDeUnaPersona {
  const base = persona({
    lineas,
    ordenesDeHoy: [delante(cuota), comun(lineas[0]!.monto), posteriores()],
    oficios: [oficio({ traeAtrasos: 'si', montoDeAtrasos: atrasos })],
  });
  const recibos = new Map(
    lineas.map(({ reciboId, monto }) => [reciboId, recibo(reciboId as 'octubre', { delante: cuota, comun: monto })]),
  );
  const ordenes = new Map([...base.ordenes, ['delante', ordenDeRetencion({ descuentoId: 'delante' })]]);
  return { ...base, recibos, ordenes };
}

/** La línea de Q300 disputada entera y unos alimentos que llegan con Q100 de atrasos. */
const conOrdenDelante = (linea: LineaRetenida) => conDelante([linea], { cuota: 500_000, atrasos: 10_000 });

const montos = (liberado: ReturnType<typeof liberadoPorPagar>, lineaId: string) =>
  (liberado.get(lineaId)?.porPagar ?? []).map(({ monto }) => monto);

const REGLAS = { siempre: false };

describe('lo liberado que se puede pagar hoy', () => {
  it('lo autorizado sale entero mientras su resolución nombre a lo que frena', () => {
    const liberado = liberadoPorPagar(conAlimentos([autorizada('octubre', ['comun', 'alimentos'])]), REGLAS);

    expect(liberado.get('octubre')?.porPagar).toEqual([{ autorizacionId: 'octubre', monto: 30_000, propia: false }]);
  });

  it('una orden que llega después de autorizar y que la resolución no nombra lo frena', () => {
    const liberado = liberadoPorPagar(conAlimentos([autorizada('octubre', ['comun'])]), REGLAS);

    expect(montos(liberado, 'octubre')).toEqual([]);
  });

  it('los atrasos con cifra que pasan a otra línea al pagarse la reciente no salen en el mismo pago', () => {
    const lineas = [autorizada('octubre', ['comun']), autorizada('noviembre', ['comun', 'alimentos'])];

    const liberado = liberadoPorPagar(conAlimentos(lineas, 30_000), REGLAS);

    expect(montos(liberado, 'noviembre')).toEqual([30_000]);
    expect(montos(liberado, 'octubre')).toEqual([]);
  });

  it('de dos liberaciones de una línea, cada una con lo que su resolución levanta', () => {
    const liberaciones = [liberacion('sin', 10_000, ['comun']), liberacion('con', 20_000, ['comun', 'alimentos'])];
    const linea = lineaRetenida('octubre', { liberable: 30_000, liberaciones });

    const liberado = liberadoPorPagar(conAlimentos([linea]), REGLAS);

    expect(liberado.get('octubre')?.porPagar).toEqual([{ autorizacionId: 'con', monto: 20_000, propia: false }]);
  });

  it('si una orden sin nombrar frena una parte, no se paga en parte y dice cuánto suelta hoy', () => {
    const hoy = conOrdenDelante(autorizada('octubre', ['comun', 'delante']));

    expect(liberadoPorPagar(hoy, REGLAS).get('octubre')).toEqual({ porPagar: [], seLiberaHoy: 20_000 });
  });

  it('lo que ya tiene pagos no se puede quitar: su resto se sigue pagando en parte', () => {
    const pagadaEnParte = {
      monto: 30_000,
      nombradas: ['comun', 'delante'],
      porPagar: { autorizacionId: 'a', monto: 25_000, propia: false },
    };
    const linea = lineaRetenida('octubre', { liberable: 25_000, pagadoLiberado: 5_000, liberaciones: [pagadaEnParte] });

    const liberado = liberadoPorPagar(conOrdenDelante(linea), REGLAS).get('octubre')!;

    expect(liberado.seLiberaHoy).toBeNull();
    expect(liberado.porPagar).toHaveLength(1);
  });

  it('sin nada autorizado no mide', () => {
    expect(liberadoPorPagar(conAlimentos([lineaRetenida('octubre')]), REGLAS).size).toBe(0);
  });
});

/** Una orden común delante, con cuota de Q1,000, que nadie nombra; y unos alimentos con atrasos de Q2,000. */
describe('dos meses autorizados y sin pagar con una orden que ninguna resolución nombra', () => {
  const MES = 350_000;
  const retenida = (mes: 'octubre' | 'noviembre') =>
    lineaRetenida(mes, {
      monto: MES,
      liberable: 200_000,
      liberaciones: [liberacion(mes, 200_000, ['comun', 'alimentos'])],
    });

  it('de la anterior no sale lo que hoy frena esa orden', () => {
    const lineas = [retenida('octubre'), retenida('noviembre')];
    const hoy = conDelante(lineas, { cuota: 100_000, atrasos: 200_000 });

    const liberado = liberadoPorPagar(hoy, REGLAS);
    const medidas = medirRetenciones(hoy, REGLAS);

    for (const linea of lineas) {
      const { porPagar, seLiberaHoy } = liberado.get(linea.lineaId)!;
      const datos = { medida: medidas.get(linea.lineaId)!, orden: undefined, reglas: { conExcepcion: false } };
      const estado = estadoDeLaLinea(linea, { ...datos, liberado: porPagar, seLiberaHoy });
      expect(estado.sinDisputa.monto + estado.liberada.monto).toBeLessThanOrEqual(MES - 100_000);
    }
    expect(montos(liberado, 'noviembre')).toEqual([200_000]);
    expect(liberado.get('octubre')).toEqual({ porPagar: [], seLiberaHoy: null });
  });

  it('tampoco si la anterior ya tiene pagos y su resto se puede pagar en parte', () => {
    const pagadaEnParte = {
      monto: 200_000,
      nombradas: ['comun', 'alimentos'],
      porPagar: { autorizacionId: 'octubre', monto: 190_000, propia: false },
    };
    const octubre = lineaRetenida('octubre', {
      monto: MES,
      liberable: 190_000,
      pagadoLiberado: 10_000,
      liberaciones: [pagadaEnParte],
    });
    const hoy = conDelante([octubre, retenida('noviembre')], { cuota: 100_000, atrasos: 200_000 });

    expect(montos(liberadoPorPagar(hoy, REGLAS), 'octubre')).toEqual([]);
  });
});
