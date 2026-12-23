import { describe, expect, it } from 'vitest';
import type { LigaDeMovimiento } from '../../servicios/movimientos.api';
import {
  destinosDeLigas,
  explicacionDeLiga,
  insigniaDeLigas,
  textoDePendienteConCostos,
  textosDelReporte,
  type AccesoALigas,
} from './ligas-de-movimiento';

const liga = (cambios: Partial<LigaDeMovimiento> = {}, ...numeros: string[]): LigaDeMovimiento => ({
  modulo: 'cuentas-por-pagar',
  clase: 'pagos',
  situacion: 'vigente',
  documentos: (numeros.length ? numeros : ['4']).map((numero) => ({ id: `id-${numero}`, numero })),
  ...cambios,
});

const cobro = (situacion: LigaDeMovimiento['situacion'] = 'vigente') =>
  liga({ modulo: 'cuentas-por-cobrar', clase: 'cobros', situacion }, 'RC-000015');
const costos = liga({ modulo: 'cultivos', clase: 'costos', documentos: [] });
const anulada = (base: LigaDeMovimiento): LigaDeMovimiento => ({ ...base, situacion: 'anulada', documentos: [] });

const SUELTA = { marcadaParaModulo: null, puedeAnular: true };
const TODO: AccesoALigas = { moduloActivo: () => true, puede: () => true };
const APAGADO: AccesoALigas = { moduloActivo: () => false, puede: () => true };
const SIN_PERMISO: AccesoALigas = { moduloActivo: () => true, puede: () => false };

describe('la explicación de una nota ligada, con el módulo activo y sin él', () => {
  const CASOS: [string, LigaDeMovimiento, string, string][] = [
    [
      'aplicada entera',
      liga(),
      'Aplicada al pago 4 de Cuentas por pagar. Para cambiarla, anule primero ese pago.',
      'Aplicada al pago 4 de Cuentas por pagar, que hoy no está activo. Para cambiarla, pida a soporte que lo active. Después anule ese pago.',
    ],
    [
      'aplicada en parte',
      liga({ situacion: 'vigente_en_parte' }),
      'Aplicada en parte al pago 4 de Cuentas por pagar. Para cambiarla, anule primero ese pago.',
      'Aplicada en parte al pago 4 de Cuentas por pagar, que hoy no está activo. Para cambiarla, pida a soporte que lo active. Después anule ese pago.',
    ],
    [
      'con un cobro vigente',
      cobro(),
      'Respalda el cobro RC-000015 de Ventas y cobros. Para cambiarla, anule primero ese cobro.',
      'Respalda el cobro RC-000015 de Ventas y cobros, que hoy no está activo. Para cambiarla, pida a soporte que lo active. Después anule ese cobro.',
    ],
    [
      'con un cobro de cheque rechazado',
      cobro('rechazada'),
      'Respalda el cobro RC-000015 de Ventas y cobros, cuyo cheque fue rechazado: no se cambia desde Bancos.',
      'Respalda el cobro RC-000015 de Ventas y cobros, cuyo cheque fue rechazado: no se cambia desde Bancos.',
    ],
    [
      'con costos asignados',
      costos,
      'Tiene costos asignados en Cultivos. Para cambiarla, anule primero la asignación.',
      'Tiene costos asignados en Cultivos, que hoy no está activo. Para cambiarla, pida a soporte que lo active. Después anule la asignación.',
    ],
    [
      'con pagos ya anulados',
      anulada(liga()),
      'Tuvo pagos en Cuentas por pagar, hoy anulados: se puede anular, pero no eliminar.',
      'Tuvo pagos en Cuentas por pagar, hoy anulados: se puede anular, pero no eliminar.',
    ],
    [
      'con cobros ya anulados',
      anulada(cobro()),
      'Tuvo cobros en Ventas y cobros, hoy anulados: se puede anular, pero no eliminar.',
      'Tuvo cobros en Ventas y cobros, hoy anulados: se puede anular, pero no eliminar.',
    ],
  ];

  it.each(CASOS.map(([caso, unaLiga, activo, apagado]) => ({ caso, unaLiga, activo, apagado })))(
    '$caso',
    ({ unaLiga, activo, apagado }) => {
      expect(explicacionDeLiga(unaLiga, SUELTA, TODO)).toBe(activo);
      expect(explicacionDeLiga(unaLiga, SUELTA, APAGADO)).toBe(apagado);
    },
  );

  it.each([
    ['pagos', liga(), 'Tuvo pagos en Cuentas por pagar, hoy anulados'],
    ['cobros', cobro(), 'Tuvo cobros en Ventas y cobros, hoy anulados'],
  ])('con %s ya anulados y la nota aún marcada solo dice que se anula si el módulo está activo', (_, base, frase) => {
    const marcada = { marcadaParaModulo: base.modulo, puedeAnular: false };
    expect(explicacionDeLiga(anulada(base), marcada, APAGADO)).toBe(
      `${frase}. Sigue marcada para ese módulo, que hoy no está activo. Para cambiarla, pida a soporte que lo active.`,
    );
    expect(explicacionDeLiga(anulada(base), { ...marcada, puedeAnular: true }, TODO)).toBe(
      `${frase}: se puede anular, pero no eliminar.`,
    );
    expect(explicacionDeLiga(anulada(base), { ...SUELTA, puedeAnular: false }, TODO)).toBe(`${frase}.`);
  });

  it('con varios pagos dice hasta tres números y luego cuántos más', () => {
    expect(explicacionDeLiga(liga({}, '4', '7'), SUELTA, TODO)).toBe(
      'Aplicada a los pagos 4 y 7 de Cuentas por pagar. Para cambiarla, anule primero esos pagos.',
    );
    expect(explicacionDeLiga(liga({}, '4', '7', '9', '11', '12'), SUELTA, TODO)).toContain(
      'a los pagos 4, 7, 9 y 2 más de',
    );
  });

  it('sin permiso en el otro módulo dice a quién pedirlo y no hay enlace', () => {
    expect(explicacionDeLiga(liga(), SUELTA, SIN_PERMISO)).toBe(
      'Aplicada al pago 4 de Cuentas por pagar. Para cambiarla, anule primero ese pago. Pídalo a quien lleva Cuentas por pagar.',
    );
    expect(explicacionDeLiga(costos, SUELTA, SIN_PERMISO)).not.toContain('Pídalo');
    expect(destinosDeLigas([liga(), cobro()], SIN_PERMISO)).toEqual([]);
  });

  it('el enlace lleva a la ficha con el módulo activo; los costos no tienen', () => {
    expect(destinosDeLigas([liga(), cobro(), costos], TODO)).toEqual([
      { texto: 'Ver pago 4', to: { name: 'cuentas-por-pagar.pagos.ficha', params: { id: 'id-4' } } },
      {
        texto: 'Ver cobro RC-000015',
        to: { name: 'cuentas-por-cobrar.cobros.ficha', params: { id: 'id-RC-000015' } },
      },
    ]);
    expect(destinosDeLigas([liga()], APAGADO)).toEqual([]);
  });
});

