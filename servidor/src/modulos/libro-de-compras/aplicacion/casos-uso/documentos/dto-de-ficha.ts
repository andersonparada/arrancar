import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { accionesDeDocumento, type HechosDeUnDocumento } from '../../../dominio/baja-de-documento.js';
import { problemaParaRecibirFactura } from '../../../dominio/respaldo-de-recibo.js';
import { FAMILIAS_QUE_ADMITEN_NOTA_DE_DEBITO } from '../../../dominio/tipos-de-documento.js';
import type { DocumentoFichaDto, NotaDeFacturaDto } from '../../dto/documento-ficha.dto.js';
import type { DocumentoGuardado, NotaDeFactura } from '../../puertos/puertos-de-baja-de-documentos.js';
import { dtoDeDocumento } from './dto-de-documento.js';

/** Los hechos que deciden si se anula o se elimina: el estado, lo que dijo el destino y las notas. */
export function hechosDe({ estado, procesadoEnDestinoEn, notas }: DocumentoGuardado): HechosDeUnDocumento {
  return {
    anulado: estado === 'anulado',
    procesadoEnElDestino: procesadoEnDestinoEn !== null,
    notasVigentes: notas.filter((nota) => nota.estado === 'vigente').length,
    notasEnTotal: notas.length,
  };
}

function dtoDeNota(nota: NotaDeFactura): NotaDeFacturaDto {
  return {
    id: nota.id,
    tipo: nota.tipo,
    serie: nota.serie,
    numero: nota.numero,
    fechaEmision: nota.fechaEmision,
    total: deCentavos(nota.total),
    estado: nota.estado,
  };
}

/** El total de la factura más sus notas de débito vigentes menos sus notas de crédito vigentes; `null` si no es factura. */
function totalAjustadoDe(guardado: DocumentoGuardado): string | null {
  if (!FAMILIAS_QUE_ADMITEN_NOTA_DE_DEBITO.includes(guardado.documento.tipo)) return null;
  const vigentes = guardado.notas.filter((nota) => nota.estado === 'vigente');
  const suma = (tipo: NotaDeFactura['tipo']) =>
    vigentes.filter((nota) => nota.tipo === tipo).reduce((acumulado, nota) => acumulado + nota.total, 0);
  const ajustado = guardado.documento.totales.total + suma('nota_de_debito') - suma('nota_de_credito');
  return deCentavos(ajustado);
}

/** Con factura de por medio, el recibo no se anula y ninguno de los dos se elimina. */
function accionesDeLaFicha(guardado: DocumentoGuardado) {
  const { puedeAnular, puedeEliminar } = accionesDeDocumento(hechosDe(guardado));
  const { factura, recibos, tuvoFacturas } = guardado.respaldo;
  return {
    puedeAnular: puedeAnular && factura === null,
    puedeEliminar: puedeEliminar && recibos.length === 0 && !tuvoFacturas && !guardado.tuvoPagos,
  };
}

const admiteSuFactura = ({ documento, estado, respaldo }: DocumentoGuardado): boolean =>
  problemaParaRecibirFactura({ documento, estado, facturaQueLoRespalda: respaldo.factura?.etiqueta ?? null }) === null;

/** La ficha de un documento guardado; también es el «antes» que queda en la auditoría de anular y eliminar. */
export function dtoDeFicha(guardado: DocumentoGuardado): DocumentoFichaDto {
  const documento = dtoDeDocumento(guardado.documento, true);
  return {
    ...documento,
    id: guardado.documento.id,
    estado: guardado.estado,
    anuladoEn: guardado.anuladoEn?.toISOString() ?? null,
    anuladoPor: guardado.anuladoPor,
    anuladoPorNombre: guardado.anuladoPorNombre,
    motivoDeAnulacion: guardado.motivoDeAnulacion,
    causaDeAnulacion: guardado.causaDeAnulacion,
    procesadoEnDestinoEn: guardado.procesadoEnDestinoEn?.toISOString() ?? null,
    ...accionesDeLaFicha(guardado),
    tuvoPagos: guardado.tuvoPagos,
    motivoDeLaFactura: guardado.motivoDeLaFactura,
    documentoQueModifica: guardado.documentoQueModifica,
    notas: guardado.notas.map(dtoDeNota),
    totalAjustado: totalAjustadoDe(guardado),
    facturaDelRecibo: guardado.respaldo.factura,
    recibosRespaldados: guardado.respaldo.recibos,
    puedeAnotarFactura: admiteSuFactura(guardado),
  };
}
