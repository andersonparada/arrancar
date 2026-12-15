import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { costoDeInventario } from './costo-de-inventario.js';
import { CostoInvalido, CostoNoAnulable } from './errores-de-costo.js';

const DOCUMENTO = 'a3f6a1d0-0000-4000-8000-000000000001';

const nuevo = (montoCentavos = 45_000) =>
  costoDeInventario({
    empresaId: Identificador.nuevo(),
    activoId: 'activo-1',
    documentoDeInventarioId: DOCUMENTO,
    fecha: '2026-11-10',
    montoCentavos,
  });

describe('costo que llega de Inventarios', () => {
  it('nace vigente, como construcción, al libro fiscal y con el documento como referencia', () => {
    expect(nuevo().instantanea()).toMatchObject({
      origen: 'inventario',
      claseDeCosto: 'construccion',
      referenciaDeOrigen: DOCUMENTO,
      montoCentavos: 45_000,
      aplicaAlLibroFiscal: true,
      documentoDeCompraId: null,
      estado: 'vigente',
    });
  });

  it('exige un monto entero distinto de cero; la devolución de obra lo manda negativo (U-7)', () => {
    expect(() => nuevo(0)).toThrow(CostoInvalido);
    expect(nuevo(-5).instantanea().montoCentavos).toBe(-5);
    expect(() => nuevo(10.5)).toThrow(CostoInvalido);
  });

  it('no se anula a mano: solo con la anulación de su salida', () => {
    const costo = nuevo();
    const entrada = { motivo: 'Error', usuarioId: 'u1', ahora: new Date() };

    expect(() => costo.anular(entrada)).toThrow(CostoNoAnulable);
    costo.anularPorSalidaDeInventario(entrada);
    expect(costo.instantanea().estado).toBe('anulado');
    expect(() => costo.anularPorSalidaDeInventario(entrada)).toThrow(CostoNoAnulable);
  });
});
