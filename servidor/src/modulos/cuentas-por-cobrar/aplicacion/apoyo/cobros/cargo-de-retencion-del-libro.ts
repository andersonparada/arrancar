import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { elegirCargoDeLaRetencion, type CargoCandidato } from '../../../dominio/cobros/cargo-de-la-retencion.js';
import { RetencionDeOtroCargo } from '../../../dominio/cobros/errores-de-cobros.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { PeticionDeCobro } from './peticion-de-cobro.js';

/** Una retención que Libro de ventas tiene sobre un documento suyo, con lo que este cobro ya pone en cada cargo. */
export interface RetencionDeUnDocumento {
  documentoId: string;
  montoCentavos: number;
  /** El cargo que dijo el usuario; sin él se elige. */
  cargoId: string | undefined;
  indice: number;
  retenidas: ReadonlyArray<{ cargoId: string; montoCentavos: number }>;
}

/** Lo que este cobro ya le baja a un cargo: dinero, otras retenciones y diferencias perdonadas. */
function ocupadoEn(pedido: PeticionDeCobro, retencion: RetencionDeUnDocumento, cargoId: string): number {
  const escritas = [...pedido.aplicaciones, ...(pedido.diferenciasMenores ?? [])]
    .filter((linea) => linea.cargoId === cargoId)
    .map(({ monto }) => aCentavos(monto));
  const retenidas = retencion.retenidas.filter((linea) => linea.cargoId === cargoId);
  return [...escritas, ...retenidas.map(({ montoCentavos }) => montoCentavos)].reduce((total, c) => total + c, 0);
}

/**
 * El cargo del que se descuenta una retención de un documento del libro: una factura puede tener más de un cargo (lo que
 * vuelve a la bandeja se ingresa aparte) y la retención vale en cualquiera de los vigentes del mismo cliente.
 */
export class CargoDeRetencionDelLibro {
  constructor(private readonly consultas: Pick<ConsultasDeDocumentos, 'cargosVigentesDelDocumento'>) {}

  /** @throws RetencionDeOtroCargo, RetencionNoCabeEnNingunCargo, RetencionMayorQueElSaldo */
  async de(pedido: PeticionDeCobro, retencion: RetencionDeUnDocumento): Promise<DocumentoPorCobrar> {
    const { documentoId, cargoId, indice } = retencion;
    const vigentes = (await this.consultas.cargosVigentesDelDocumento(documentoId)).filter(
      ({ documento }) => documento.clienteId === pedido.clienteId,
    );
    if (cargoId !== undefined) {
      const pedidoPorElUsuario = vigentes.find(({ documento }) => documento.id === cargoId);
      if (!pedidoPorElUsuario) throw new RetencionDeOtroCargo(indice);
      return pedidoPorElUsuario.documento;
    }
    const candidatos = vigentes.map(({ documento, saldoCentavos }): CargoCandidato => {
      const libreCentavos = saldoCentavos - ocupadoEn(pedido, retencion, documento.id);
      return { documento, saldoCentavos, libreCentavos };
    });
    const [primero, ...resto] = candidatos;
    if (!primero) throw new RetencionDeOtroCargo(indice);
    return elegirCargoDeLaRetencion([primero, ...resto], retencion.montoCentavos);
  }
}
