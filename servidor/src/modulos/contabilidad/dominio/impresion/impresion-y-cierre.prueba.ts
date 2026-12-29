import { describe, expect, it } from 'vitest';
import {
  exigirConfirmarElCierreSinImprimir,
  exigirElAnioAnteriorCerrado,
  exigirEstadosHastaElCierre,
} from './impresion-y-cierre.js';
import type { Libro, SolicitudDeLibro } from './libros.js';

const solicitud = (cambios: Partial<SolicitudDeLibro> = {}): SolicitudDeLibro => ({
  libro: 'diario',
  ejercicio: 2027,
  desdeMes: 1,
  hastaMes: 1,
  modo: 'detallado',
  ...cambios,
});

const estados = (desdeMes: number, hastaMes: number) => solicitud({ libro: 'estados_financieros', desdeMes, hastaMes });

const pedido = (libro: Libro, cambios = {}) => ({
  solicitud: solicitud({ libro }),
  fechaDeInicio: '2026-03-01',
  periodos: [],
  ...cambios,
});

describe('los Estados Financieros y el cierre del año', () => {
  it('hasta noviembre o hasta el 13, nunca hasta diciembre ni solo el 13', () => {
    expect(() => exigirEstadosHastaElCierre(estados(1, 11))).not.toThrow();
    expect(() => exigirEstadosHastaElCierre(estados(1, 13))).not.toThrow();
    expect(() => exigirEstadosHastaElCierre(estados(1, 12))).toThrow('hasta el período 13');
    expect(() => exigirEstadosHastaElCierre(estados(13, 13))).toThrow('hasta el período 13');
    expect(() => exigirEstadosHastaElCierre(solicitud({ hastaMes: 12 }))).not.toThrow();
  });
});

describe('imprimir un año sin haber cerrado el anterior', () => {
  it('el Mayor y los Estados Financieros no se imprimen', () => {
    for (const libro of ['mayor', 'estados_financieros'] as const) {
      expect(() => exigirElAnioAnteriorCerrado(pedido(libro))).toThrow('Cierre primero el año 2026');
    }
  });

  it('el Diario pide la confirmación expresa', () => {
    expect(() => exigirElAnioAnteriorCerrado(pedido('diario'))).toThrow('quedará en folios posteriores');
    const confirmado = pedido('diario', { confirmaDiarioAntesDelCierre: true });
    expect(() => exigirElAnioAnteriorCerrado(confirmado)).not.toThrow();
  });

  it('con el año anterior cerrado, o en el primer año, no hay nada que pedir', () => {
    const cerrado = pedido('mayor', { periodos: [{ ejercicio: 2026, mes: 13, estado: 'cerrado' }] });
    const primero = pedido('mayor', { solicitud: solicitud({ libro: 'mayor', ejercicio: 2026 }) });

    expect(() => exigirElAnioAnteriorCerrado(cerrado)).not.toThrow();
    expect(() => exigirElAnioAnteriorCerrado(primero)).not.toThrow();
  });
});

describe('imprimir enero con el período 13 anterior cerrado y sin imprimir', () => {
  const cerrado = [{ ejercicio: 2026, mes: 13, estado: 'cerrado' as const }];
  const hasta = (hastaMes: number) => [{ ejercicio: 2026, desdeMes: 1, hastaMes }];
  const enero =
    (libro: Libro, cambios = {}) =>
    () =>
      exigirConfirmarElCierreSinImprimir({ ...pedido(libro), periodos: cerrado, impresos: hasta(12), ...cambios });

  it('el Diario y el Mayor piden la confirmación', () => {
    expect(enero('diario')).toThrow('imprimir primero el período 13 de 2026');
    expect(enero('mayor')).toThrow(expect.objectContaining({ codigo: 'confirme_diario_antes_del_cierre' }));
  });

  it('no la piden confirmada, con el 13 ya impreso, después de enero ni en otros libros', () => {
    expect(enero('diario', { confirmaDiarioAntesDelCierre: true })).not.toThrow();
    expect(enero('diario', { impresos: hasta(13) })).not.toThrow();
    expect(enero('diario', { solicitud: solicitud({ desdeMes: 2, hastaMes: 2 }) })).not.toThrow();
    expect(enero('estados_financieros')).not.toThrow();
  });

  it('con el año anterior abierto es la otra regla la que pregunta', () => {
    expect(enero('diario', { periodos: [] })).not.toThrow();
  });
});
