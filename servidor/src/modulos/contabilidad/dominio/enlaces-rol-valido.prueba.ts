import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROLES_DE_CUENTA } from '../../core/contratos/contabilidad.contratos.js';

/* §37.18, decisión 6: la migración que rehace `enlaces_rol_valido` suma los roles; no pierde los de la anterior. */

const rolesDe = (migracion: string): string[] => {
  const sql = readFileSync(new URL(`../migraciones/${migracion}.sql`, import.meta.url), 'utf8');
  const lista = sql.slice(sql.indexOf('ADD CONSTRAINT "enlaces_rol_valido"'));
  const [sentencia = ''] = lista.split('--> statement-breakpoint');
  return [...sentencia.matchAll(/'([a-z0-9_]+)'/g)].map((hallazgo) => hallazgo[1]!);
};

describe('el check enlaces_rol_valido', () => {
  const MIGRACIONES = [
    '0019_cu_ct_roles_de_cultivos',
    '0021_pl_8d_roles_de_asumida_y_danos',
    '0022_ct_inv_roles_de_inventario',
    '0031_ct_ori_g_costos_manuales_de_activos',
    '0036_vcj12_roles_de_ventas',
    '0037_vcj12_roles_del_dinero_guardado',
    '0042_ca6a_constancia_de_cierre',
    '0045_fel_c6_roles_de_certificacion',
    '0046_fel_c7_iva_pendiente_de_documentar',
    '0047_pro3_roles_de_produccion',
    '0048_fel_c11_devoluciones_por_regularizar',
    '0050_inv_merma_cuenta',
    '0052_lc_dp_roles',
    '0053_mll_b4_rol_por_facturar',
  ];
  const listas = MIGRACIONES.map(rolesDe);

  it('cada migración conserva todos los roles de la anterior', () => {
    const perdidos = listas.slice(1).flatMap((lista, i) => listas[i]!.filter((rol) => !lista.includes(rol)));
    expect(perdidos).toEqual([]);
  });

  it('admite exactamente los roles del contrato', () => {
    expect([...listas.at(-1)!].sort()).toEqual([...ROLES_DE_CUENTA].sort());
  });
});
