import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, reactive } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiSesion, type ResumenSesion } from '@/modulos/core/servicios/sesion.api';
import { apiLigas } from '../../servicios/ligas.api';
import { edicionVacia } from './edicion-de-documento';
import { usarLigaDelRegistro } from './usar-liga-del-registro';

beforeEach(async () => {
  setActivePinia(createPinia());
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue({
    permisos: ['libro-de-ventas.documentos.crear'],
    modulosActivos: ['cuentas-por-cobrar'],
  } as unknown as ResumenSesion);
  await usarSesion().cargar();
});
afterEach(() => vi.restoreAllMocks());

describe('aviso de ventas sin factura en el Libro de ventas', () => {
  it('cuenta las del cliente que dice el servidor, no toda la lista', async () => {
    const porLigar = vi.spyOn(apiLigas, 'porLigar').mockResolvedValue({
      ventas: [],
      enOtraCaja: 40,
      delCliente: 2,
      delDia: null,
    });
    const edicion = reactive(edicionVacia(new Date(2027, 0, 1)));
    edicion.clienteId = 'cliente';

    const liga = effectScope().run(() => usarLigaDelRegistro(edicion, async () => {}))!;
    await vi.waitFor(() => expect(liga.ventasDelCliente.value).toBe(2));

    expect(porLigar).toHaveBeenCalledWith('cliente', '2027-01-01');
  });
});
