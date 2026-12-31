import type { DteEmitido } from '../../../dominio/bandeja/dte-emitido.js';
import type { DteEmitidoDto, PropuestaDeDteDto } from '../../dto/dte-emitido.dto.js';

type Identidad = Pick<DteEmitidoDto, 'id' | 'autorizacionFel' | 'tipoDte' | 'serie' | 'numero' | 'fechaEmision'>;
type Receptor = Pick<
  DteEmitidoDto,
  'nitEmisor' | 'codigoDeEstablecimiento' | 'tipoDeIdentificacion' | 'nitReceptor' | 'nombreReceptor'
>;
type Montos = Pick<DteEmitidoDto, 'total' | 'iva' | 'otrosImpuestos' | 'otrosImpuestosDetalle' | 'moneda'>;
type DeLaSat = Pick<DteEmitidoDto, 'estadoSat' | 'anuladoEnLaSatEl' | 'loteId'>;
type Situacion = Pick<
  DteEmitidoDto,
  'estado' | 'documentoId' | 'motivoDeDescarte' | 'descartadoEn' | 'motivoDeBloqueo' | 'restaurable'
>;

function identidad(dte: DteEmitido): Identidad {
  const { id, autorizacionFel, tipoDte, serie, numero, fechaEmision } = dte.instantanea();
  return { id: id.valor, autorizacionFel, tipoDte, serie, numero, fechaEmision };
}

function receptor(dte: DteEmitido): Receptor {
  const { nitEmisor, codigoDeEstablecimiento, tipoDeIdentificacion, nitReceptor, nombreReceptor } = dte.instantanea();
  return { nitEmisor, codigoDeEstablecimiento, tipoDeIdentificacion, nitReceptor, nombreReceptor };
}

function montos(dte: DteEmitido): Montos {
  const { total, iva, otrosImpuestos, otrosImpuestosDetalle, moneda } = dte.instantanea();
  return { total, iva, otrosImpuestos, otrosImpuestosDetalle, moneda };
}

function deLaSat(dte: DteEmitido): DeLaSat {
  const { estadoSat, anuladoEnLaSatEl, loteId } = dte.instantanea();
  return { estadoSat, anuladoEnLaSatEl, loteId };
}

function situacion(dte: DteEmitido): Situacion {
  const { estado, documentoId, motivoDeDescarte, descartadoEn, motivoDeBloqueo } = dte.instantanea();
  return {
    ...{ estado, documentoId, motivoDeDescarte, motivoDeBloqueo },
    descartadoEn: descartadoEn?.toISOString() ?? null,
    restaurable: estado === 'descartado' && !dte.fueSustituida,
  };
}

function borrador(dte: DteEmitido): DteEmitidoDto['borrador'] {
  const { clienteId, conceptoDeIngresoId, tipoDeLinea, claseFiscal, destino, documentoAfectadoId } = dte.instantanea();
  return { clienteId, conceptoDeIngresoId, tipoDeLinea, claseFiscal, destino, documentoAfectadoId };
}

/** La fila tal como la ve la pantalla (y como se audita: sin la fila original del archivo). */
export function dtoDeDteEmitido(dte: DteEmitido, propuesta: PropuestaDeDteDto | null = null): DteEmitidoDto {
  return {
    ...identidad(dte),
    ...receptor(dte),
    ...montos(dte),
    ...deLaSat(dte),
    ...situacion(dte),
    borrador: borrador(dte),
    propuesta,
  };
}
