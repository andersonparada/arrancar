import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '../almacenes/avisos';
import { usarSubidaDeDocumento } from './usar-subida-de-documento';

const pdf = new File(['x'], 'escritura.pdf', { type: 'application/pdf' });

describe('usarSubidaDeDocumento', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('sube, avisa y vuelve a pedir los datos', async () => {
    const enviar = vi.fn().mockResolvedValue({});
    const alTerminar = vi.fn().mockResolvedValue(undefined);
    const { subir, enCurso } = usarSubidaDeDocumento(enviar, alTerminar, 'Escritura subida.');
    await subir('i1', pdf);
    expect(enviar).toHaveBeenCalledWith('i1', pdf);
    expect(alTerminar).toHaveBeenCalledOnce();
    expect(enCurso.value).toBeNull();
    expect(usarAvisos().avisos.map((a) => a.mensaje)).toEqual(['Escritura subida.']);
  });

  it('no envía un archivo que no sirve y dice cómo corregirlo', async () => {
    const enviar = vi.fn();
    const { subir } = usarSubidaDeDocumento(enviar, vi.fn(), 'Listo.');
    await subir('i1', new File(['x'], 'a.docx', { type: 'application/msword' }));
    expect(enviar).not.toHaveBeenCalled();
    expect(usarAvisos().avisos[0]?.mensaje).toContain('PDF o fotos');
  });

  it('muestra el mensaje del servidor si falla y deja volver a intentar', async () => {
    const enviar = vi.fn().mockRejectedValue(new Error('El PDF está dañado.'));
    const { subir, enCurso } = usarSubidaDeDocumento(enviar, vi.fn().mockResolvedValue(undefined), 'Listo.');
    await subir('i1', pdf);
    expect(usarAvisos().avisos.map((a) => a.mensaje)).toEqual(['El PDF está dañado.']);
    expect(enCurso.value).toBeNull();
  });
});
