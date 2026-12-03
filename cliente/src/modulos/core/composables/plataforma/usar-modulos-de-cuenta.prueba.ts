import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '../../almacenes/avisos';
import { apiPlataforma, type EstadoModulo } from '../../servicios/plataforma.api';
import { usarModulosDeCuenta } from './usar-modulos-de-cuenta';

const modulo = (aviso: string | null): EstadoModulo => ({
  clave: 'contabilidad',
  nombre: 'Contabilidad',
  descripcion: '',
  esencial: false,
  dependeDe: [],
  avisoAlDesactivar: aviso,
  activo: true,
});

describe('apagar un módulo de la cuenta', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  async function intentar(aviso: string | null, acepta: boolean) {
    const desactivar = vi.spyOn(apiPlataforma, 'desactivarModulo').mockResolvedValue([]);
    vi.spyOn(apiPlataforma, 'modulosDeCuenta').mockResolvedValue([]);
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(acepta);
    const pantalla = usarModulosDeCuenta();
    await pantalla.abrir({ id: 'c1', nombre: 'C', activa: true, totalEmpresas: 1, creadoEn: '' });
    await pantalla.cambiar(modulo(aviso), false);
    return { desactivar, confirmar };
  }

  it('muestra el aviso del módulo y desactiva si se acepta', async () => {
    const { desactivar, confirmar } = await intentar('Aviso', true);

    expect(confirmar).toHaveBeenCalledWith(expect.objectContaining({ mensaje: 'Aviso' }));
    expect(desactivar).toHaveBeenCalledWith('c1', 'contabilidad');
  });

  it('no desactiva si se rechaza el aviso', async () => {
    const { desactivar } = await intentar('Aviso', false);

    expect(desactivar).not.toHaveBeenCalled();
  });

  it('sin aviso desactiva sin preguntar', async () => {
    const { desactivar, confirmar } = await intentar(null, false);

    expect(confirmar).not.toHaveBeenCalled();
    expect(desactivar).toHaveBeenCalled();
  });
});
