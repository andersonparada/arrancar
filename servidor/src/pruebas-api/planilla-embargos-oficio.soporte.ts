/** PL-EMB-1, paso 2: lo que comparten las pruebas del oficio de los embargos. */
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS, embargoDe } from './planilla-descuentos.soporte.js';
import { empresaParaEmbargos, type EmpresaParaEmbargos } from './planilla-embargos-segunda-persona.soporte.js';

/** Una empresa nueva por letra: cada caso que necesita una persona sin órdenes pide la suya. */
export function empresasDeOficio(entorno: EntornoApi, prefijo: string) {
  let cuantas = 0;
  return () => empresaParaEmbargos(entorno, `${prefijo} ${'abcdefgh'[cuantas++]}`);
}

export const crearEmbargoEn = (empresa: EmpresaParaEmbargos, cambios: Record<string, unknown> = {}) =>
  empresa.cuenta.propietario.post(RUTA_DE_DESCUENTOS, embargoDe(empresa.escenario, cambios));

export const alimentosDe = (cambios: Record<string, unknown> = {}) => ({
  clase: 'embargo_alimentos',
  expediente: '01234-2026-00002',
  ...cambios,
});

export const filaDeLaOrden = async (descuentoId: string) => {
  const [fila] = await comoPropietario<Record<string, unknown>>(
    'select * from planilla.ordenes_de_embargo where descuento_id = $1',
    [descuentoId],
  );
  return fila!;
};

export const codigosDe = (cuerpo: { advertencias: Array<{ codigo: string }> }) =>
  cuerpo.advertencias.map((aviso) => aviso.codigo);
