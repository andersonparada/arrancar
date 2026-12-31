import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { lineasFacturables } from '../../../../dominio/documento-por-certificar.js';
import { ServicioSinCobrar } from '../../../../dominio/errores-de-facturas.js';
import { avisosDeLaSustituta, esDeOtroMes } from '../../../../dominio/rechazada-de-otro-mes.js';
import { lineasParaElLibro } from '../../../../dominio/venta-con-factura.js';
import type { ConsultasDeDocumentos } from '../../../puertos/puertos-de-consultas.js';
import type { VentasPorCertificar } from '../../../puertos/puertos-de-certificacion-de-venta.js';
import type { RevisionDelMes } from '../../../puertos/puertos-de-facturas.js';

export interface DependenciasDelMes {
  porCertificar: VentasPorCertificar;
  revision: RevisionDelMes;
  cargos: Pick<ConsultasDeDocumentos, 'cargosVigentesDelDocumento'>;
}

export interface EmisionPorRevisar {
  ventaId: string;
  /** `AAAA-MM-DD`, la de la factura que sustituye. */
  fechaDeEmision: string;
  documentoDeLibroId: string | null;
}

/**
 * Lo que impide emitir en un mes posterior al de la entrega sin preguntar al contador, y lo que hay que avisar.
 * @throws ServicioSinCobrar o CambioDeRegimenEntreMeses
 */
export async function revisarMesDelImpuesto(
  dependencias: DependenciasDelMes,
  operador: Operador,
  { ventaId, fechaDeEmision, documentoDeLibroId }: EmisionPorRevisar,
): Promise<string[]> {
  const factura = await dependencias.porCertificar.leer(ventaId);
  const fechaDelImpuesto = factura.fechaDeEntrega!;
  if (esDeOtroMes(fechaDelImpuesto, fechaDeEmision)) {
    const lineas = lineasFacturables(factura.lineas);
    const { hayServicios } = await dependencias.revision.revisarMesDelImpuesto(operador, {
      ...{ fechaDelImpuesto, fechaDeEmision },
      lineas: lineasParaElLibro(
        lineas,
        lineas.map((linea) => linea.totalCentavos),
      ),
    });
    const sinCobrar = documentoDeLibroId
      ? await debe(dependencias, documentoDeLibroId)
      : factura.pagadoCentavos < factura.totalCentavos;
    if (hayServicios && sinCobrar) throw new ServicioSinCobrar();
  }
  return avisosDeLaSustituta(fechaDelImpuesto, fechaDeEmision);
}

async function debe({ cargos }: DependenciasDelMes, documentoDeLibroId: string): Promise<boolean> {
  return (await cargos.cargosVigentesDelDocumento(documentoDeLibroId)).some((cargo) => cargo.saldoCentavos > 0);
}
