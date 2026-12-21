import { describe, expect, it } from 'vitest';
import { conceptoDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import type { LineaCalculada, RepartoPorFuente } from '../salida.js';
import {
  codigos,
  comun,
  datosDe,
  deAlimentos,
  deId,
  deIndemnizacion,
  delSistema,
  deuda,
  reciboCon,
} from './descuentos-de-finiquito.soporte.js';
import { pisoDelFiniquito } from './piso-del-finiquito.js';

const suma = (reparto: RepartoPorFuente | null | undefined): number =>
  reparto === null || reparto === undefined
    ? -1
    : reparto.salarial + reparto.indemnizacion + reparto.aguinaldo + reparto.bono14;

/** Quince días de vacaciones compensadas por Q1,500: con el mínimo de Q100 diarios, el piso es Q1,500. */
const vacaciones = (): LineaCalculada =>
  lineaDe(conceptoDe('vacaciones_compensadas'), { monto: 150_000, origen: 'sistema', cantidad: '15.00' });
const delAnio = (clave: 'aguinaldo' | 'bono_14', monto: number) => delSistema(clave, monto);

describe('finiquito: el reparto de cada embargo por fuente (PL-8f, §37.11)', () => {
  it('los alimentos que alcanzan todo toman de la indemnización, el aguinaldo, el Bono 14 y lo salarial, y la suma es la línea', () => {
    const orden = deAlimentos('a1', { alcanzaIndemnizacion: true, alcanzaAguinaldoYBono14: true });
    const lineas = [delSistema('vacaciones_compensadas', 100_000), deIndemnizacion(50_000)];
    lineas.push(delAnio('aguinaldo', 30_000), delAnio('bono_14', 40_000));

    const linea = deId(reciboCon(lineas, datosDe([orden])), 'a1');

    expect(linea?.monto).toBe(110_000);
    expect(linea?.repartoPorFuente).toEqual({ salarial: 0, indemnizacion: 50_000, aguinaldo: 30_000, bono14: 30_000 });
    expect(suma(linea?.repartoPorFuente)).toBe(linea?.monto);
  });

  it('un embargo común toma solo de lo salarial y su línea lo dice', () => {
    const lineas = [delSistema('vacaciones_compensadas', 100_000), deIndemnizacion(1_000_000)];

    const linea = deId(reciboCon(lineas, datosDe([comun('c1')])), 'c1');

    expect(linea?.repartoPorFuente).toEqual({ salarial: 35_000, indemnizacion: 0, aguinaldo: 0, bono14: 0 });
    expect(suma(linea?.repartoPorFuente)).toBe(linea?.monto);
  });

  it('con dos embargos, cada línea suma su monto y el segundo toma lo que dejó el primero', () => {
    const lineas = [delSistema('vacaciones_compensadas', 100_000), deIndemnizacion(20_000)];
    const datos = datosDe([deAlimentos('a1', { alcanzaIndemnizacion: true }), comun('c1')]);

    const recibo = reciboCon(lineas, datos);

    for (const id of ['a1', 'c1']) expect(suma(deId(recibo, id)?.repartoPorFuente), id).toBe(deId(recibo, id)?.monto);
  });
});

const datosDelPiso = { minimoDiario: 10_000, conceptoPorId: new Map([['jornal', conceptoDe('jornal')]]) };

describe('finiquito: el piso con total_con_piso se mide contra lo que cada descuento alcanza', () => {
  const conPiso = { base: 'total_con_piso', combinacion: 'adicional', fueraDeLoPermitido: false } as const;

  it('vacaciones por Q1,500 con piso de Q1,500 e indemnización de Q10,000 dejan el embargo común en Q0', () => {
    const recibo = reciboCon([vacaciones(), deIndemnizacion(1_000_000)], datosDe([comun('c1')], { reglas: conPiso }));

    expect(deId(recibo, 'c1')?.monto).toBe(0);
  });

  it('con salario de sobra sobre el piso, el embargo toma su parte y deja el piso intacto', () => {
    const lineas = [vacaciones(), delSistema('vacaciones_compensadas', 100_000)];

    const recibo = reciboCon(lineas, datosDe([comun('c1')], { reglas: conPiso }));

    expect(deId(recibo, 'c1')?.monto).toBe(87_500);
  });

  it('la deuda con el patrono tampoco baja lo salarial del piso aunque haya indemnización', () => {
    const datos = datosDe([deuda('d1', 'deuda_con_el_patrono', 100_000)], { reglas: conPiso });

    const recibo = reciboCon([vacaciones(), deIndemnizacion(1_000_000)], datos);

    expect(deId(recibo, 'd1')).toMatchObject({ monto: 0, pendienteNoDescontado: 100_000 });
  });

  it('el piso cuenta los días de salario y las vacaciones del propio finiquito', () => {
    const salario = lineaDe(conceptoDe('jornal'), { monto: 50_000, origen: 'novedad', cantidad: '5.00' });

    expect(pisoDelFiniquito([vacaciones(), salario], datosDelPiso).monto).toBe(200_000);
  });
});

describe('finiquito: la causa de lo que no cupo es la real', () => {
  const causaDe = (recibo: ReturnType<typeof reciboCon>) =>
    recibo.avisos.find(({ codigo }) => codigo === 'saldo_de_deuda_sin_cubrir')?.causa;

  it('un anticipo sin salario queda por falta de disponible', () => {
    const recibo = reciboCon([deIndemnizacion(1_000_000)], datosDe([deuda('d1', 'anticipo', 100_000)]));

    expect(causaDe(recibo)).toBe('sin_disponible');
  });

  it('un anticipo frenado porque el aguinaldo no se puede tocar lo dice', () => {
    const recibo = reciboCon([delAnio('aguinaldo', 500_000)], datosDe([deuda('d1', 'anticipo', 100_000)]));

    expect(causaDe(recibo)).toBe('sin_autorizacion_aguinaldo_bono14');
  });

  it('una deuda frenada por la parte embargable dice límite legal; sin salario, sin disponible', () => {
    const datos = datosDe([deuda('d1', 'deuda_con_el_patrono', 100_000)]);

    expect(causaDe(reciboCon([delSistema('vacaciones_compensadas', 100_000)], datos))).toBe('limite_legal');
    expect(causaDe(reciboCon([deIndemnizacion(1_000_000)], datos))).toBe('sin_disponible');
  });

  it('un préstamo de tercero sin monto total avisa sin cifra con la causa monto desconocido', () => {
    const prestamo = { ...deuda('p1', 'prestamo_de_tercero', 0), saldo: null };

    const recibo = reciboCon([delSistema('vacaciones_compensadas', 100_000)], datosDe([prestamo]));

    expect(deId(recibo, 'p1')).toBeUndefined();
    expect(recibo.avisos).toContainEqual({
      codigo: 'saldo_de_deuda_sin_cubrir',
      detalle: 'p1',
      clase: 'prestamo_de_tercero',
      causa: 'monto_desconocido',
    });
    expect(codigos(recibo)).toContain('saldo_de_deuda_sin_cubrir');
  });
});
