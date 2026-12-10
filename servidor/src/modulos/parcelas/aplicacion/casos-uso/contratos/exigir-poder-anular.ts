import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisarAnulacionDeContrato } from './aviso-de-cambio-de-contrato.js';
import { exigirSinCuotasConHistoria } from './contrato-para-auditar.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';

/**
 * Lo que se revisa antes de anular un contrato: que ningún módulo de rubro lo use (Cultivos, con renta devengada) y que
 * no tenga cuotas documentadas.
 * @throws ErrorEsperado de un módulo de rubro si no deja anularlo.
 * @throws ContratoConCuotasDocumentadas si alguna cuota está documentada.
 */
export async function exigirPoderAnular(
  dependencias: DependenciasDeContratos,
  operador: Operador,
  contratoId: string,
): Promise<void> {
  await avisarAnulacionDeContrato(dependencias, operador, contratoId);
  await exigirSinCuotasConHistoria(dependencias, operador, { contratoId, accion: 'anular' });
}
