import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import type { FaltanteDelConteo, FichaDeConteo } from '../../servicios/conteos.api';
import { usarFaltantesDelConteo } from './usar-faltantes-del-conteo';

const registrarFaltante = vi.fn();
vi.mock('../../servicios/conteos.api', () => ({
  apiConteos: {
    faltantes: vi.fn().mockResolvedValue([]),
    registrarFaltante: (...datos: unknown[]) => registrarFaltante(...datos),
  },
}));

const ficha = ref({ id: 'c1', estado: 'cerrado', animalesContados: 3, fecha: '2026-12-01' } as FichaDeConteo);
const animal = { animalId: 'a1', arete: '0123', nombre: null } as unknown as FaltanteDelConteo;

beforeEach(() => {
  setActivePinia(createPinia());
  registrarFaltante.mockReset();
});

describe('faltantes del conteo', () => {
  it('al dar de baja guarda los avisos fiscales del servidor hasta que se cierran', async () => {
    const aviso = { codigo: 'iva_por_faltante', mensaje: 'Puede causar IVA por faltante.' };
    registrarFaltante.mockResolvedValue({ baja: {}, avisos: [aviso] });
    const despues = vi.fn().mockResolvedValue(undefined);
    const faltantes = usarFaltantesDelConteo(ficha, despues);
    faltantes.abrir(animal);
    faltantes.ventana.value.tipo = 'extravio';

    await faltantes.guardar();

    expect(faltantes.avisos.value).toEqual([aviso]);
    expect(despues).toHaveBeenCalled();
    faltantes.cerrarAvisos();
    expect(faltantes.avisos.value).toEqual([]);
  });

  it('sin avisos del servidor no queda ninguna ventana por cerrar', async () => {
    registrarFaltante.mockResolvedValue({ baja: {}, avisos: [] });
    const faltantes = usarFaltantesDelConteo(ficha, vi.fn().mockResolvedValue(undefined));
    faltantes.abrir(animal);
    faltantes.ventana.value.tipo = 'robo';
    await faltantes.guardar();
    expect(faltantes.avisos.value).toEqual([]);
  });
});
