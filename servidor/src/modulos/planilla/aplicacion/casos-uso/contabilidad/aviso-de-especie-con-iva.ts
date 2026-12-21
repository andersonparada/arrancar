import type { ContextoEmpresa } from '../../../../core/compartido/aplicacion/contexto-empresa.js';
import type { PoliticaContable, RegimenDeIvaDeLaEmpresa } from '../../puertos/puertos-de-provisiones.js';

const AVISO_DE_ESPECIE_CON_IVA =
  'La especie entregada al personal puede causar IVA (Ley del IVA, art. 3, num. 6): el contador debe emitir la factura o la autofactura.';

const AVISO_SIN_REGIMEN =
  'La especie entregada al personal puede causar IVA (Ley del IVA, art. 3, num. 6) y no se pudo leer el régimen de IVA de la empresa: verifique su régimen de IVA.';

const PEQUENOS_CONTRIBUYENTES = ['pequeno_contribuyente', 'pequeno_contribuyente_electronico'];

/**
 * El aviso del IVA de la especie (Planilla solo avisa, no calcula). Con `especie_con_iva = segun_regimen` lee el régimen de
 * la empresa por el mediador: el general avisa, el pequeño contribuyente no, y si no se puede leer avisa que verifique.
 */
export async function avisoDeEspecieConIva(
  regimen: RegimenDeIvaDeLaEmpresa,
  datos: { operador: ContextoEmpresa; politica: Pick<PoliticaContable, 'especieConIva'>; fecha: string },
): Promise<string[]> {
  const { especieConIva } = datos.politica;
  if (especieConIva === 'si') return [AVISO_DE_ESPECIE_CON_IVA];
  if (especieConIva === 'no') return [];
  const delRegimen = await regimen.regimenIva(datos.operador, datos.fecha);
  if (delRegimen === null) return [AVISO_SIN_REGIMEN];
  if (PEQUENOS_CONTRIBUYENTES.includes(delRegimen)) return [];
  return delRegimen === 'general' ? [AVISO_DE_ESPECIE_CON_IVA] : [AVISO_SIN_REGIMEN];
}
