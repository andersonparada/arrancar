import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiTerceros, type Tercero } from '../servicios/terceros.api';
import { usarFormularioDeTercero } from './usar-formulario-de-tercero';

beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(usarSesion(), 'puede').mockReturnValue(true);
});

describe('anotar un dato de la persona desde otra pantalla', () => {
  it('guarda sus datos sin volverla cliente', async () => {
    const actualizar = vi.spyOn(apiTerceros, 'actualizar').mockResolvedValue({ id: 't1' } as Tercero);
    const asignar = vi.spyOn(apiTerceros, 'asignarCliente');
    const formulario = usarFormularioDeTercero('cliente', 't1', { soloDatos: true });

    expect(await formulario.guardar()).toBe('t1');
    expect(actualizar).toHaveBeenCalledOnce();
    expect(asignar).not.toHaveBeenCalled();
  });
});
