import { describe, expect, it } from 'vitest';
import { ROLES_DE_CUENTA } from '../../core/contratos/contabilidad.contratos.js';
import { DEFINICIONES_DE_ROLES } from './roles-de-enlace.js';
import { USO_DE_ROLES } from './uso-de-roles.js';

describe('la marca de cada rol de enlace', () => {
  it('cada rol del catálogo tiene su frase, que completa «Se usa cuando…»', () => {
    for (const rol of ROLES_DE_CUENTA) expect(USO_DE_ROLES[rol].seUsaCuando, rol).toMatch(/^[a-záéíóú].+\.$/);
  });

  it('un rol opcional nunca hace falta: sin él se contabiliza con otra regla', () => {
    const mal = ROLES_DE_CUENTA.filter((rol) => USO_DE_ROLES[rol].haceFalta && DEFINICIONES_DE_ROLES[rol].opcional);

    expect(mal).toEqual([]);
  });
});
