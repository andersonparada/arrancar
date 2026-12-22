import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROLES_DE_CUENTA } from '../../core/contratos/contabilidad.contratos.js';

/* §37.18, decisión 6: la migración que rehace `enlaces_rol_valido` suma los roles; no pierde los de la anterior. */

const rolesDe = (migracion: string): string[] => {
  const sql = readFileSync(new URL(`../migraciones/${migracion}.sql`, import.meta.url), 'utf8');
  const lista = sql.slice(sql.indexOf('ADD CONSTRAINT "enlaces_rol_valido"'));
  return [...lista.matchAll(/'([a-z0-9_]+)'/g)].map((hallazgo) => hallazgo[1]!);
};

describe('el check enlaces_rol_valido', () => {
  const previos = rolesDe('0019_cu_ct_roles_de_cultivos');
  const nuevos = rolesDe('0020_pl_8d_roles_de_asumida_y_danos');

  it('conserva todos los roles de la migración anterior', () => {
    expect(previos.filter((rol) => !nuevos.includes(rol))).toEqual([]);
  });

  it('admite exactamente los roles del contrato', () => {
    expect([...nuevos].sort()).toEqual([...ROLES_DE_CUENTA].sort());
  });
});
