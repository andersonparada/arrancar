import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarSesion } from '../../almacenes/sesion';
import { apiAvisosDeLaCuenta, type AvisosPendientes } from '../../servicios/avisos-de-la-cuenta.api';
import { apiSesion, type ResumenSesion } from '../../servicios/sesion.api';
import { usarAvisosDeLaCuenta } from './usar-avisos-de-la-cuenta';

const empresa = { id: 'e1', nombre: 'Una', cuentaId: 'c', cuentaNombre: 'C' };
const resumen = {
  usuario: { id: 'u', usuario: 'duena', nombre: 'Dueña', esSuperacceso: false },
  empresa,
  roles: [],
  modulosActivos: [],
  permisos: [],
  configuracion: {},
  empresasDisponibles: [empresa],
} as ResumenSesion;
const pendientes = { avisos: [{ id: 'a' }], personas: null } as unknown as AvisosPendientes;

async function entrar(cambios: Partial<ResumenSesion['usuario']> = {}) {
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue({ ...resumen, usuario: { ...resumen.usuario, ...cambios } });
  await usarSesion().cargar();
  const pantalla = usarAvisosDeLaCuenta();
  await new Promise((listo) => setTimeout(listo));
  return pantalla;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.restoreAllMocks();
});

describe('los avisos de la cuenta', () => {
  it('se muestran al entrar y «Entendido» vuelve a pedirlos', async () => {
    const listar = vi.spyOn(apiAvisosDeLaCuenta, 'listar').mockResolvedValue(pendientes);
    const entender = vi.spyOn(apiAvisosDeLaCuenta, 'entender').mockResolvedValue(undefined);
    const pantalla = await entrar();
    expect(pantalla.lista.value).toHaveLength(1);
    listar.mockResolvedValue({ avisos: [], personas: null });

    await pantalla.entender('a');

    expect(entender).toHaveBeenCalledWith('a');
    expect(pantalla.lista.value).toEqual([]);
  });

  it('soporte no los pide', async () => {
    const listar = vi.spyOn(apiAvisosDeLaCuenta, 'listar').mockResolvedValue(pendientes);

    await entrar({ esSuperacceso: true });

    expect(listar).not.toHaveBeenCalled();
  });
});
