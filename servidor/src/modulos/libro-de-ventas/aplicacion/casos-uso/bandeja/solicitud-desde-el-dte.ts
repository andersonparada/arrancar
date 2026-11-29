import type { DteEmitido, PropiedadesDeDteEmitido } from '../../../dominio/bandeja/dte-emitido.js';
import { DteNotaSinFactura, DteSinConcepto } from '../../../dominio/bandeja/errores-de-bandeja.js';
import type { ClaseFiscal, TipoDeLinea } from '../../../dominio/calculo-de-lineas.js';
import { esNota, FAMILIA_DEL_TIPO_DTE } from '../../../dominio/tipos-de-documento.js';
import type { PropuestaDeDteDto } from '../../dto/dte-emitido.dto.js';
import type { SolicitudDeDocumentoDeVenta } from '../../dto/solicitud-de-documento.js';

/** Lo que vale para la fila: lo que el usuario completó y, si falta, la propuesta. */
export interface DecisionesDelDte {
  clienteId: string | null;
  conceptoDeIngresoId: string | null;
  tipoDeLinea: TipoDeLinea | null;
  claseFiscal: ClaseFiscal;
  localidadId: string | null;
  destino: PropiedadesDeDteEmitido['destino'];
}

/** Lo que debe estar decidido para registrar: el concepto ya no puede faltar. */
export interface DecisionesCompletas extends DecisionesDelDte {
  conceptoDeIngresoId: string;
}

/** Lo que el usuario completó y, si falta, la propuesta de la fila. */
export function decisionesDe(dte: DteEmitido, propuesta: PropuestaDeDteDto): DecisionesDelDte {
  const borrador = dte.instantanea();
  const concepto = borrador.conceptoDeIngresoId ?? propuesta.conceptoDeIngresoId;
  return {
    clienteId: borrador.clienteId ?? propuesta.clienteId,
    conceptoDeIngresoId: concepto,
    tipoDeLinea: borrador.conceptoDeIngresoId ? borrador.tipoDeLinea : (borrador.tipoDeLinea ?? propuesta.tipoDeLinea),
    claseFiscal: borrador.claseFiscal ?? propuesta.claseFiscal,
    localidadId: propuesta.localidadId,
    destino: borrador.destino,
  };
}

/**
 * Revisa que a la fila no le falte nada que el registro no pueda proponer.
 * @throws DteSinConcepto o DteNotaSinFactura.
 */
export function exigirCompleto(dte: DteEmitido, decisiones: DecisionesDelDte): DecisionesCompletas {
  const datos = dte.instantanea();
  if (decisiones.conceptoDeIngresoId === null) throw new DteSinConcepto();
  if (esNota(FAMILIA_DEL_TIPO_DTE[datos.tipoDte]) && datos.documentoAfectadoId === null) throw new DteNotaSinFactura();
  return { ...decisiones, conceptoDeIngresoId: decisiones.conceptoDeIngresoId };
}

const sinCeros = (monto: string): string | null => (Number(monto) === 0 ? null : monto);

/** La única línea del DTE: el total completo, con el IVA y los otros impuestos dentro. */
function lineaDelDte(
  datos: Pick<PropiedadesDeDteEmitido, 'total' | 'otrosImpuestos'>,
  decisiones: DecisionesCompletas,
): SolicitudDeDocumentoDeVenta['lineas'][number] {
  return {
    conceptoDeIngresoId: decisiones.conceptoDeIngresoId,
    tipo: decisiones.tipoDeLinea,
    claseFiscal: decisiones.claseFiscal,
    descripcion: null,
    total: datos.total,
    otrosImpuestos: sinCeros(datos.otrosImpuestos),
  };
}

/** El receptor tal como va en el DTE. */
function receptorDelDte(datos: PropiedadesDeDteEmitido) {
  const { tipoDeIdentificacion, nitReceptor, nombreReceptor } = datos;
  return { tipoDeIdentificacion, nitReceptor, nombreReceptor };
}

/**
 * La solicitud de registro de la fila: una sola línea con el total del DTE (el Excel de la SAT no separa líneas; el
 * usuario puede registrarlo con el formulario si quiere partirla). El IVA es el del DTE y la fila queda enlazada.
 */
export function solicitudDesdeElDte(dte: DteEmitido, decisiones: DecisionesCompletas): SolicitudDeDocumentoDeVenta {
  const datos = dte.instantanea();
  return {
    tipo: null,
    tipoDte: datos.tipoDte,
    clienteId: decisiones.clienteId,
    ...receptorDelDte(datos),
    serie: datos.serie,
    numero: datos.numero,
    autorizacionFel: datos.autorizacionFel,
    localidadId: decisiones.localidadId,
    fechaEmision: datos.fechaEmision,
    documentoAfectadoId: datos.documentoAfectadoId,
    facturaAnterior: null,
    destino: decisiones.destino,
    ivaDelDte: datos.iva,
    observaciones: null,
    lineas: [lineaDelDte(datos, decisiones)],
    dteEmitidoId: datos.id.valor,
  };
}
