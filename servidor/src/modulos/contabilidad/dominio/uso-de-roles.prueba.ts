import { describe, expect, it } from 'vitest';
import { ROLES_DE_CUENTA } from '../../core/contratos/contabilidad.contratos.js';
import { DEFINICIONES_DE_ROLES } from './roles-de-enlace.js';
import { USO_DE_ROLES } from './uso-de-roles.js';

/**
 * Los 31 «Hace falta» del dictamen de `contador-guatemala` del 2026-12-25 y «Ajustes de ejercicios anteriores», que
 * desde el cierre anual se exige para cerrar el año (QA-19).
 */
const HACEN_FALTA = `
  puente_de_apertura resultado_del_ejercicio resultados_acumulados ajustes_de_ejercicios_anteriores proveedores gasto_por_concepto
  perdidas_no_deducibles otros_ingresos cuenta_bancaria concepto_bancario caja_chica anticipos_por_liquidar
  clientes ingresos_por_ventas valores_por_depositar planilla_administracion sueldos_por_pagar
  cuotas_de_seguridad_social_por_pagar provision_aguinaldo provision_bono_14 provision_vacaciones activo_fijo
  depreciacion_acumulada gasto_de_depreciacion inventario puente_compras_de_inventario costo_de_ventas
  cultivos_en_proceso diferencial_realizado_ganancia diferencial_realizado_perdida diferencial_no_realizado_ganancia
  diferencial_no_realizado_perdida
`
  .trim()
  .split(/\s+/);

describe('la marca de cada rol de enlace', () => {
  it('cada rol del catálogo tiene su frase, que completa «Se usa cuando…»', () => {
    for (const rol of ROLES_DE_CUENTA) expect(USO_DE_ROLES[rol].seUsaCuando, rol).toMatch(/^[a-záéíóú].+\.$/);
  });

  it('un rol opcional nunca hace falta: sin él se contabiliza con otra regla', () => {
    const mal = ROLES_DE_CUENTA.filter((rol) => USO_DE_ROLES[rol].haceFalta && DEFINICIONES_DE_ROLES[rol].opcional);

    expect(mal).toEqual([]);
  });

  it('cada rol del catálogo tiene su marca, y ningún rol sobra', () => {
    expect(Object.keys(USO_DE_ROLES).sort()).toEqual([...ROLES_DE_CUENTA].sort());
    for (const rol of ROLES_DE_CUENTA) expect(typeof USO_DE_ROLES[rol].haceFalta, rol).toBe('boolean');
  });

  it('los que hacen falta son los del dictamen del contador', () => {
    const hacenFalta = ROLES_DE_CUENTA.filter((rol) => USO_DE_ROLES[rol].haceFalta).sort();

    expect(hacenFalta).toEqual([...HACEN_FALTA].sort());
  });
});
