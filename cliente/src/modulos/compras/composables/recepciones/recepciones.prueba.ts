import { describe, expect, it } from 'vitest';
import type { LineaPorRecibir, PorRecibir } from '../../servicios/recepciones.api';
import {
  conTodoLoPendiente,
  datosDeRecepcion,
  deMas,
  faltantesDeRecepcion,
  LOTE_NUEVO,
  recepcionNueva,
} from './edicion-de-recepcion';

const linea: LineaPorRecibir = {
  ...{ lineaId: 'urea', descripcion: 'Urea', unidadNombre: 'Quintal', tipo: 'bien' },
  ...{ cantidad: '40.0000', recibida: '15.0000', pendiente: '25.0000' },
  ...{ entraABodega: true, manejaLotes: false, pideVencimiento: false, lotes: [] },
};
const porRecibir: PorRecibir = {
  revision: 2,
  proveedorNombre: 'Agro',
  lineas: [linea],
  bodegas: [{ id: 'b', nombre: 'Principal' }],
};
const escrita = (cantidad: string, cambios = {}) => {
  const nueva = recepcionNueva('2027-03-10', porRecibir);
  return { ...nueva, renglones: [{ ...nueva.renglones[0]!, cantidad }], ...cambios };
};

describe('anotar lo que llegó', () => {
  it('empieza en blanco, con la bodega puesta si solo hay una', () => {
    const nueva = recepcionNueva('2027-03-10', porRecibir);

    expect([nueva.renglones[0]!.cantidad, nueva.bodegaId]).toEqual(['', 'b']);
    expect(recepcionNueva('2027-03-10', { ...porRecibir, bodegas: [] }).bodegaId).toBe('');
  });

  it('«Llegó todo» pone lo que faltaba', () => {
    expect(conTodoLoPendiente(escrita(''), [linea]).renglones[0]!.cantidad).toBe('25');
    expect(conTodoLoPendiente(escrita('3'), [{ ...linea, pendiente: '0.0000' }]).renglones[0]!.cantidad).toBe('');
  });

  it('dice lo que falta: una cantidad, la bodega y el lote', () => {
    expect(faltantesDeRecepcion(escrita(''), [linea])).toHaveProperty('lineas');
    expect(faltantesDeRecepcion(escrita('1', { bodegaId: '' }), [linea])).toHaveProperty('bodegaId');
    const sinLote = escrita('1');
    sinLote.renglones[0]!.loteId = LOTE_NUEVO;
    expect(Object.keys(faltantesDeRecepcion(sinLote, [linea]))).toEqual(['lote.urea']);
  });

  it('avisa lo que llegó de más', () => {
    expect(deMas(escrita('25'), [linea])).toEqual([]);
    expect(deMas(escrita('26'), [linea])).toEqual(['Urea']);
  });

  it('solo viaja lo que tiene cantidad, con la revisión y la clave', () => {
    const datos = datosDeRecepcion(escrita('10', { recibio: '  Juan ' }), { revision: 2, claveDeIdempotencia: 'c' });

    expect(datos).toMatchObject({ revision: 2, claveDeIdempotencia: 'c', recibio: 'Juan', bodegaId: 'b' });
    expect(datos.lineas).toEqual([
      { lineaDeOrdenId: 'urea', cantidad: '10', cantidadRechazada: '0', loteId: null, loteNuevo: null },
    ]);
    expect(datosDeRecepcion(escrita('0'), { revision: 2, claveDeIdempotencia: 'c' }).lineas).toEqual([]);
  });
});
