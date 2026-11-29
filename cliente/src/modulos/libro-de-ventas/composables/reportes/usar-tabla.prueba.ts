import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const obtener = vi.hoisted(() => vi.fn());
vi.mock('../../servicios/reportes.api', () => ({ apiReportes: { obtener, exportar: vi.fn() } }));

import { usarTabla } from './usar-reportes';

describe('usarTabla', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('guarda el fallo, deja de cargar y lo limpia al reintentar o cambiar de reporte', async () => {
    obtener.mockRejectedValueOnce(new Error('Error del servidor.'));
    const { tabla, cargando, fallo, cargar, olvidar } = usarTabla();
    await cargar('debito-fiscal', {} as never);
    expect(tabla.value).toBeNull();
    expect(cargando.value).toBe(false);
    expect(fallo.value).toBe('Error del servidor.');
    olvidar();
    expect(fallo.value).toBeNull();
  });
});
