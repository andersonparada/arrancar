import type { ParcelaDelContrato } from '../../../dominio/datos-de-contrato.js';
import { ParcelaDeContratoDeOtraLocalidad, ParcelasDeContratoInvalidas } from '../../../dominio/errores-de-contrato.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';

const SUPERFICIE = /^\d{1,12}(\.\d{1,2})?$/;

function exigirFormaDeLasParcelas(parcelas: ParcelaDelContrato[]): void {
  if (parcelas.length === 0) throw new ParcelasDeContratoInvalidas('Elija al menos una parcela para el contrato.');
  if (new Set(parcelas.map(({ parcelaId }) => parcelaId)).size !== parcelas.length) {
    throw new ParcelasDeContratoInvalidas('Una parcela no puede repetirse en el mismo contrato.');
  }
  for (const { superficieM2 } of parcelas) {
    if (superficieM2 !== null && (!SUPERFICIE.test(superficieM2) || Number(superficieM2) <= 0)) {
      throw new ParcelasDeContratoInvalidas('Los m² de una parcela del contrato son un número mayor que cero.');
    }
  }
}

/**
 * Las parcelas del contrato: al menos una, sin repetir, todas de la localidad del contrato y que el operador ve (así
 * el alcance por localidad también protege el contrato; la base lo repite con la llave compuesta).
 * @throws ParcelasDeContratoInvalidas si no hay, se repiten o los m² no sirven.
 * @throws RecursoNoEncontrado si una parcela no existe o el operador no la ve.
 * @throws ParcelaDeContratoDeOtraLocalidad si alguna es de otra localidad.
 */
export async function exigirParcelasDelContrato(
  dependencias: Pick<DependenciasDeContratos, 'consultas'>,
  contrato: { localidadId: string; parcelas: ParcelaDelContrato[] },
): Promise<void> {
  exigirFormaDeLasParcelas(contrato.parcelas);
  for (const { parcelaId } of contrato.parcelas) {
    const parcela = await dependencias.consultas.obtener(parcelaId);
    if (parcela.localidadId !== contrato.localidadId) throw new ParcelaDeContratoDeOtraLocalidad(parcela.codigo);
  }
}
