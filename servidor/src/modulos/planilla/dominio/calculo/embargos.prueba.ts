import { describe, expect, it } from 'vitest';
import type { DescuentoDeCalculo, EntradaDeCalculo } from './entrada.js';
import { codigosDeAviso, entradaDeEjemplo, montoDe, reciboDe } from './entrada-de-ejemplo.soporte.js';
import { haceSeisMeses } from './embargos.js';

/* Sueldo de Q4,000.00 menos IGSS 4.83 % (Q193.20): la base embargable es de 380,680 centavos. */

const descuento = (cambios: Partial<DescuentoDeCalculo> & { id: string }): DescuentoDeCalculo => ({
  conceptoId: 'embargo_judicial',
  clase: 'embargo_comun',
  forma: 'cuota',
  cuota: 100_000,
  porcentaje: null,
  saldo: null,
  descontadoEnElMes: 0,
  fechaDeInicio: '2026-01-01',
  fechaDeNotificacion: '2026-01-10',
  alcanzaAguinaldoYBono14: false,
  incluyeBonificacion: false,
  alimentosAtrasadosDesde: null,
  ...cambios,
});

const alimentos = (cambios: Partial<DescuentoDeCalculo> & { id: string }) =>
  descuento({ conceptoId: 'embargo_alimentos', clase: 'embargo_alimentos', ...cambios });

const conEmbargos = (descuentos: DescuentoDeCalculo[], cambios: Partial<EntradaDeCalculo> = {}) =>
  reciboDe(entradaDeEjemplo({ descuentos, ...cambios }));

const lineaDe = (recibo: ReturnType<typeof reciboDe>, descuentoId: string) =>
  recibo.lineas.find((linea) => linea.descuentoProgramadoId === descuentoId)!;

const configuracionDe = (embargos: Partial<EntradaDeCalculo['configuracion']['embargos']>) => {
  const base = entradaDeEjemplo().configuracion;
  return { ...base, embargos: { ...base.embargos, ...embargos } };
};

describe('embargos: límites de la ley (CT arts. 96 y 97)', () => {
  it('retiene lo ordenado si cabe en el límite de su clase', () => {
    const recibo = conEmbargos([descuento({ id: 'c1', cuota: 100_000 })]);

    expect(lineaDe(recibo, 'c1').monto).toBe(100_000);
    expect(lineaDe(recibo, 'c1').pendienteNoDescontado).toBe(0);
    expect(codigosDeAviso(recibo)).not.toContain('embargo_excede_limite');
  });

  it('un embargo común no pasa del 35 % de la base y avisa que se excede', () => {
    const recibo = conEmbargos([descuento({ id: 'c1', cuota: 200_000 })]);

    expect(lineaDe(recibo, 'c1').monto).toBe(133_238);
    expect(lineaDe(recibo, 'c1').pendienteNoDescontado).toBe(66_762);
    expect(codigosDeAviso(recibo)).toContain('embargo_excede_limite');
  });

  it('los alimentos llegan al 50 % de la base', () => {
    const recibo = conEmbargos([alimentos({ id: 'a1', cuota: 300_000 })]);

    expect(lineaDe(recibo, 'a1').monto).toBe(190_340);
    expect(lineaDe(recibo, 'a1').pendienteNoDescontado).toBe(109_660);
  });

  it('con alimentos, un común solo toma el adicional del 10 % (combinación adicional)', () => {
    const recibo = conEmbargos([alimentos({ id: 'a1', cuota: 100_000 }), descuento({ id: 'c1', cuota: 200_000 })]);

    expect(lineaDe(recibo, 'a1').monto).toBe(100_000);
    expect(lineaDe(recibo, 'c1').monto).toBe(38_068);
  });

  it('el total con alimentos no pasa del 50 % aunque quede adicional', () => {
    const recibo = conEmbargos([alimentos({ id: 'a1', cuota: 180_000 }), descuento({ id: 'c1', cuota: 200_000 })]);

    expect(lineaDe(recibo, 'a1').monto).toBe(180_000);
    expect(lineaDe(recibo, 'c1').monto).toBe(10_340);
  });

  it('con la combinación excluyentes, el común no retiene nada si hay alimentos y avisa sin margen', () => {
    const recibo = conEmbargos([alimentos({ id: 'a1', cuota: 100_000 }), descuento({ id: 'c1', cuota: 50_000 })], {
      configuracion: configuracionDe({ combinacion: 'excluyentes' }),
    });

    expect(lineaDe(recibo, 'c1').monto).toBe(0);
    expect(codigosDeAviso(recibo)).toContain('embargo_sin_margen');
  });

  it('los comunes agotan la capacidad en el orden de su notificación', () => {
    const recibo = conEmbargos([
      descuento({ id: 'nuevo', cuota: 100_000, fechaDeNotificacion: '2026-02-20' }),
      descuento({ id: 'viejo', cuota: 100_000, fechaDeNotificacion: '2026-01-05' }),
    ]);

    expect(lineaDe(recibo, 'viejo').monto).toBe(100_000);
    expect(lineaDe(recibo, 'nuevo').monto).toBe(33_238);
  });

  it('un embargo en porcentaje se toma de la base embargable', () => {
    const recibo = conEmbargos([descuento({ id: 'c1', forma: 'porcentaje', cuota: null, porcentaje: '10.0000' })]);

    expect(lineaDe(recibo, 'c1').monto).toBe(38_068);
  });

  it('no retiene más del saldo que falta', () => {
    const recibo = conEmbargos([descuento({ id: 'c1', cuota: 100_000, saldo: 25_000 })]);

    expect(lineaDe(recibo, 'c1').monto).toBe(25_000);
  });

  it('alimentos atrasados de más de seis meses se tratan como un embargo común', () => {
    const recibo = conEmbargos([alimentos({ id: 'a1', cuota: 300_000, alimentosAtrasadosDesde: '2025-06-01' })]);

    expect(lineaDe(recibo, 'a1').monto).toBe(133_238);
  });

  it('alimentos atrasados de menos de seis meses siguen con el límite de alimentos', () => {
    const recibo = conEmbargos([alimentos({ id: 'a1', cuota: 300_000, alimentosAtrasadosDesde: '2026-01-15' })]);

    expect(lineaDe(recibo, 'a1').monto).toBe(190_340);
  });

  it('una planilla complementaria no vuelve a descontar', () => {
    const recibo = reciboDe(
      entradaDeEjemplo({ descuentos: [descuento({ id: 'c1' })], complementaria: true, novedades: [] }),
    );

    expect(recibo.lineas.some((linea) => linea.descuentoProgramadoId !== null)).toBe(false);
  });

  it('un descuento que aún no empieza no corre', () => {
    const recibo = conEmbargos([descuento({ id: 'c1', fechaDeInicio: '2026-04-01' })]);

    expect(recibo.lineas.some((linea) => linea.descuentoProgramadoId === 'c1')).toBe(false);
  });
});

