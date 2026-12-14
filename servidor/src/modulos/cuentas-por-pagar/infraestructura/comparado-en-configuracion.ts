import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ComparadoEn } from '../dominio/tope-de-diferencia.js';

export const COMPARAR_TOPE_EN = 'cuentas-por-pagar.diferencias.comparar_tope_en';

/** Contra qué compara la empresa el tope de una diferencia (U-1): por omisión, el equivalente en quetzales. */
export function comparadoEnDeLaEmpresa({ cuentaId, empresaId }: ContextoEmpresa): Promise<ComparadoEn> {
  return configuracion.lector.obtener<ComparadoEn>(COMPARAR_TOPE_EN, { cuentaId, empresaId });
}
