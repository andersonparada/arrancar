import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiCaja } from '../servicios/caja.api';
import type { DatosDeLaCaja } from './usar-datos-de-la-caja';
import type { Autorizacion } from './usar-autorizacion';
import { usarRegistroDeMovimiento } from './usar-registro-de-movimiento';

const foto = { name: 'recibo.jpg', type: 'image/jpeg', size: 1000 } as File;
const registro = () => usarRegistroDeMovimiento({} as DatosDeLaCaja, {} as Autorizacion);

beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(apiCaja, 'subirComprobante').mockResolvedValue({ archivoId: 'a1' } as never);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('al terminar de subir el comprobante', () => {
  it('no toca los errores de los demás campos, así nada mueve la pantalla', async () => {
    const ventana = registro();
    ventana.errores.value = { monto: 'Escriba el monto.' };
    const antes = ventana.errores.value;
    await ventana.subirComprobante(foto);
    expect(ventana.errores.value).toBe(antes);
    expect(ventana.edicion.value.fotoArchivoId).toBe('a1');
    expect(usarAvisos().avisos).toEqual([]);
  });

  it('quita el error que tenía el comprobante', async () => {
    const ventana = registro();
    ventana.errores.value = { monto: 'Escriba el monto.', fotoArchivoId: 'Adjunte el comprobante.' };
    await ventana.subirComprobante(foto);
    expect(ventana.errores.value).toEqual({ monto: 'Escriba el monto.' });
  });
});
