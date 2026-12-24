/**
 * PL-ORD: el orden fijo de los descuentos (`docs/modulos/diseno-planilla.md`, §42). Las cifras están hechas a mano sobre
 * un sueldo de Q6,000.00 sin IGSS: 35 % = Q2,100, 50 % = Q3,000 y 10 % = Q600.
 */
import { describe, expect, it } from 'vitest';
import { alimentos, descuento, lineaDe } from './embargos.soporte.js';
import type { DescuentoDeCalculo } from './entrada.js';
import {
  CONDICION_DE_SUELDO,
  asignadoDe,
  entradaDeEjemplo,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';

const MARZO = { desde: '2026-03-01', hasta: '2026-03-31' };

function entradaCon(descuentos: DescuentoDeCalculo[], sueldo = 600_000) {
  const condicion = { ...CONDICION_DE_SUELDO, salarioBase: sueldo };
  const base = entradaDeEjemplo();
  return entradaDeEjemplo({
    tramos: [tramoDe(MARZO, condicion, [asignadoDe('sueldo_ordinario')])],
    trabajador: { ...base.trabajador, afiliadoIgss: false },
    descuentos,
  });
}

/** Lo retenido y lo pendiente (centavos) de cada descuento, sin importar en qué orden llegaron. */
function reparto(descuentos: DescuentoDeCalculo[], sueldo?: number) {
  const recibo = reciboDe(entradaCon(descuentos, sueldo));
  return Object.fromEntries(
    descuentos.map(({ id }) => {
      const linea = lineaDe(recibo, id);
      return [id, [linea.monto, linea.pendienteNoDescontado]];
    }),
  );
}

const alReves = <T>(lista: readonly T[]): T[] => [...lista].reverse();
const registrado = (segundo: number) => `2026-02-01 08:00:${String(segundo).padStart(2, '0')}.000000`;
const codigos = (descuentos: DescuentoDeCalculo[]) =>
  reciboDe(entradaCon(descuentos)).avisos.map(({ codigo }) => codigo);

const comunA = (cambios: Partial<DescuentoDeCalculo> = {}) =>
  descuento({ id: 'a', cuota: 150_000, registradoEn: registrado(1), ...cambios });
const comunB = (cambios: Partial<DescuentoDeCalculo> = {}) =>
  descuento({ id: 'b', cuota: 120_000, registradoEn: registrado(2), ...cambios });

const deCuota = (
  id: string,
  clase: DescuentoDeCalculo['clase'],
  cambios: Partial<DescuentoDeCalculo> & { cuota: number },
) =>
  descuento({
    id,
    clase,
    conceptoId: clase === 'deuda_con_el_patrono' ? 'anticipo' : clase,
    fechaDeNotificacion: null,
    saldo: 1_000_000,
    ...cambios,
  });

describe('PL-ORD: embargos', () => {
  it('recibidos el mismo día y sin hora: el registrado primero va primero, lleguen como lleguen', () => {
    const esperado = { a: [150_000, 0], b: [60_000, 60_000] };

    expect(reparto([comunA(), comunB()])).toEqual(esperado);
    expect(reparto(alReves([comunA(), comunB()]))).toEqual(esperado);
  });

  it('al registrarlos al revés manda el registro y no el id', () => {
    const descuentos = [comunA({ registradoEn: registrado(9) }), comunB()];

    expect(reparto(descuentos)).toEqual({ a: [90_000, 60_000], b: [120_000, 0] });
  });

  it('la fecha en que la empresa recibió la orden manda sobre el registro', () => {
    const descuentos = [comunA({ fechaDeNotificacion: '2026-01-20' }), comunB({ fechaDeNotificacion: '2026-01-05' })];

    expect(reparto(descuentos)).toEqual({ a: [90_000, 60_000], b: [120_000, 0] });
  });

  it('avisa del mismo día cuando no caben y no cuando las fechas son distintas o caben', () => {
    expect(codigos([comunA(), comunB()])).toContain('embargos_del_mismo_dia');
    expect(codigos([comunA(), comunB({ fechaDeNotificacion: '2026-01-11' })])).not.toContain('embargos_del_mismo_dia');
    expect(codigos([comunA({ cuota: 100_000 }), comunB({ cuota: 100_000 })])).not.toContain('embargos_del_mismo_dia');
  });

  it('los alimentos que llegaron después van antes que el común, que toma el 10 % adicional', () => {
    const descuentos = [
      comunA({ cuota: 210_000 }),
      alimentos({ id: 'x', cuota: 200_000, fechaDeNotificacion: '2026-03-10' }),
    ];

    expect(reparto(descuentos)).toEqual({ a: [60_000, 150_000], x: [200_000, 0] });
  });

  it('dos alimentos que no caben: por fecha de recepción, y avisa que el reparto es del juez', () => {
    const descuentos = [
      alimentos({ id: 'a', cuota: 200_000, fechaDeNotificacion: '2026-02-03', registradoEn: registrado(9) }),
      alimentos({ id: 'b', cuota: 180_000, fechaDeNotificacion: '2026-02-20', registradoEn: registrado(1) }),
    ];

    expect(reparto(alReves(descuentos))).toEqual({ a: [200_000, 0], b: [100_000, 80_000] });
    expect(codigos(descuentos)).toContain('alimentos_sin_cabida');
    expect(codigos(descuentos)).not.toContain('embargos_del_mismo_dia');
  });
});

describe('PL-ORD: los demás descuentos', () => {
  const cooperativa = deCuota('coop', 'prestamo_de_tercero', { cuota: 130_000, constanciaFecha: '2026-01-10' });
  const banco = deCuota('banco', 'prestamo_de_tercero', { cuota: 100_000, constanciaFecha: '2026-03-02' });
  const sindical = deCuota('cuota', 'cuota_sindical', { cuota: 6_000, constanciaFecha: '2026-03-20' });

  it('la cuota sindical va antes que los préstamos, y estos por la fecha de su autorización', () => {
    const esperado = { cuota: [6_000, 0], coop: [130_000, 0], banco: [80_000, 20_000] };

    expect(reparto([banco, cooperativa, sindical])).toEqual(esperado);
    expect(reparto([sindical, cooperativa, banco])).toEqual(esperado);
  });

  it('las deudas con el patrono van antes que los préstamos de terceros, la más antigua primero', () => {
    const tienda = deCuota('tienda', 'deuda_con_el_patrono', { cuota: 150_000, constanciaFecha: '2026-02-20' });
    const prestamo = deCuota('prestamo', 'deuda_con_el_patrono', { cuota: 100_000, constanciaFecha: '2026-02-01' });
    const esperado = { prestamo: [100_000, 0], tienda: [110_000, 40_000], banco: [0, 100_000] };

    expect(reparto([banco, tienda, prestamo])).toEqual(esperado);
    expect(reparto([prestamo, tienda, banco])).toEqual(esperado);
  });

  it('los anticipos van antes que las deudas y por su fecha de entrega', () => {
    const enero = deCuota('enero', 'anticipo', { cuota: 30_000, fechaDeEntregaAnterior: '2026-01-15' });
    const febrero = deCuota('febrero', 'anticipo', { cuota: 40_000, fechaDePago: '2026-02-15' });
    const deuda = deCuota('deuda', 'deuda_con_el_patrono', { cuota: 10_000, constanciaFecha: '2025-01-01' });
    // Con la bonificación de Q250.00, de este sueldo de Q250.00 quedan Q500.00 para descontar.
    const esperado = { enero: [30_000, 0], febrero: [20_000, 20_000], deuda: [0, 10_000] };

    expect(reparto([deuda, febrero, enero], 25_000)).toEqual(esperado);
    expect(reparto([enero, febrero, deuda], 25_000)).toEqual(esperado);
  });

  it('el orden del recibo es solo para imprimir: moverlo no cambia a quién se le paga', () => {
    const entrada = entradaCon([banco, cooperativa, sindical]);
    const conceptos = entrada.conceptos.map((c) => (c.id === 'cuota_sindical' ? { ...c, ordenEnRecibo: 9_999 } : c));

    const recibo = reciboDe({ ...entrada, conceptos });

    expect(lineaDe(recibo, 'cuota').monto).toBe(6_000);
    expect(lineaDe(recibo, 'banco').monto).toBe(80_000);
  });

  it('una novedad de descuento hace fila en su paso con su fecha', () => {
    const vale = novedadDe({
      fecha: '2026-03-05',
      clase: 'monto',
      conceptoId: 'prestamo_de_tercero',
      cantidad: null,
      monto: '1000.00',
    });
    const entrada = { ...entradaCon([cooperativa, { ...banco, constanciaFecha: '2026-03-10' }]), novedades: [vale] };

    const recibo = reciboDe(entrada);

    expect(recibo.lineas.find(({ novedadId }) => novedadId === vale.id)?.monto).toBe(80_000);
    expect(lineaDe(recibo, 'banco').monto).toBe(0);
  });
});
