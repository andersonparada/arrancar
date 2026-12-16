import { describe, expect, it } from 'vitest';
import { entradaDeEjemplo, reciboDe } from './entrada-de-ejemplo.soporte.js';
import { alimentos, descuento } from './embargos.soporte.js';
import { recalcularDependientes } from './recalculo.js';
import type { DescuentoDeCalculo } from './entrada.js';
import type { LineaCalculada } from './salida.js';

/* Sueldo de Q4,000.00 menos IGSS 4.83 % (Q193.20): la base embargable es de 380,680 centavos; 35 % = 133,238 y 50 % = 190,340. */

/** Calcula el recibo y fija a mano la línea de un descuento, como lo hace el ajuste de una línea. */
function conLineaFijada(descuentos: DescuentoDeCalculo[], fijado: { id: string; monto: number }) {
  const entrada = entradaDeEjemplo({ descuentos });
  const lineas = reciboDe(entrada).lineas.map((linea): LineaCalculada =>
    linea.descuentoProgramadoId === fijado.id
      ? { ...linea, monto: fijado.monto, pendienteNoDescontado: 0, origen: 'ajuste_manual' }
      : linea,
  );
  const recalculo = recalcularDependientes(entrada, lineas);
  const linea = (id: string) => recalculo.lineas.find((propia) => propia.descuentoProgramadoId === id)!;
  const codigos = recalculo.avisosDeEmbargos.map(({ codigo }) => codigo);
  return { linea, codigos, avisos: recalculo.avisosDeEmbargos };
}

const prestamo = descuento({
  id: 'p1',
  conceptoId: 'prestamo_de_tercero',
  clase: 'prestamo_de_tercero',
  cuota: 900_000,
});
const deuda = descuento({
  id: 'd1',
  conceptoId: 'anticipo',
  clase: 'deuda_con_el_patrono',
  cuota: 200_000,
  saldo: 5_000_000,
});

describe('un embargo fijado a mano cuenta en los topes (decisión 31.1.1)', () => {
  it('(a) con dos órdenes de alimentos y una fijada al 50 %, la otra queda en 0 y avisa que excede', () => {
    const { linea, codigos } = conLineaFijada(
      [
        alimentos({ id: 'a1', cuota: 150_000, fechaDeNotificacion: '2026-01-10' }),
        alimentos({ id: 'a2', cuota: 150_000, fechaDeNotificacion: '2026-02-10' }),
      ],
      { id: 'a1', monto: 190_340 },
    );

    expect(linea('a1').monto).toBe(190_340);
    expect(linea('a2').monto).toBe(0);
    expect(linea('a2').pendienteNoDescontado).toBe(150_000);
    expect(codigos).toContain('embargo_excede_limite');
    expect(codigos).not.toContain('embargo_fijado_excede_limite');
  });

  it('una fijada de una orden más reciente le quita margen a la antigua y se avisa sin bloquear', () => {
    const { linea, avisos, codigos } = conLineaFijada(
      [
        alimentos({ id: 'a1', cuota: 150_000, fechaDeNotificacion: '2026-01-10' }),
        alimentos({ id: 'a2', cuota: 150_000, fechaDeNotificacion: '2026-02-10' }),
      ],
      { id: 'a2', monto: 190_340 },
    );

    expect(linea('a1').monto).toBe(0);
    expect(avisos).toContainEqual({ codigo: 'embargo_fijado_desplaza_prelacion', detalle: 'a1' });
    expect(codigos).not.toContain('embargo_fijado_excede_limite');
  });

  it('(b) un común fijado al 35 % deja sin margen al préstamo de tercero y a la deuda con el patrono', () => {
    const { linea, codigos } = conLineaFijada([descuento({ id: 'c1', cuota: 100_000 }), prestamo, deuda], {
      id: 'c1',
      monto: 133_238,
    });

    expect(linea('c1').monto).toBe(133_238);
    expect(linea('p1').monto).toBe(0);
    expect(linea('p1').pendienteNoDescontado).toBe(900_000);
    expect(linea('d1').monto).toBe(0);
    expect(linea('d1').pendienteNoDescontado).toBe(200_000);
    expect(codigos).not.toContain('embargo_fijado_excede_limite');
  });

  it('(c) una línea fijada por encima del tope se conserva y sale con el aviso que impide aprobar', () => {
    const { linea, avisos } = conLineaFijada([descuento({ id: 'c1', cuota: 100_000 })], { id: 'c1', monto: 200_000 });

    expect(linea('c1').monto).toBe(200_000);
    expect(avisos).toContainEqual({ codigo: 'embargo_excede_limite', detalle: 'c1' });
    expect(avisos).toContainEqual({ codigo: 'embargo_fijado_excede_limite', detalle: 'c1' });
  });

  it('una fijada dentro del tope no avisa nada', () => {
    const { linea, codigos } = conLineaFijada([descuento({ id: 'c1', cuota: 100_000 })], { id: 'c1', monto: 50_000 });

    expect(linea('c1').monto).toBe(50_000);
    expect(codigos).not.toContain('embargo_excede_limite');
    expect(codigos).not.toContain('embargo_fijado_excede_limite');
    expect(codigos).not.toContain('embargo_fijado_desplaza_prelacion');
  });
});
