import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { documentoDePrueba } from './documentos-por-cobrar.soporte';
import {
  datosDeContrasena,
  edicionDeContrasenaVacia,
  errorDelVencimiento,
  erroresDeContrasena,
  resumenDeContrasena,
} from './reglas-de-acciones';

beforeEach(() => setActivePinia(createPinia()));

describe('vencimiento', () => {
  it('pide la fecha y no admite una anterior a la emisión', () => {
    expect(errorDelVencimiento('', '2026-11-01')).toMatch(/Escriba/);
    expect(errorDelVencimiento('2026-10-31', '2026-11-01')).toMatch(/anterior a la fecha de emisión/);
    expect(errorDelVencimiento('2026-11-01', '2026-11-01')).toBeNull();
  });
});

describe('contraseña del cliente', () => {
  const documentos = [documentoDePrueba({ fechaEmision: '2026-11-05' })];
  const edicion = { ...edicionDeContrasenaVacia('2026-11-10'), numero: ' C-77 ' };

  it('una contraseña completa no tiene errores', () => {
    expect(erroresDeContrasena(edicion, documentos)).toEqual({});
  });

  it('dice qué campo corregir', () => {
    expect(erroresDeContrasena({ ...edicion, numero: '  ' }, documentos).numero).toMatch(/Escriba el número/);
    expect(erroresDeContrasena({ ...edicion, fecha: '2026-11-01' }, documentos).fecha).toMatch(/emisión/);
    expect(
      erroresDeContrasena({ ...edicion, fechaProbableDePago: '2026-11-09' }, documentos).fechaProbableDePago,
    ).toMatch(/probable de pago/);
  });

  it('arma el cuerpo con el número limpio y la fecha probable vacía como nula', () => {
    expect(datosDeContrasena(['a', 'b'], edicion)).toEqual({
      documentoIds: ['a', 'b'],
      numero: 'C-77',
      fecha: '2026-11-10',
      fechaProbableDePago: null,
    });
  });

  it('el resumen avisa cuando reemplaza una contraseña anterior', () => {
    const uno = documentoDePrueba();
    expect(resumenDeContrasena([uno])).toBe('Se anotará la contraseña en 1 factura de Finca La Esperanza.');
    const con = documentoDePrueba({ id: 'x', contrasenaDelCliente: 'Z' });
    expect(resumenDeContrasena([uno, con])).toMatch(/2 facturas.*Una ya tenía contraseña: se reemplaza/);
  });
});
