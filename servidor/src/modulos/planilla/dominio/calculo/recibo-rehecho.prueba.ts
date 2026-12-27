import { describe, expect, it } from 'vitest';
import { comun, paraMedir, recibo } from '../embargos/retenciones.soporte.js';
import type { ReciboMedido } from './disputa-al-pagar.js';
import { alimentos, descuento } from './embargos.soporte.js';
import type { OrdenParaMedir } from './orden-para-medir.js';
import { rehacerRecibo } from './recibo-rehecho.js';

/** Un recibo de base Q8,000 en el que la orden que se revisa figuraba como alimentos, con las demás que se den. */
function conFoto(pidio: number, otras: Record<string, 'si' | 'no'> = {}): ReciboMedido {
  const base = recibo('noviembre', { comun: pidio });
  const ordenes = [
    { descuentoId: 'comun', pidio, corrio: true, alimentos: 'si' as const },
    ...Object.entries(otras).map(([descuentoId, deAlimentos]) => ({
      descuentoId,
      pidio: 100_000,
      corrio: true,
      alimentos: deAlimentos,
    })),
  ];
  const bases = Object.fromEntries(Object.keys(base.datos.bases).map((llave) => [llave, 800_000]));
  return { ...base, datos: { ...base.datos, bases, ordenes } };
}

const rehacer = (foto: ReciboMedido, ordenes: OrdenParaMedir[]) =>
  rehacerRecibo(foto, { ordenes, descuentoId: 'comun', excluidas: new Set(), descontadoEnElMes: new Map() }).tomado.get(
    'comun',
  );

const excluyentes = (foto: ReciboMedido): ReciboMedido => ({
  ...foto,
  datos: { ...foto.datos, reglas: { base: 'literal', combinacion: 'excluyentes' } },
});

describe('rehacer un recibo con la clase de hoy', () => {
  it.each([
    { combinacion: 'adicional', foto: conFoto(400_000) },
    { combinacion: 'excluyentes', foto: excluyentes(conFoto(400_000)) },
  ])('caso 17, $combinacion: registrada como alimentos y era común, le tocaban Q2,800', ({ foto }) => {
    expect(rehacer(foto, [comun(400_000)])).toBe(280_000);
  });

  it('caso 11: en el finiquito, el común no alcanza la indemnización y toma Q2,100', () => {
    const foto = conFoto(910_000);
    const bases = Object.fromEntries(
      Object.keys(foto.datos.bases).map((llave) => [llave, llave.endsWith(',1') ? 2_600_000 : 600_000]),
    );
    const finiquito = { ...foto, enLaLiquidacion: true, datos: { ...foto.datos, bases } };
    const corregida = descuento({
      id: 'comun',
      enLaLiquidacion: 'hasta_el_limite',
      alcanzaIndemnizacion: true,
    });

    expect(rehacer(finiquito, [paraMedir(corregida)])).toBe(210_000);
  });

  it.each([
    { caso: 'sigue siendo de alimentos', otra: alimentos({ id: 'otra', cuota: 100_000 }), tomado: 80_000 },
    { caso: 'hoy ya es común', otra: descuento({ id: 'otra', fechaDeNotificacion: '2026-02-01' }), tomado: 280_000 },
  ])('con otra orden que figuraba como alimentos y $caso', ({ otra, tomado }) => {
    expect(rehacer(conFoto(400_000, { otra: 'si' }), [comun(400_000), paraMedir(otra)])).toBe(tomado);
  });

  it('de la que hoy no se lee vale lo que decía el recibo', () => {
    expect(rehacer(conFoto(400_000, { otra: 'si' }), [comun(400_000)])).toBe(80_000);
  });
});
