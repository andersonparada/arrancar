import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { apiDocumentosDeRespaldo } from '../../servicios/documentos-de-respaldo.api';
import { usarDocumentosDeRespaldo } from './usar-documentos-de-respaldo';

const PAPEL = { id: 'd1', clase: 'otro' as const, numero: '7', fecha: '2026-01-01', emitidoPor: 'Notario' };

function llenar(controlador: ReturnType<typeof usarDocumentosDeRespaldo>, archivo: File | null) {
  controlador.abrir();
  controlador.edicion.value = { ...controlador.edicion.value, ...PAPEL, archivo };
}

describe('agregar un papel con su archivo', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('crea el papel y sube el archivo a ese papel', async () => {
    vi.spyOn(apiDocumentosDeRespaldo, 'agregar').mockResolvedValue({ ...PAPEL, archivoId: null });
    const subir = vi.spyOn(apiDocumentosDeRespaldo, 'subirArchivo').mockResolvedValue({} as never);
    const controlador = usarDocumentosDeRespaldo(
      'traslado',
      () => 't1',
      async () => {},
    );
    const archivo = new File(['x'], 'guia.jpg', { type: 'image/jpeg' });
    llenar(controlador, archivo);
    await controlador.guardar();
    expect(subir).toHaveBeenCalledWith('traslado', { id: 't1', documentoId: 'd1' }, archivo);
  });

  it('sin archivo solo crea el papel', async () => {
    vi.spyOn(apiDocumentosDeRespaldo, 'agregar').mockResolvedValue({ ...PAPEL, archivoId: null });
    const subir = vi.spyOn(apiDocumentosDeRespaldo, 'subirArchivo');
    const controlador = usarDocumentosDeRespaldo(
      'baja',
      () => 'b1',
      async () => {},
    );
    llenar(controlador, null);
    await controlador.guardar();
    expect(subir).not.toHaveBeenCalled();
  });
});