describe('la etiqueta, el reporte y «Sin clasificar»', () => {
  it('dice «Aplicada» o «Aplicada en parte»; con costos o lo anulado no cambia la etiqueta', () => {
    expect(insigniaDeLigas([liga()])).toBe('Aplicada');
    expect(insigniaDeLigas([cobro('rechazada')])).toBe('Aplicada');
    expect(insigniaDeLigas([liga({ situacion: 'vigente_en_parte' })])).toBe('Aplicada en parte');
    expect(insigniaDeLigas([costos, anulada(liga())])).toBeUndefined();
  });

  it('el reporte pone la primera parte, sin la salida, y no menciona lo anulado', () => {
    expect(textosDelReporte([liga(), cobro(), costos, anulada(liga())])).toEqual([
      'Aplicada al pago 4 de Cuentas por pagar',
      'Respalda el cobro RC-000015 de Ventas y cobros',
      'Costos asignados en Cultivos',
    ]);
  });

  it('el reporte no presenta como vigente el cobro de un cheque rechazado', () => {
    expect(textosDelReporte([cobro('rechazada')])).toEqual([
      'Respalda el cobro RC-000015 de Ventas y cobros, cuyo cheque fue rechazado',
    ]);
  });

  it('un pendiente con costos dice cómo clasificarlo', () => {
    expect(textoDePendienteConCostos(costos, () => true)).toBe(
      'Tiene costos asignados en Cultivos. Para clasificarlo, anule primero la asignación.',
    );
    expect(textoDePendienteConCostos(costos, () => false)).toContain('que hoy no está activo');
  });
});

describe('lo que se anula desde el módulo que lo generó', () => {
  const origen = liga({ modulo: 'planilla', clase: 'origen', documentos: [] });
  const cobrado: LigaDeMovimiento = {
    ...origen,
    modulo: 'cuentas-por-pagar',
    situacion: 'cobrado',
    caso: 'pago_cobrado',
  };

  it('lo dice con y sin el módulo', () => {
    expect(explicacionDeLiga(origen, SUELTA, TODO)).toBe(
      'Lo generó Planilla: aquí no se cambia; se anula desde Planilla.',
    );
    expect(explicacionDeLiga(origen, SUELTA, APAGADO)).toBe(
      'Lo generó Planilla, que hoy no está activo. Para cambiarla, pida a soporte que lo active. Después anúlela desde Planilla.',
    );
  });

  it('lo ya cobrado no dice «se anula desde» y, sin el módulo, pide a soporte para reaplicar', () => {
    expect(explicacionDeLiga(cobrado, SUELTA, TODO)).not.toContain('se anula desde');
    expect(explicacionDeLiga(cobrado, SUELTA, APAGADO)).toContain('pida a soporte que active Cuentas por pagar');
  });

  it('no lleva etiqueta, enlace ni frase en el reporte', () => {
    expect(insigniaDeLigas([origen, cobrado])).toBeUndefined();
    expect(destinosDeLigas([origen], TODO)).toEqual([]);
    expect(textosDelReporte([origen, cobrado])).toEqual([]);
  });

  it('en el reporte, de un cobro rechazado se dice que lo fue', () => {
    expect(textosDelReporte([cobro('rechazada')])).toEqual([
      'Respalda el cobro RC-000015 de Ventas y cobros, cuyo cheque fue rechazado',
    ]);
  });
});
