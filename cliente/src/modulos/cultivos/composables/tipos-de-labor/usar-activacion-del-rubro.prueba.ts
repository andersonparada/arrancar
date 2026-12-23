import { beforeEach, describe, expect, it, vi } from 'vitest';

const avisos = { confirmar: vi.fn(), info: vi.fn(), exito: vi.fn(), error: vi.fn() };
const puede = vi.fn();
vi.mock('@/modulos/core/almacenes/avisos', () => ({ usarAvisos: () => avisos }));
vi.mock('@/modulos/core/almacenes/sesion', () => ({ usarSesion: () => ({ puede }) }));
vi.mock('../../servicios/rubros.api', () => ({ apiRubros: { actualizar: vi.fn() } }));

const { usarActivacionDelRubro } = await import('./usar-activacion-del-rubro');

const ensilado = { id: 'r1', nombre: 'Ensilado', orden: 1, activo: false };
const ofrecer = () => usarActivacionDelRubro(vi.fn())(ensilado);

describe('usarActivacionDelRubro', () => {
  beforeEach(() => vi.clearAllMocks());

  it('al preguntar dice que sin el rubro la labor no se podrá registrar', async () => {
    puede.mockReturnValue(true);

    await ofrecer();

    expect(avisos.confirmar.mock.calls[0]?.[0].mensaje).toContain(
      'Sin activar el rubro no se podrán registrar labores de este tipo',
    );
  });

  it('sin permiso de editar rubros avisa a quién pedírselo', async () => {
    puede.mockReturnValue(false);

    await ofrecer();

    expect(avisos.confirmar).not.toHaveBeenCalled();
    expect(avisos.info).toHaveBeenCalledWith(
      'Pida que activen el rubro «Ensilado» en Rubros; mientras tanto esta labor no se podrá registrar.',
    );
  });
});
