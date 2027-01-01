import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AccesoDenegado, SuperaccesoNoOpera } from '../../../../core/compartido/aplicacion/errores.js';
import { retencionesAjustadas } from '../../../dominio/ajuste-de-retenciones.js';
import type { DocumentoCalculado } from '../../../dominio/calculo-de-documento.js';
import { normalizarSerieONumero, type RetencionDeDocumento } from '../../../dominio/documento-de-compra.js';
import { exigirFechaDeLaFamilia, resolverTipoDeDocumento } from '../../../dominio/familia-del-documento.js';
import { AVISO_DE_PERIODO_PASADO } from '../../../dominio/periodo-del-libro.js';
import { esNota } from '../../../dominio/tipos-de-documento.js';
import { exigirQueLaNotaNoSupereLaFactura } from '../../../dominio/tope-de-notas.js';
import type { SolicitudDeDocumento, SolicitudSinResolver } from '../../dto/solicitud-de-documento.js';
import type { FacturaParaNota } from '../../puertos/puertos-de-documentos.js';
import { calcularElDocumento, type DocumentoResuelto } from './armado-del-documento.js';
import type { ContextoFiscal } from './cargador-de-contexto-fiscal.js';
import type { ContextoParaLaFactura } from './resolutor-de-factura.js';

// Pasos pequeños del preparador de documentos (`PreparadorDeDocumento`).

/**
 * Resuelve la familia y el código de la SAT, y deja la serie y el número en mayúsculas y sin espacios, como los guarda
 * la tabla; la serie vacía es ninguna.
 */
export function normalizar(solicitud: SolicitudSinResolver): SolicitudDeDocumento {
  const serie = solicitud.serie ? normalizarSerieONumero(solicitud.serie) : '';
  const tipo = resolverTipoDeDocumento(solicitud);
  return { ...solicitud, ...tipo, serie: serie || null, numero: normalizarSerieONumero(solicitud.numero) };
}

/** Calcula el documento y, si es una nota de crédito, revisa que no pase del total de su factura. */
export function calcularConTope(
  solicitud: SolicitudDeDocumento,
  contexto: ContextoFiscal,
  resuelto: Pick<DocumentoResuelto, 'encabezado' | 'lineas' | 'factura' | 'conversion'>,
): DocumentoCalculado {
  const calculado = calcularElDocumento(solicitud, contexto, resuelto);
  const { factura } = resuelto;
  if (factura && esNota(solicitud.tipo)) {
    const totalEnMoneda = resuelto.lineas.totalesEnMoneda.reduce((suma, total) => suma + total, 0);
    exigirQueLaNotaNoSupereLaFactura(factura, { tipo: solicitud.tipo, total: calculado.totales.total, totalEnMoneda });
  }
  return calculado;
}

/** Lo del contexto fiscal que hace falta para ubicar una factura del sistema anterior. */
export const deLaFactura = (contexto: ContextoFiscal): ContextoParaLaFactura => ({
  fechaDeRecepcion: contexto.fechaDeRecepcion,
  fechaDeInicio: contexto.fechaDeInicio,
  regimenDeLaEmpresa: contexto.datosDeLaEmpresa.instantanea().regimenIva,
});

/** El documento se mide con su fecha; la nota de crédito, con la familia y la fecha de su factura. */
export function exigirLaFechaDeLaFamilia(
  solicitud: SolicitudDeDocumento,
  contexto: ContextoFiscal,
  factura: FacturaParaNota | null,
): void {
  const medido = factura
    ? { tipo: factura.tipo, fechaDeEmision: factura.fechaEmision }
    : { tipo: solicitud.tipo, fechaDeEmision: solicitud.fechaEmision };
  exigirFechaDeLaFamilia(medido, contexto.configuracion.fechaDeDerogacion);
}

/** Cuando se sabe que el período sí se declaró, el aviso preciso reemplaza al de «puede estar declarado». */
export const sinElAvisoGenerico = (avisos: string[]): string[] =>
  avisos.filter((aviso) => aviso !== AVISO_DE_PERIODO_PASADO);

/** A soporte se le quita el permiso por no operar (SOP-1): se le dice eso y no que le falta. */
export function exigirPermisoDeAjuste(
  retenciones: RetencionDeDocumento[],
  puedeAjustar: boolean,
  { esSuperacceso }: Pick<Operador, 'esSuperacceso'>,
): void {
  if (retencionesAjustadas(retenciones).length === 0 || puedeAjustar) return;
  if (esSuperacceso) throw new SuperaccesoNoOpera();
  throw new AccesoDenegado('No tiene permiso para cambiar o quitar retenciones.');
}
