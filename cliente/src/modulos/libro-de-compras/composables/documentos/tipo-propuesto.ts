import type { RegimenDeIvaDeProveedor } from '../../servicios/libro-de-compras.api';
import type { ProblemaDelFormulario } from './errores-del-registro';

/** El que trae un documento nuevo antes de saber quién factura. */
export const TIPO_POR_OMISION = 'FACT';

/** Los regímenes que facturan con su propio tipo de documento; los demás, con factura. */
const TIPO_DE_SU_REGIMEN: Partial<Record<RegimenDeIvaDeProveedor, string>> = {
  pequeno_contribuyente: 'FPEQ',
  primario: 'FARP',
  pecuario: 'FPEC',
};

/**
 * El tipo de documento al elegir al proveedor: el que corresponde a su régimen, mientras el usuario no haya escogido
 * otro a mano (`actual` sigue siendo el `propuesto` la vez anterior).
 */
export function tipoAlElegirProveedor(
  actual: string,
  propuesto: string,
  regimenIva: RegimenDeIvaDeProveedor | null,
): string {
  if (actual !== propuesto) return actual;
  return (regimenIva && TIPO_DE_SU_REGIMEN[regimenIva]) || TIPO_POR_OMISION;
}

/** Que el tipo no va con el proveedor se dice también junto al campo «Tipo de documento», mientras no se confirme. */
export const errorDeRegimenEnElTipo = (
  problema: ProblemaDelFormulario | null,
  confirmado: boolean,
): Record<string, string> => (problema?.tipo === 'regimen' && !confirmado ? { tipoDte: problema.mensaje } : {});
