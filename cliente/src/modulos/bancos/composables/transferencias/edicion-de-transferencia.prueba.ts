import { describe, expect, it } from 'vitest';
import { datosDeTransferencia, edicionDe } from './edicion-de-transferencia';

describe('ventana de transferencias', () => {
  it('empieza vacía y abierta', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, cuentaOrigenId: null, cuentaDestinoId: null });
  });

  it('lo que no se llena se manda como null', () => {
    expect(datosDeTransferencia(edicionDe())).toMatchObject({
      cuentaOrigenId: '',
      cuentaDestinoId: '',
      referencia: null,
      observaciones: null,
    });
  });

  it('manda lo que se llenó', () => {
    const edicion = {
      ...edicionDe(),
      cuentaOrigenId: 'cuenta-1',
      cuentaDestinoId: 'cuenta-2',
      fecha: '2026-01-15',
      monto: '250.00',
      referencia: 'Boleta 9',
      observaciones: 'Una nota.',
    };

    expect(datosDeTransferencia(edicion)).toEqual({
      cuentaOrigenId: 'cuenta-1',
      cuentaDestinoId: 'cuenta-2',
      fecha: '2026-01-15',
      monto: '250.00',
      referencia: 'Boleta 9',
      observaciones: 'Una nota.',
      conceptoId: null,
    });
  });

  it('entre monedas distintas manda lo que entra al destino y las confirmaciones marcadas', () => {
    const edicion = {
      ...edicionDe(),
      cuentaOrigenId: 'a',
      cuentaDestinoId: 'b',
      monto: '100.00',
      montoDestino: '765.00',
      confirmarTipoAnterior: true,
    };
    expect(datosDeTransferencia(edicion)).toMatchObject({
      monto: '100.00',
      montoDestino: '765.00',
      confirmarTipoAnterior: true,
    });
  });

  it('entre monedas iguales no manda lo que entra ni confirmaciones', () => {
    const datos = datosDeTransferencia({ ...edicionDe(), cuentaOrigenId: 'a', cuentaDestinoId: 'b', monto: '5' });
    expect(datos).not.toHaveProperty('montoDestino');
    expect(datos).not.toHaveProperty('confirmarTipoAnterior');
  });

  it('manda el concepto elegido para pagar una tarjeta', () => {
    const edicion = { ...edicionDe(), cuentaOrigenId: 'a', cuentaDestinoId: 'b', conceptoId: 'concepto-1' };
    expect(datosDeTransferencia(edicion)).toMatchObject({ conceptoId: 'concepto-1' });
  });
});
