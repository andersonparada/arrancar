import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import type { Jornada } from '../../servicios/jornadas.api';
import { personaNueva } from '../trabajadores/edicion-de-alta-rapida';
import type { ParteEnEdicion } from './edicion-de-reparto';

const permisos = new Set<string>();
const api = vi.hoisted(() => ({
  posiblesDuplicados: vi.fn().mockResolvedValue({ posibles: [false] }),
  repartir: vi.fn().mockResolvedValue({ jornada: {}, avisos: [] }),
}));

vi.mock('../../servicios/jornadas.api', () => ({ apiJornadas: api }));
vi.mock('@/modulos/core/almacenes/sesion', () => ({
  usarSesion: () => ({
    puede: (permiso: string) => permisos.has(permiso),
    config: (_: string, predeterminado: unknown) => predeterminado,
  }),
}));
vi.mock('@/modulos/core/almacenes/avisos', () => ({
  usarAvisos: () => ({ confirmar: vi.fn().mockResolvedValue(true), error: vi.fn(), cerrarErrores: vi.fn() }),
}));

const { usarEnvioDelReparto } = await import('./usar-envio-del-reparto');

const jornada = { id: 'j', fecha: '2026-12-15', repartidaEn: null, cuadrillaNombre: 'Carga' } as unknown as Jornada;
const nueva: ParteEnEdicion = {
  clave: 'nueva-1',
  trabajadorId: null,
  nombre: '',
  jornales: '1',
  unidades: '',
  sePagaPor: 'tarea',
  tipoDePago: null,
  cobraLasUnidades: true,
  conAusencia: false,
  nueva: personaNueva(1),
};

const guardar = () => usarEnvioDelReparto(ref(jornada), ref([nueva])).guardar();

describe('el envío del reparto', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    permisos.clear();
  });

  it('sin permiso de registrar trabajadores no busca parecidos en la empresa', async () => {
    await guardar();

    expect(api.posiblesDuplicados).not.toHaveBeenCalled();
    expect(api.repartir).toHaveBeenCalledOnce();
  });

  it('con el permiso los revisa antes de guardar', async () => {
    permisos.add('planilla.trabajadores.crear');

    await guardar();

    expect(api.posiblesDuplicados).toHaveBeenCalledOnce();
  });
});
