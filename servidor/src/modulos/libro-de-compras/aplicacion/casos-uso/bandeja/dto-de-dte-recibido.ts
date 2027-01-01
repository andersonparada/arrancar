import {
  esAnteriorALaFechaDeInicio,
  estaEnPlazoDeCredito,
} from '../../../dominio/anterioridad-a-la-fecha-de-inicio.js';
import { esFacturaEspecialDeVenta } from '../../../dominio/factura-especial-de-venta.js';
import type { DteRecibido } from '../../../dominio/dte-recibido.js';
import type { BorradorDeDteDto, DteRecibidoDto, PropuestaDeDteDto } from '../../dto/dte-recibido.dto.js';

type Identidad = Pick<DteRecibidoDto, 'id' | 'autorizacionFel' | 'tipoDte' | 'serie' | 'numero' | 'fechaEmision'>;
type Emisor = Pick<DteRecibidoDto, 'nitEmisor' | 'nombreEmisor' | 'nitReceptor' | 'moneda'>;
type Montos = Pick<DteRecibidoDto, 'total' | 'iva' | 'idp' | 'otrosImpuestos' | 'otrosImpuestosDetalle'>;
type DeLaSat = Pick<DteRecibidoDto, 'estadoSat' | 'anuladoEnLaSatEl' | 'loteId'>;
type Situacion = Pick<
  DteRecibidoDto,
  'estado' | 'documentoId' | 'motivoDeDescarte' | 'descartadoEn' | 'motivoDeBloqueo'
>;

function identidad(dte: DteRecibido): Identidad {
  const { id, autorizacionFel, tipoDte, serie, numero, fechaEmision } = dte.instantanea();
  return { id: id.valor, autorizacionFel, tipoDte, serie, numero, fechaEmision };
}

function emisor(dte: DteRecibido): Emisor {
  const { nitEmisor, nombreEmisor, nitReceptor, moneda } = dte.instantanea();
  return { nitEmisor, nombreEmisor, nitReceptor, moneda };
}

function montos(dte: DteRecibido): Montos {
  const { total, iva, idp, otrosImpuestos, otrosImpuestosDetalle } = dte.instantanea();
  return { total, iva, idp, otrosImpuestos, otrosImpuestosDetalle };
}

function deLaSat(dte: DteRecibido): DeLaSat {
  const { estadoSat, anuladoEnLaSatEl, loteId } = dte.instantanea();
  return { estadoSat, anuladoEnLaSatEl, loteId };
}

function situacion(dte: DteRecibido): Situacion {
  const { estado, documentoId, motivoDeDescarte, descartadoEn, motivoDeBloqueo } = dte.instantanea();
  return { estado, documentoId, motivoDeDescarte, descartadoEn: descartadoEn?.toISOString() ?? null, motivoDeBloqueo };
}

function borrador(dte: DteRecibido): BorradorDeDteDto {
  const { proveedorId, conceptoId, destino, pago, fechaRecepcion, periodo, noVinculado, documentoAfectadoId } =
    dte.instantanea();
  return { proveedorId, conceptoId, destino, pago, fechaRecepcion, periodo, noVinculado, documentoAfectadoId };
}

type Marcas = Pick<DteRecibidoDto, 'anteriorALaFechaDeInicio' | 'enPlazoDeCredito'>;

/**
 * Las marcas de anterioridad se calculan al consultar; sin fecha de inicio nada se marca. Una factura especial que es
 * una venta no es una compra con crédito fiscal posible: no se marca.
 */
function marcas(dte: DteRecibido, fechaDeInicio: string | null): Marcas {
  const { fechaEmision, ...datos } = dte.instantanea();
  if (esFacturaEspecialDeVenta(datos)) {
    return { anteriorALaFechaDeInicio: false, enPlazoDeCredito: false };
  }
  return {
    anteriorALaFechaDeInicio: esAnteriorALaFechaDeInicio(fechaEmision, fechaDeInicio),
    enPlazoDeCredito: estaEnPlazoDeCredito(fechaEmision, fechaDeInicio),
  };
}

/**
 * La fila tal como la ve la pantalla (y como se audita: sin la fila original del archivo). Las marcas de anterioridad
 * solo se calculan si se da la fecha de inicio (la lista de la bandeja).
 */
export function dtoDeDteRecibido(
  dte: DteRecibido,
  propuesta: PropuestaDeDteDto | null = null,
  fechaDeInicio: string | null = null,
): DteRecibidoDto {
  return {
    ...identidad(dte),
    ...emisor(dte),
    ...montos(dte),
    ...deLaSat(dte),
    ...situacion(dte),
    borrador: borrador(dte),
    ...marcas(dte, fechaDeInicio),
    propuesta,
  };
}
