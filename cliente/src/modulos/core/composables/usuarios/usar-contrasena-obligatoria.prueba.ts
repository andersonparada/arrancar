import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarSesion } from '../../almacenes/sesion';
import { apiSesion, type ResumenSesion } from '../../servicios/sesion.api';
import { apiUsuarios } from '../../servicios/usuarios.api';
import { usarContrasenaObligatoria } from './usar-contrasena-obligatoria';

const empresa = { id: 'e1', nombre: 'Una', cuentaId: 'c', cuentaNombre: 'C' };
const resumen = {
  usuario: { id: 'u', usuario: 'duena', nombre: 'Dueña', esSuperacceso: false, debeCambiarContrasena: true },
  empresa: null,
  roles: [],
  modulosActivos: [],
  permisos: [],
  configuracion: {},
  empresasDisponibles: [empresa, { ...empresa, id: 'e2' }],
} as ResumenSesion;

beforeEach(async () => {
  setActivePinia(createPinia());
  vi.restoreAllMocks();
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue(resumen);
  await usarSesion().cargar();
});

describe('el cambio obligatorio de la contraseña', () => {
  it('elige una empresa si hace falta, cambia la contraseña y vuelve a iniciar sesión', async () => {
    const elegir = vi.spyOn(apiSesion, 'cambiarEmpresa').mockResolvedValue({ ...resumen, empresa });
    const cambiar = vi.spyOn(apiUsuarios, 'cambiarMiContrasena').mockResolvedValue(undefined);
    const alSalir = vi.fn();
    const pantalla = usarContrasenaObligatoria(alSalir);
    Object.assign(pantalla.cambio, { contrasena: 'la-nueva-larga', contrasenaActual: 'temporal' });

    await pantalla.guardar();

    expect(elegir).toHaveBeenCalledWith('e1');
    expect(cambiar).toHaveBeenCalledWith('la-nueva-larga', 'temporal');
    expect(usarSesion().autenticado).toBe(false);
    expect(alSalir).toHaveBeenCalled();
  });

  it('en una cuenta nueva ofrece seguir en las empresas de las otras cuentas', async () => {
    const nueva = { ...empresa, id: 'e3', cuentaId: 'nueva' };
    const usuario = { ...resumen.usuario, contrasenaPendienteSoloAqui: true };
    vi.spyOn(apiSesion, 'obtener').mockResolvedValue({
      ...resumen,
      usuario,
      empresa: nueva,
      empresasDisponibles: [empresa, nueva],
    });
    await usarSesion().cargar();
    const elegir = vi.spyOn(apiSesion, 'cambiarEmpresa').mockResolvedValue({ ...resumen, empresa });
    const alSeguir = vi.fn();
    const pantalla = usarContrasenaObligatoria(vi.fn(), alSeguir);

    expect(pantalla.otrasEmpresas.value).toEqual([empresa]);
    await pantalla.seguirEn('e1');

    expect(elegir).toHaveBeenCalledWith('e1');
    expect(alSeguir).toHaveBeenCalled();
  });
});
