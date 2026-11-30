import { describe, expect, it } from 'vitest';
import { veTodasLasCajas } from './ve-todas-las-cajas.js';

const rol = (accesoTotal: boolean, permisos: string[] = []) => ({ rolId: 'r', nombre: 'Rol', accesoTotal, permisos });

describe('veTodasLasCajas', () => {
  it('sí con un rol de acceso total, con ver-todas en un rol o como permiso directo', () => {
    expect(veTodasLasCajas({ roles: [rol(true)], directos: [] })).toBe(true);
    expect(veTodasLasCajas({ roles: [rol(false, ['cuentas-por-cobrar.cajas.ver-todas'])], directos: [] })).toBe(true);
    expect(veTodasLasCajas({ roles: [], directos: ['cuentas-por-cobrar.cajas.ver-todas'] })).toBe(true);
  });

  it('no con solo ver, o sin nada', () => {
    expect(veTodasLasCajas({ roles: [rol(false, ['cuentas-por-cobrar.cajas.ver'])], directos: [] })).toBe(false);
    expect(veTodasLasCajas({ roles: [], directos: [] })).toBe(false);
  });
});
