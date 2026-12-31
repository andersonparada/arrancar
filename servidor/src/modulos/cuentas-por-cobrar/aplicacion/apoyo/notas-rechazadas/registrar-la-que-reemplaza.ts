import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SolicitudResuelta } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { esDeDebito } from '../../../dominio/nota-rechazada-por-la-sat.js';
import type { NotaRechazadaGuardada } from '../../puertos/puertos-de-notas-rechazadas.js';
import type { DependenciasDeNotasRechazadas } from './dependencias.js';

export interface NotaQueReemplaza {
  nota: NotaRechazadaGuardada;
  aviso: SolicitudResuelta;
  fechaDeEmision: string;
}

/**
 * La de débito toma el lugar del documento rechazado (el IVA no cambia de mes); la de crédito es un documento nuevo, que
 * rebaja en su propio mes sin volver a la cartera.
 */
export async function registrarEnElLibro(
  { libro, lecturas, documentos }: DependenciasDeNotasRechazadas,
  operador: Operador,
  { nota, aviso, fechaDeEmision }: NotaQueReemplaza,
): Promise<{ serie: string; numero: string; documentoId: string }> {
  const comunes = { serie: aviso.serie!, numero: aviso.numero!, autorizacionFel: aviso.autorizacion! };
  const { motivoDelMesDeclarado } = aviso;
  if (esDeDebito(nota.tipoDte)) {
    const documentoId = nota.documentoDeLibroId;
    const datos = { documentoId, ...comunes, fechaEmision: fechaDeEmision, motivoDelMesDeclarado };
    const numeracion = await libro.sustituir(operador, datos);
    await documentos.renumerarDelLibro(documentoId, numeracion);
    return { ...numeracion, documentoId };
  }
  const { clienteId, facturaId, receptor, lineas } = await lecturas.enElLibro(nota.documentoDeLibroId);
  return libro.registrarNota(operador, {
    ...{ tipoDte: nota.tipoDte as 'NCRE' | 'NABN', ...comunes, fechaEmision: fechaDeEmision, clienteId, receptor },
    ...{ documentoDeLaFacturaId: facturaId, ivaDelDteCentavos: aviso.dte!.ivaCentavos, lineas },
    ...{ motivoDelMesDeclarado, reemplazaNotaRechazada: true },
  });
}
