import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { documentoSugerido, type DocumentoSugerido } from '../../dominio/intereses/documento-de-interes.js';
import { ivaIncluido, tasaMaxima, tasaPropuesta, type TasaDeReferencia } from '../../dominio/intereses/tasa.js';
import type { InteresDelCargo } from '../apoyo/intereses/interes-de-los-cargos.js';
import type { Activacion, DocumentoParaLigar, PactoGuardado } from '../puertos/puertos-de-intereses.js';

export interface EstadoDeInteresesDto {
  encendido: boolean;
  diasDeGracia: number;
  /** `null` mientras la instalación no registre la tasa de referencia: no se puede encender. */
  referencia: (TasaDeReferencia & { maxima: number; propuesta: number }) | null;
  registradoEn: string | null;
  motivo: string | null;
}

export const dtoDeEstado = (
  activacion: Activacion | null,
  { diasDeGracia, referencia }: { diasDeGracia: number; referencia: TasaDeReferencia | null },
): EstadoDeInteresesDto => ({
  encendido: activacion?.encendido ?? false,
  diasDeGracia,
  referencia: referencia
    ? { ...referencia, maxima: tasaMaxima(referencia), propuesta: tasaPropuesta(referencia) }
    : null,
  registradoEn: activacion?.registradaEn.toISOString() ?? null,
  motivo: activacion?.motivo ?? null,
});

export interface PactoDto extends Omit<PactoGuardado, 'clienteNombre'> {
  clienteNombre: string;
}

export interface InteresDeCargoDto {
  cargoId: string;
  clienteId: string;
  clienteNombre: string;
  documento: string;
  vencimiento: string;
  capital: string;
  capitalPendiente: string;
  tasaAnual: number;
  desde: string | null;
  dias: number;
  interes: string;
  documentado: string;
  condonado: string;
  pendiente: string;
  iva: string;
  deMas: string;
  topado: boolean;
  deControl: boolean;
  documentoSugerido: DocumentoSugerido;
}

export function dtoDeInteres(
  interes: InteresDelCargo,
  regimen: { conIva: boolean; pequeno: boolean; fecha: string },
): InteresDeCargoDto {
  const { cargo, pacto, calculo } = interes;
  const conIva = regimen.conIva && !cargo.deControl;
  return {
    ...{ cargoId: cargo.id, clienteId: cargo.clienteId, clienteNombre: cargo.clienteNombre },
    ...{ documento: cargo.documento, vencimiento: cargo.vencimiento, deControl: cargo.deControl },
    ...{ tasaAnual: pacto.tasaAnual, desde: calculo.desde, dias: calculo.dias, topado: calculo.topado },
    capital: deCentavos(cargo.capitalCentavos),
    capitalPendiente: deCentavos(calculo.capitalPendienteCentavos),
    interes: deCentavos(calculo.interesCentavos),
    documentado: deCentavos(interes.documentadoCentavos),
    condonado: deCentavos(interes.condonadoCentavos),
    pendiente: deCentavos(interes.pendienteCentavos),
    iva: deCentavos(ivaIncluido(interes.pendienteCentavos, conIva)),
    deMas: deCentavos(interes.deMasCentavos),
    documentoSugerido: documentoSugerido([cargo], regimen),
  };
}

export interface InteresesDelClienteDto {
  encendido: boolean;
  hasta: string;
  cargos: InteresDeCargoDto[];
  pendiente: string;
  documentosDeInteres: string[];
  /** Los documentos ya registrados con los que se puede cobrar el interés. */
  documentos: { id: string; documento: string; tipo: string; fechaEmision: string; total: string }[];
}

export const dtoDeDocumento = ({ id, documento, tipo, fechaEmision, totalCentavos }: DocumentoParaLigar) => ({
  id,
  documento,
  tipo,
  fechaEmision,
  total: deCentavos(totalCentavos),
});
