import { describe, expect, it } from 'vitest';
import { controlNuevo, controlParaCorregir, datosDeControl, erroresDeControl } from './edicion-de-control';

describe('control lechero de una hembra', () => {
  it('uno nuevo parte con destino venta y sin litros', () => {
    expect(controlNuevo('2026-12-01')).toMatchObject({ abierta: true, id: null, destino: 'venta', litros: '' });
  });

  it('pide litros entre 0.01 y 9,999.99', () => {
    expect(erroresDeControl(controlNuevo('2026-12-01')).litros).toBeDefined();
    expect(erroresDeControl({ ...controlNuevo('2026-12-01'), litros: '10000' }).litros).toBeDefined();
    expect(erroresDeControl({ ...controlNuevo('2026-12-01'), litros: '12,5' })).toEqual({});
  });

  it('manda los litros con dos decimales y sin forzado mientras el servidor no lo pida', () => {
    const edicion = { ...controlNuevo('2026-12-01'), litros: '12,5', motivoDeForzado: 'texto olvidado' };
    expect(datosDeControl(edicion)).toEqual({
      fecha: '2026-12-01',
      litros: '12.50',
      destino: 'venta',
      forzarRetiro: null,
    });
  });

  it('al pedir forzar exige un motivo de 10 a 300 letras y lo manda recortado', () => {
    const edicion = { ...controlNuevo('2026-12-01'), litros: '8', pideForzar: true, motivoDeForzado: 'corto' };
    expect(erroresDeControl(edicion).motivo).toBeDefined();
    expect(datosDeControl(edicion)).toBeNull();
    const conMotivo = { ...edicion, motivoDeForzado: '  Pedido urgente de la planta  ' };
    expect(datosDeControl(conMotivo)?.forzarRetiro).toEqual({ motivo: 'Pedido urgente de la planta' });
  });

  it('si se cambia el destino a descarte, ya no exige motivo ni manda el forzado', () => {
    const edicion = { ...controlNuevo('2026-12-01'), litros: '8', pideForzar: true, destino: 'descarte' as const };
    expect(erroresDeControl(edicion)).toEqual({});
    expect(datosDeControl(edicion)).toMatchObject({ destino: 'descarte', forzarRetiro: null });
  });

  it('al corregir parte de lo guardado', () => {
    const edicion = controlParaCorregir({
      id: 'c1',
      hembraId: 'h1',
      arete: '101',
      fecha: '2026-11-30',
      litros: '9.50',
      destino: 'terneros',
      retiroForzado: false,
      jornadaId: null,
    });
    expect(edicion).toMatchObject({ id: 'c1', litros: '9.5', destino: 'terneros', pideForzar: false });
  });
});
