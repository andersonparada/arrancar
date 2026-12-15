/**
 * Lo que dejó la QA de CP4-12 (`docs/modulos/informe-qa-cp4-12-2026-11-18.md`): la API de la impresión de la contraseña y
 * del comprobante ya trae `pagado`, `comprometido` y `disponible`, pero las hojas no los mostraban, y con un cheque
 * posfechado la fila no cuadra a mano (total − retenciones − rebajado ≠ saldo). La adenda A.5 pide en la hoja las
 * columnas Pagado, Comprometido y Saldo. La hoja ya lo muestra.
 * Sin librería de montaje, se revisa que la plantilla rotule lo que la API trae.
 */

import { describe, expect, it } from 'vitest';
import tablaDeCargosImpresos from './TablaDeCargosImpresos.vue?raw';
import notasParaLigar from './NotasParaLigar.vue?raw';
import ventanaDeReaplicacion from './VentanaDeReaplicacion.vue?raw';
import tipoDelPago from './TipoDeCambioDelPago.vue?raw';
import tablaDelComprobante from './TablaDelComprobante.vue?raw';

describe('la hoja impresa de la contraseña', () => {
  const tabla = tablaDeCargosImpresos;

  it('rotula el total, las retenciones y el saldo', () => {
    expect(tabla).toContain('>Total<');
    expect(tabla).toContain('>Retenciones<');
    expect(tabla).toContain('Saldo {{ textoAlDia');
  });

  it('rotula también lo pagado y lo comprometido con cheques posfechados', () => {
    expect(tabla).toContain('Pagado');
    expect(tabla).toContain('Comprometido');
  });
});

describe('la hoja del comprobante de pago', () => {
  const tabla = tablaDelComprobante;

  it('dice cuánto de lo que queda está comprometido con cheques posfechados', () => {
    expect(tabla).toMatch(/comprometido/i);
  });
});

describe('los montos en moneda extranjera', () => {
  it('la tabla de cargos impresos usa la moneda de la contraseña en todas sus cifras', () => {
    expect(tablaDeCargosImpresos).toContain('contrasena.moneda');
    expect(tablaDeCargosImpresos).not.toMatch(/formatearMonto\((cargo|impresion\.totales)/);
  });

  it('las notas por ligar y la reaplicación muestran cada monto en su moneda', () => {
    expect(notasParaLigar).toContain('formatearMonto(nota.disponible, nota.moneda)');
    expect(notasParaLigar).not.toMatch(/formatearMonto\(nota\.\w+\)/);
    expect(ventanaDeReaplicacion.match(/formatearMonto\(/g)?.length).toBe(2);
    expect(ventanaDeReaplicacion.match(/, moneda\)/g)?.length).toBe(2);
  });

  it('el pago en la misma moneda también ofrece confirmar el tipo anterior', () => {
    expect(tipoDelPago).toContain(':acordado="caso !== \'misma\'"');
    expect(tipoDelPago).toContain('v-model:confirmar-tipo-anterior');
    expect(tipoDelPago).not.toContain('v-if="caso === \'misma\'"');
  });
});
