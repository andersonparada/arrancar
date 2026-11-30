import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { Baja } from '../../servicios/bajas.api';

const baja = { id: 'b1', estado: 'vigente', tieneActa: false, tieneDenuncia: false, tipoDeActa: 'administrativa' };
const apiFalsa = vi.hoisted(() => ({ obtener: vi.fn(), subirActa: vi.fn(), subirDenuncia: vi.fn() }));
vi.mock('../../servicios/bajas.api', () => ({ apiBajas: apiFalsa }));

import { usarActaDeBaja } from './usar-acta-de-baja';

const pdf = new File(['x'], 'acta.pdf', { type: 'application/pdf' });

beforeEach(() => {
  setActivePinia(createPinia());
  apiFalsa.obtener.mockResolvedValue(baja as Baja);
});

describe('subir el acta firmada', () => {
  it('muestra el rechazo del servidor aunque traiga detalles en arreglo', async () => {
    apiFalsa.subirActa.mockRejectedValue(
      new ErrorApi(400, {
        codigo: 'pdf_con_contenido_activo',
        mensaje: 'El PDF trae formularios.',
        detalles: ['formularios'],
      }),
    );
    const { documentos, baja: actual } = usarActaDeBaja('b1');
    actual.value = baja as Baja;

    await documentos.subir('acta', pdf);

    expect(documentos.error.value).toBe('El PDF trae formularios.');
    expect(documentos.enviando.value).toBe(false);
  });

  it('guarda la baja que devuelve el servidor y limpia el error', async () => {
    apiFalsa.subirActa.mockResolvedValue({ ...baja, tieneActa: true } as Baja);
    const { documentos, baja: actual } = usarActaDeBaja('b1');
    actual.value = baja as Baja;

    await documentos.subir('acta', pdf);

    expect(documentos.error.value).toBeUndefined();
  });
});
