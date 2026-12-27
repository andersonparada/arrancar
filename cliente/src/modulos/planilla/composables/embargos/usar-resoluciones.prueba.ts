import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiDescuentos, type Descuento } from '../../servicios/descuentos.api';
import { apiEmbargos, type ResumenDeResoluciones } from '../../servicios/embargos.api';
import { usarResoluciones } from './usar-resoluciones';

const orden = (id: string, trabajadorId: string) => ({ id, trabajadorId, clase: 'embargo_comun' }) as Descuento;
const resumen = { resoluciones: [], pendientes: [], porSolicitar: '0.00' } as unknown as ResumenDeResoluciones;

const pantalla = () =>
  usarResoluciones({ nombreDe: (id) => (id === 'ta' ? 'Ana' : 'Berta'), alCambiar: async () => {}, alTerminar: null });

describe('la ventana de resoluciones con respuestas en desorden', () => {
  let soltarLaPrimera: () => void;

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.spyOn(usarSesion(), 'puede').mockReturnValue(true);
    vi.spyOn(apiDescuentos, 'listar').mockResolvedValue([]);
    vi.spyOn(apiEmbargos, 'retenidoDeMas').mockResolvedValue({ lineas: [] });
    const atrasada = new Promise<ResumenDeResoluciones>((resolver) => (soltarLaPrimera = () => resolver(resumen)));
    vi.spyOn(apiEmbargos, 'resoluciones').mockImplementation((id) =>
      id === 'a' ? atrasada : Promise.resolve(resumen),
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it('lo de la orden que se cerró no llega a la que está abierta', async () => {
    const ventana = pantalla();
    const primera = ventana.abrir(orden('a', 'ta'));
    ventana.cerrar();
    await ventana.abrir(orden('b', 'tb'));

    soltarLaPrimera();
    await primera;

    expect(ventana.deMas.orden.value).toEqual({ descuentoId: 'b', persona: 'Berta' });
    expect(apiEmbargos.retenidoDeMas).not.toHaveBeenCalledWith('a');
  });
});