describe('embargos: base y piso (§22.13)', () => {
  it('con la base literal no hay piso, pero avisa si el neto queda bajo el mínimo del período', () => {
    const recibo = conEmbargos([alimentos({ id: 'a1', cuota: 300_000 })], { minimoDiario: 10_000 });

    expect(lineaDe(recibo, 'a1').monto).toBe(190_340);
    expect(codigosDeAviso(recibo)).toContain('neto_bajo_minimo_por_embargo');
  });

  it('con total_con_piso, un común no baja al trabajador del mínimo del período', () => {
    const recibo = conEmbargos([descuento({ id: 'c1', cuota: 200_000 })], {
      minimoDiario: 10_000,
      configuracion: configuracionDe({ base: 'total_con_piso' }),
    });

    // Disponible 405,680 (con la bonificación incentivo); piso 10,000 × 31 días = 310,000; solo caben 95,680.
    expect(lineaDe(recibo, 'c1').monto).toBe(95_680);
    expect(lineaDe(recibo, 'c1').pendienteNoDescontado).toBe(104_320);
  });

  it('sin mínimo conocido el piso es cero y no se adivina', () => {
    const recibo = conEmbargos([descuento({ id: 'c1', cuota: 200_000 })], {
      minimoDiario: null,
      configuracion: configuracionDe({ base: 'total_con_piso' }),
    });

    expect(lineaDe(recibo, 'c1').monto).toBe(133_238);
  });

  it('avisa cuando la configuración elegida no está permitida por la instalación', () => {
    const recibo = conEmbargos([descuento({ id: 'c1' })], {
      configuracion: configuracionDe({ fueraDeLoPermitido: true }),
    });

    expect(codigosDeAviso(recibo)).toContain('configuracion_de_embargos_no_permitida');
  });

  it('la bonificación incentivo solo entra en la base si la orden la incluye', () => {
    const con = conEmbargos([descuento({ id: 'c1', forma: 'porcentaje', cuota: null, porcentaje: '10.0000' })]);
    const incluida = conEmbargos([
      descuento({ id: 'c1', forma: 'porcentaje', cuota: null, porcentaje: '10.0000', incluyeBonificacion: true }),
    ]);

    expect(lineaDe(incluida, 'c1').monto).toBeGreaterThanOrEqual(lineaDe(con, 'c1').monto);
  });
});

describe('prelación de descuentos (§3.10)', () => {
  it('un anticipo se descuenta en su cuota y el neto sigue siendo lo que queda', () => {
    const anticipo = descuento({ id: 'p1', conceptoId: 'anticipo', clase: 'anticipo', cuota: 50_000 });
    const recibo = conEmbargos([anticipo, descuento({ id: 'c1', cuota: 100_000 })]);

    expect(montoDe(recibo, 'ANTICIPO')).toBe(50_000);
    expect(montoDe(recibo, 'EMB_JUDICIAL')).toBe(100_000);
    expect(recibo.neto).toBe(425_000 - 19_320 - 100_000 - 50_000);
  });

  it('un voluntario no baja el neto de cero: queda pendiente lo que no cupo', () => {
    const grande = descuento({ id: 'p1', conceptoId: 'anticipo', clase: 'anticipo', cuota: 900_000 });
    const recibo = conEmbargos([grande]);

    expect(recibo.neto).toBeGreaterThanOrEqual(0);
    expect(lineaDe(recibo, 'p1').monto + lineaDe(recibo, 'p1').pendienteNoDescontado).toBeGreaterThan(0);
  });
});

describe('seis meses atrás', () => {
  it('resta seis meses y acota el día al fin del mes', () => {
    expect(haceSeisMeses('2026-03-31')).toBe('2025-09-30');
    expect(haceSeisMeses('2026-08-31')).toBe('2026-02-28');
  });
});
