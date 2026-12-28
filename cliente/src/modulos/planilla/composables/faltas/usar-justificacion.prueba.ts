import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiNovedades, type Novedad } from '../../servicios/novedades.api';
import { usarJustificacion } from './usar-justificacion';

const falta = { id: 'f1', trabajadorId: 't1', fecha: '2026-12-15', planillaId: null } as Novedad;

beforeEach(() => {
  setActivePinia(createPinia());
  vi.restoreAllMocks();
});

describe('reintentar «Justificar»', () => {
  it('manda la misma clave a la única operación, sin registrar ni anular por separado', async () => {
    const justificar = vi
      .spyOn(apiNovedades, 'justificar')
      .mockRejectedValueOnce(new Error('Sin conexión'))
      .mockResolvedValue({ caso: 'sin_planilla', planilla: null });
    const registrar = vi.spyOn(apiNovedades, 'registrarDeCampo');
    const anular = vi.spyOn(apiNovedades, 'anular');
    const ventana = usarJustificacion(async () => undefined);
    await ventana.abrir(falta, 'Juan Pérez');
    ventana.motivo.value = 'permiso_con_goce';

    await ventana.justificar();
    expect(ventana.error.value).toBe('Sin conexión');
    await ventana.justificar();

    const [primera, segunda] = justificar.mock.calls;
    expect(segunda).toEqual(primera);
    expect(ventana.hecho.value?.caso).toBe('sin_planilla');
    expect(registrar).not.toHaveBeenCalled();
    expect(anular).not.toHaveBeenCalled();
  });
});
