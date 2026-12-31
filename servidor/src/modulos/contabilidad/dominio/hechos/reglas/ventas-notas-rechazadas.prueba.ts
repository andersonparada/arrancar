import { describe, expect, it } from 'vitest';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';
import { ReglaDeNotaRechazadaSinEfecto, ReglaDeRebajaVueltaACobrar } from './ventas-notas-rechazadas.js';

/** El ejemplo del dictamen: una rebaja de Q336.00 de maíz que la SAT rechazó. */
describe('la nota que la SAT rechazó', () => {
  it('devuelve las ventas y el IVA débito contra lo que queda por regularizar', () => {
    const plan = new ReglaDeNotaRechazadaSinEfecto().planear(
      evento('libro-de-ventas.nota_rechazada_sin_efecto', {
        ...{ documentoId: 'nota', clienteId: 'cliente', fechaEmision: '2026-07-01', totalCentavos: 33600 },
        lineas: [{ conceptoDeIngresoId: 'maiz', claseFiscal: 'gravada', baseCentavos: 30000, ivaCentavos: 3600 }],
      }),
    );

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'devoluciones_por_regularizar', debe: 33600, haber: 0 },
      { rol: 'ingresos_por_ventas', llave: 'maiz', haber: 30000 },
      { rol: 'iva_debito_fiscal', haber: 3600 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('volver a cobrar carga Clientes y salda lo por regularizar', () => {
    const plan = new ReglaDeRebajaVueltaACobrar().planear(
      evento('cuentas-por-cobrar.rebaja_rechazada_vuelta_a_cobrar', {
        ...{ notaRechazadaId: 'r', clienteId: 'cliente', fecha: '2026-07-02', totalCentavos: 33600 },
      }),
    );

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'clientes', clienteId: 'cliente', debe: 33600 },
      { rol: 'devoluciones_por_regularizar', haber: 33600 },
    ]);
  });
});
