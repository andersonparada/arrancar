import { esDeControl } from '../../dominio/clase-del-cargo.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { etiquetaDe } from '../../dominio/documento-por-cobrar.js';
import type { ResumenDeSaldo } from '../../dominio/saldos.js';
import type {
  AplicacionConDocumentos,
  AplicacionDeAbono,
  DocumentoConSaldo,
} from '../puertos/puertos-de-aplicaciones.js';

/** Lo que un abono rebaja de un cargo, como viaja en la API y en la auditoría (el dinero, como texto). */
export interface AplicacionDeAbonoDto {
  id: string;
  abonoId: string;
  cargoId: string;
  clienteId: string;
  monto: string;
  fecha: string;
  vigente: boolean;
}

/** La aplicación con el nombre de los dos documentos que une. */
export interface AplicacionConDocumentosDto extends AplicacionDeAbonoDto {
  abono: string;
  cargo: string;
  /** La que se hizo sola al registrar la nota sobre su factura: el servidor no deja quitarla. */
  automatica: boolean;
}

export function dtoDeAplicacion(aplicacion: AplicacionDeAbono): AplicacionDeAbonoDto {
  const { montoCentavos, ...resto } = aplicacion;
  return { ...resto, monto: deCentavos(montoCentavos) };
}

export function dtoDeAplicacionConDocumentos({
  aplicacion,
  abono,
  cargo,
  automatica,
}: AplicacionConDocumentos): AplicacionConDocumentosDto {
  return { ...dtoDeAplicacion(aplicacion), abono: etiquetaDe(abono), cargo: etiquetaDe(cargo), automatica };
}

/** Un documento con saldo dentro del resumen de un cliente. */
export interface SaldoDeDocumentoDto {
  id: string;
  tipo: string;
  serie: string | null;
  numero: string;
  fechaEmision: string;
  /** Solo los cargos vencen. */
  vencimiento: string | null;
  total: string;
  saldo: string;
  /** Es una venta de control: solo se cruza con documentos de control (y los fiscales, con fiscales). */
  deControl: boolean;
  /** Un cargo con saldo cuyo vencimiento ya pasó a la fecha del corte. */
  vencido: boolean;
}

/** Lo que el cliente debe y lo que tiene a favor a una fecha de corte. */
export interface SaldosDelClienteDto {
  clienteId: string;
  /** La fecha a la que se calculó (hoy si no se pidió corte). */
  corte: string;
  deuda: string;
  aFavor: string;
  neto: string;
  cargos: SaldoDeDocumentoDto[];
  abonos: SaldoDeDocumentoDto[];
}

function dtoDeSaldo({ documento, saldoCentavos }: DocumentoConSaldo, corte: string): SaldoDeDocumentoDto {
  return {
    id: documento.id,
    tipo: documento.tipo,
    serie: documento.serie,
    numero: documento.numero,
    fechaEmision: documento.fechaEmision,
    vencimiento: documento.vencimiento,
    total: deCentavos(documento.totalCentavos),
    saldo: deCentavos(saldoCentavos),
    deControl: esDeControl(documento),
    vencido: documento.clase === 'cargo' && documento.vencimiento !== null && documento.vencimiento < corte,
  };
}

/** El resumen con los cargos que aún deben y los abonos que aún tienen saldo libre; lo saldado no se lista. */
export function dtoDeSaldosDelCliente(datos: {
  clienteId: string;
  corte: string;
  documentos: readonly DocumentoConSaldo[];
  resumen: ResumenDeSaldo;
}): SaldosDelClienteDto {
  const { clienteId, corte, documentos, resumen } = datos;
  const conSaldo = documentos.filter(({ saldoCentavos }) => saldoCentavos > 0);
  const deClase = (clase: string) =>
    conSaldo.filter(({ documento }) => documento.clase === clase).map((fila) => dtoDeSaldo(fila, corte));
  return {
    clienteId,
    corte,
    deuda: deCentavos(resumen.deudaCentavos),
    aFavor: deCentavos(resumen.aFavorCentavos),
    neto: deCentavos(resumen.netoCentavos),
    cargos: deClase('cargo'),
    abonos: deClase('abono'),
  };
}
