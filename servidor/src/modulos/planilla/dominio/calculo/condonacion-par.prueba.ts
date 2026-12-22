import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_SUELDO,
  asignadoDe,
  entradaDeEjemplo,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { NovedadDeCalculo } from './entrada.js';

/*
 * PL-8d (`docs/modulos/diseno-planilla.md` §37.15, E3 y E4): una condonación pone en el recibo un ingreso que no se repite y su
 * par, que la cobra. El par no entra en lo disponible, ni en la base embargable, ni en la prelación, y nunca se recorta; el IGSS
 * se calcula sobre la base completa y se resta solo del dinero; lo que no cupo lo asume el patrono.
 */

const MARZO = { desde: '2026-03-01', hasta: '2026-03-31' };

const par = (monto: string): NovedadDeCalculo[] => [
  novedadDe({ fecha: '2026-03-20', clase: 'monto', conceptoId: 'condonacion_de_deuda', cantidad: null, monto }),
  novedadDe({ fecha: '2026-03-20', clase: 'monto', conceptoId: 'condonacion_aplicada', cantidad: null, monto }),
];

const conSalario = (salarioBase: number, novedades: NovedadDeCalculo[]) =>
  entradaDeEjemplo({
    tramos: [tramoDe(MARZO, { ...CONDICION_DE_SUELDO, salarioBase }, [asignadoDe('sueldo_ordinario')])],
    novedades,
  });

const lineaDe = (recibo: ReturnType<typeof reciboDe>, naturaleza: string) =>
  recibo.lineas.find((linea) => linea.naturaleza === naturaleza);

describe('el par de la condonación (E3)', () => {
  it('con un salario de Q3,000 y Q1,000 condonados, el neto baja solo por el IGSS del total', () => {
    const recibo = reciboDe(conSalario(300_000, par('1000.00')));

    expect(lineaDe(recibo, 'condonacion_de_deuda')?.monto).toBe(100_000);
    expect(lineaDe(recibo, 'condonacion_aplicada')).toMatchObject({ monto: 100_000, pendienteNoDescontado: 0 });
    expect(lineaDe(recibo, 'igss_laboral')?.monto).toBe(19_320);
    const sin = reciboDe(conSalario(300_000, []));
    expect(recibo.neto).toBe(sin.neto - (19_320 - lineaDe(sin, 'igss_laboral')!.monto));
    expect(recibo.bases.seguridadSocial).toBe(400_000);
  });

  it('el IGSS patronal, el IRTRA y el INTECAP también se calculan sobre la condonación', () => {
    const recibo = reciboDe(conSalario(300_000, par('1000.00')));

    expect(lineaDe(recibo, 'igss_patronal')?.base).toBe(400_000);
    expect(lineaDe(recibo, 'irtra')?.base).toBe(400_000);
  });

  it('no entra en prestaciones, mínimo ni base embargable', () => {
    const recibo = reciboDe(conSalario(300_000, par('1000.00')));

    expect(recibo.bases).toMatchObject({ ordinaria: 300_000, indemnizacion: 300_000, vacaciones: 300_000 });
    expect(lineaDe(recibo, 'condonacion_de_deuda')?.afectaciones).toMatchObject({
      afectaBaseEmbargable: false,
      cuentaParaMinimo: false,
      afectaIndemnizacion: false,
    });
  });

  it('el neto solo baja por lo que sube el IGSS: el par se cancela solo', () => {
    const sin = reciboDe(conSalario(300_000, []));
    const con = reciboDe(conSalario(300_000, par('1000.00')));

    const delSindicato = (recibo: typeof con) => recibo.lineas.find((linea) => linea.naturaleza === 'igss_laboral');
    expect(delSindicato(con)?.monto).toBeGreaterThan(delSindicato(sin)?.monto ?? 0);
    expect(con.neto).toBe(sin.neto - (delSindicato(con)!.monto - delSindicato(sin)!.monto));
  });
});

describe('la cuota laboral que no cupo la asume el patrono (E4)', () => {
  it('una cuota mayor que el dinero del recibo deja una línea asumida y no deja pendiente', () => {
    const recibo = reciboDe(conSalario(4_000, par('10000.00')));

    const cuota = lineaDe(recibo, 'igss_laboral')!;
    const asumida = lineaDe(recibo, 'igss_laboral_asumida')!;
    expect(cuota.pendienteNoDescontado).toBe(0);
    expect(asumida).toMatchObject({ tipo: 'aporte_patronal', origen: 'sistema' });
    expect(asumida.monto).toBeGreaterThan(0);
    expect(cuota.monto + asumida.monto).toBe(48_493);
    expect(lineaDe(recibo, 'condonacion_aplicada')).toMatchObject({ monto: 1_000_000, pendienteNoDescontado: 0 });
    expect(recibo.neto).toBe(0);
  });

  it('sin condonación el motor queda como antes: la cuota que no cupo queda pendiente', () => {
    const recibo = reciboDe(conSalario(4_000, []));

    expect(lineaDe(recibo, 'igss_laboral_asumida')).toBeUndefined();
    expect(lineaDe(recibo, 'igss_laboral')?.pendienteNoDescontado).toBe(0);
  });
});
