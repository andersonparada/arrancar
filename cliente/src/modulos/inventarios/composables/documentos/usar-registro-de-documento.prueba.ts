import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarRegistroDeDocumento } from './usar-registro-de-documento';

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeEach(() => setActivePinia(createPinia()));

describe('usarRegistroDeDocumento', () => {
  it('al volver a intentar retira el error del intento anterior y deja solo el nuevo', async () => {
    const avisos = usarAvisos();
    avisos.error('La existencia quedaría negativa el 2026-11-29.');
    const { registrar } = usarRegistroDeDocumento();

    await registrar({
      errores: () => ({ renglones: 'Escriba la cantidad.' }),
      resumen: () => '',
      titulo: 'Registrar salida',
      enviar: async () => {
        throw new Error('no debe enviarse');
      },
    });

    expect(avisos.avisos.map((aviso) => aviso.mensaje)).toEqual([
      'Revise los campos marcados: hay datos que faltan o están mal escritos.',
    ]);
  });
});
