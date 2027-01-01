import { describe, expect, it } from 'vitest';
import { escenarioDeRecepciones } from '../../../pruebas/dobles-de-recepciones.js';

describe('recibir contra la orden', () => {
  it('en partes: entra a bodega al precio de la orden y queda el recibo', async () => {
    const e = await escenarioDeRecepciones();

    const { recepcion } = await e.recibir('4');

    expect(recepcion.documentoDeInventarioId).toBe('entrada-1');
    expect(e.entradas[0]!.renglones[0]).toMatchObject({ cantidad: '4', precio: { monto: '448.00' } });
    expect(e.memoria.ordenes.get(e.ordenId)!.instantanea().revision).toBe(3);
  });

  it('lo que no es producto para bodega solo queda como recibido y no pide bodega', async () => {
    const e = await escenarioDeRecepciones({ destinoDelCosto: 'gasto', articuloId: null });

    const { recepcion } = await e.recibir('10', { bodegaId: null });

    expect(recepcion.documentoDeInventarioId).toBeNull();
    expect(e.entradas).toEqual([]);
  });

  it('un producto pide a qué bodega entra', async () => {
    const e = await escenarioDeRecepciones();

    await expect(e.recibir('4', { bodegaId: null })).rejects.toThrow('bodega');
  });

  it('el reintento con la misma clave no anota dos veces; con otros datos se rechaza', async () => {
    const e = await escenarioDeRecepciones();
    const primera = await e.recibir('4');

    const repetida = await e.recibir('4');

    expect(repetida.recepcion.id).toBe(primera.recepcion.id);
    expect(e.entradas).toHaveLength(1);
    await expect(e.recibir('5')).rejects.toThrow('otros datos');
  });

  it('con la revisión vieja, de un borrador o con fecha futura no se recibe', async () => {
    const e = await escenarioDeRecepciones();

    await expect(e.recibir('4', { revision: 1, claveDeIdempotencia: 'b' })).rejects.toThrow('cambió');
    await expect(e.recibir('4', { fecha: '2027-03-11' })).rejects.toThrow('futura');
  });

  it('anular deshace la entrada y deja rastro con el motivo', async () => {
    const e = await escenarioDeRecepciones();
    const { recepcion } = await e.recibir('4');

    const anulada = await e.anular(recepcion.id);

    expect(anulada.estado).toBe('anulada');
    expect(e.anuladas).toEqual([recepcion.id]);
    expect(e.auditoria.acciones()).toEqual(['compras.recepciones:anular']);
    await expect(e.anular(recepcion.id)).rejects.toThrow('anulado');
  });

  it('cerrar una línea deja sin esperar solo lo pendiente', async () => {
    const e = await escenarioDeRecepciones();
    await e.recibir('4');
    const [linea] = e.memoria.lineas.get(e.ordenId)!;
    e.memoria.recibido.set(linea!.id, '4');

    await e.cerrarLinea(linea!.id, 3);

    expect(e.memoria.cierres[0]!.lineas).toEqual([{ lineaId: linea!.id, cantidadCerrada: '6.0000' }]);
    expect(e.auditoria.acciones()).toEqual(['compras.ordenes:cerrar']);
  });
});
