import { describe, expect, it } from 'vitest';
import { avisoDeSoloEfectivo, haySoloEfectivo, mediosDeLaVenta } from './solo-efectivo';

const medios = [
  { id: 'e', esEfectivo: true },
  { id: 't', esEfectivo: false },
];

describe('la venta directa con Bancos', () => {
  it('solo ofrece efectivo', () => {
    expect(mediosDeLaVenta(medios, haySoloEfectivo(true, true)).map(({ id }) => id)).toEqual(['e']);
  });

  it('sin Bancos o en una caja con turnos se ofrecen todos los medios', () => {
    expect(mediosDeLaVenta(medios, haySoloEfectivo(true, false))).toHaveLength(2);
    expect(mediosDeLaVenta(medios, haySoloEfectivo(false, true))).toHaveLength(2);
  });

  it('a quien puede fiar le dice cómo cobrar la transferencia y ofrece pasar a «Al crédito»', () => {
    const aviso = avisoDeSoloEfectivo({ puedeElegirCredito: true, creditoEncendido: true });

    expect(aviso.pasarACredito).toBe(true);
    expect(aviso.texto).toContain('"Depósito en el banco"');
    expect(aviso.texto).toContain('La factura y el IVA no cambian.');
  });

  it('a quien no puede fiar le dice a quién pedirlo, sin botón', () => {
    expect(avisoDeSoloEfectivo({ puedeElegirCredito: false, creditoEncendido: true })).toEqual({
      texto:
        'Aquí solo se anota efectivo. Si le pagaron por transferencia o depósito, pida a quien pueda vender al crédito que la registre.',
      pasarACredito: false,
    });
    expect(avisoDeSoloEfectivo({ puedeElegirCredito: false, creditoEncendido: false }).texto).toContain(
      'encienda la función Crédito',
    );
  });
});
