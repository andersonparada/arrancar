import { describe, expect, it } from 'vitest';
import { accionesSobreUsuario, avisoDeUsuarios, soloRecupera } from './lo-que-puede-soporte';

const abierta = { altaTerminada: false, recuperables: [] };
const terminada = { altaTerminada: true, recuperables: ['duena'] };
const nombre = () => 'Ana López';

describe('lo que se le ofrece a soporte', () => {
  it.each([null, abierta])('sin ser soporte o con el alta abierta, todo', (alta) => {
    expect(accionesSobreUsuario(alta, 'x', false)).toEqual({ administrar: true, contrasena: 'Cambiar contraseña' });
    expect(avisoDeUsuarios(alta, nombre)).toEqual([]);
    expect(soloRecupera(alta)).toBe(false);
  });

  it('terminada, solo restablece a quien el servidor dice', () => {
    expect(accionesSobreUsuario(terminada, 'duena', false)).toEqual({
      administrar: false,
      contrasena: 'Restablecer contraseña',
    });
    expect(accionesSobreUsuario(terminada, 'otro', false)).toEqual({ administrar: false, contrasena: null });
  });

  it('su propia contraseña la cambia siempre', () => {
    expect(accionesSobreUsuario(terminada, 'soporte', true).contrasena).toBe('Cambiar contraseña');
  });

  it('avisa una vez, y agrega la salida si no hay a quién recuperar', () => {
    expect(avisoDeUsuarios(terminada, nombre)).toHaveLength(1);
    expect(avisoDeUsuarios({ altaTerminada: true, recuperables: [] }, nombre)[1]).toContain('acceso total');
  });

  it('con una cuenta suspendida dice a quién y qué hacer, no que lo haga la empresa', () => {
    const impedidos = [{ usuarioId: 'duena', motivo: 'Reactívela.' }];
    const lineas = avisoDeUsuarios({ altaTerminada: true, recuperables: [], impedidos }, nombre);
    expect(lineas.slice(1)).toEqual(['Ana López: Reactívela.']);
  });
});
