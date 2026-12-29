import { describe, expect, it } from 'vitest';
import { comoSePaga, pagadoDeMenos, panelDeAsuetos, textoDeLoQueFalto } from './pagado-de-menos';

const persona = (trabajadorId: string, nombre: string, diferencia?: string) => ({
  trabajadorId,
  nombre,
  horas: '8.00',
  medioAsueto: false,
  seCorrigeEn: null,
  ...(diferencia && { diferencia }),
});
const fechas = [{ fecha: '2026-12-11', esAsueto: true, personas: [persona('a', 'Ana', '64.00')] }];
const sinPagar = [
  { trabajadorId: 'e', nombre: 'Eva', asueto: '128.00', septimo: '21.33' },
  { trabajadorId: 'a', nombre: 'Ana', asueto: '128.00', septimo: '0.00' },
];
const quetzales = (monto: string) => `Q${monto}`;

describe('lo pagado de menos en una aprobada', () => {
  it('suma por persona el asueto, el séptimo y el recargo, también a quien no trabajó', () => {
    const textos = pagadoDeMenos({ fechas, sinPagar }).map((fila) => textoDeLoQueFalto(fila, quetzales));

    expect(textos).toEqual([
      'faltaron Q192.00 (asueto Q128.00 y recargo Q64.00)',
      'faltaron Q149.33 (asueto Q128.00 y séptimo Q21.33)',
    ]);
  });

  it('dice con qué concepto se anota el recargo, o que hay que crearlo', () => {
    expect(
      comoSePaga(panelDeAsuetos({ diasEnDescanso: fechas, conceptoParaElRecargo: 'Recargo de asueto' })!).at(-1),
    ).toContain('«Recargo de asueto»');
    expect(comoSePaga(panelDeAsuetos({ diasEnDescanso: fechas })!).at(-1)).toContain('créelo en Conceptos');
    expect(comoSePaga(panelDeAsuetos({ diasEnDescanso: fechas })!).at(-1)).toContain('con la fecha de ese día');
    expect(comoSePaga(panelDeAsuetos({ asuetosSinPagar: sinPagar })!)).toHaveLength(2);
  });

  it('sin nada que mostrar no hay panel, y sin montos no hay cifras', () => {
    expect(panelDeAsuetos()).toBeNull();
    const [fila] = pagadoDeMenos({ fechas: [], sinPagar: [{ trabajadorId: 'e', nombre: 'Eva' }] });
    expect(textoDeLoQueFalto(fila!, quetzales)).toBe('');
  });
});
