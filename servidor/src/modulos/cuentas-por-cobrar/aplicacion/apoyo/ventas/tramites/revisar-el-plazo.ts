import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { exigirPlazoDeAnulacion } from '../../../../dominio/tramite-fel.js';
import type { VentaParaAnular } from '../../../puertos/puertos-de-ventas.js';
import type { DependenciasDeTramites } from './dependencias-de-tramites.js';

interface Revision {
  operador: Operador;
  venta: VentaParaAnular;
  hoy: string;
}

/**
 * Que el libro deje anular la factura y que la SAT todavía la admita. @returns lo que hay que avisar.
 * @throws PlazoDeAnulacionVencido, DocumentoConNotasVigentes o PeriodoDeclarado
 */
export async function revisarElPlazo(
  { certificaciones, anulaciones, ventasCertificadas, plazoDeAnulacion }: DependenciasDeTramites,
  { operador, venta, hoy }: Revision,
): Promise<string[]> {
  const certificacion = (await certificaciones.buscar(venta.certificacionId!))!;
  const { venceEl, avisos } = await anulaciones.revisarEnElLibro(operador, certificacion.documentoDeLibroId!);
  const { receptor } = (await ventasCertificadas.leer(venta.id))!;
  exigirPlazoDeAnulacion({
    ...{ hoy, venceEl, fechaDeEmision: certificacion.fechaDeEmision },
    esConsumidorFinal: receptor.clase === 'cf',
    diasParaConsumidorFinal: await plazoDeAnulacion.diasParaConsumidorFinal(operador),
  });
  return avisos;
}
