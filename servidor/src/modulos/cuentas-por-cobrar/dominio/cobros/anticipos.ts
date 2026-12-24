import {
  AnticipoConAplicaciones,
  AnticipoSinFactura,
  AnticipoSinNaturaleza,
  DteDeAnticipoDeUnBien,
  DteDeAnticipoEnReciboDePago,
  DteDeAnticipoIncompleto,
  FechaPactadaObligatoria,
} from './errores-de-anticipos.js';
import type { ClaseDeRecibo } from './clases-de-recibo.js';
import type { FormaDeCobroNuevo } from './cobro.js';

export const NATURALEZAS_DE_ANTICIPO = ['bien', 'servicio'] as const;
export type NaturalezaDeAnticipo = (typeof NATURALEZAS_DE_ANTICIPO)[number];

/** `libro-de-ventas.anticipos.tratamiento`: avisar o rechazar el anticipo de un bien (VC-P13). */
export type TratamientoDeAnticipos = 'aviso' | 'factura_obligatoria';

/** El recibo de anticipo (DTE) por su autorización, serie y número: sin ellos no se puede cotejar con la SAT (§24.10-F5). */
export interface DteDeAnticipo {
  autorizacionFel: string;
  serie: string;
  numero: string;
}

/** Lo que se sabe de un anticipo (§24.10-F): su naturaleza, el contrato, la fecha pactada y el DTE si lo hubo. */
export interface DatosDeAnticipo {
  naturaleza: NaturalezaDeAnticipo;
  referenciaDeContrato: string | null;
  fechaPactadaDePrestacion: string | null;
  dte: DteDeAnticipo | null;
}

/** Lo que llega en la petición, con cada parte del DTE por separado. */
export interface AnticipoPedido {
  naturaleza: NaturalezaDeAnticipo;
  referenciaDeContrato?: string | undefined;
  fechaPactadaDePrestacion?: string | undefined;
  autorizacionFel?: string | undefined;
  serie?: string | undefined;
  numero?: string | undefined;
}

/** Un cobro con dinero que no se aplica a ningún cargo es un anticipo. */
export const esAnticipo = (forma: FormaDeCobroNuevo, aplicaciones: number): boolean =>
  forma !== 'solo_retenciones' && aplicaciones === 0;

function dteDe({ autorizacionFel, serie, numero }: AnticipoPedido): DteDeAnticipo | null {
  const partes = [autorizacionFel, serie, numero].filter((parte) => parte !== undefined && parte !== '');
  if (partes.length === 0) return null;
  if (partes.length < 3) throw new DteDeAnticipoIncompleto();
  return { autorizacionFel: autorizacionFel!, serie: serie!.trim(), numero: numero!.trim() };
}

function datosDelAnticipo(pedido: AnticipoPedido, dte: DteDeAnticipo | null): DatosDeAnticipo {
  return {
    naturaleza: pedido.naturaleza,
    referenciaDeContrato: pedido.referenciaDeContrato?.trim() || null,
    fechaPactadaDePrestacion: pedido.fechaPactadaDePrestacion ?? null,
    dte,
  };
}

/** Las reglas de un anticipo por un bien: sin recibo de anticipo y, con factura obligatoria, rechazado. */
function exigirAnticipoDeUnBien(dte: DteDeAnticipo | null, tratamiento: TratamientoDeAnticipos): void {
  if (dte !== null) throw new DteDeAnticipoDeUnBien();
  if (tratamiento === 'factura_obligatoria') throw new AnticipoSinFactura();
}

/**
 * Los datos del anticipo, o `null` si el cobro no es un anticipo. Un anticipo dice si es de un bien o de un servicio;
 * el de servicio lleva la fecha pactada (con recibo o sin él); el recibo de anticipo es solo de servicios; y con la
 * empresa en `factura_obligatoria` el de un bien se rechaza.
 * @throws AnticipoSinNaturaleza, AnticipoConAplicaciones, FechaPactadaObligatoria, DteDeAnticipoIncompleto,
 * DteDeAnticipoDeUnBien, AnticipoSinFactura
 */
export function revisarAnticipo(
  pedido: AnticipoPedido | undefined,
  { esUnAnticipo, tratamiento }: { esUnAnticipo: boolean; tratamiento: TratamientoDeAnticipos },
): DatosDeAnticipo | null {
  if (!esUnAnticipo) {
    if (pedido !== undefined) throw new AnticipoConAplicaciones();
    return null;
  }
  if (pedido === undefined) throw new AnticipoSinNaturaleza();
  const dte = dteDe(pedido);
  if (pedido.naturaleza === 'bien') exigirAnticipoDeUnBien(dte, tratamiento);
  else if (!pedido.fechaPactadaDePrestacion) throw new FechaPactadaObligatoria();
  return datosDelAnticipo(pedido, dte);
}

/** @throws DteDeAnticipoEnReciboDePago */
export function exigirDteEnReciboDeCobro(anticipo: DatosDeAnticipo | null, clase: ClaseDeRecibo): void {
  if (anticipo?.dte && clase === 'pago_de_control') throw new DteDeAnticipoEnReciboDePago();
}

const AVISO_DE_BIEN =
  'La factura de un bien se emite al entregarlo (Ley del IVA, art. 34). Este recibo no es factura. Si quiere facturar el anticipo, consulte a su contador.';
const AVISO_DE_OTROS_SERVICIOS =
  'La ley pide factura al recibir la remuneración (Ley del IVA, art. 34). El Criterio SAT 1-2023 solo trata eventos. Consulte a su contador antes de no facturar.';
const AVISO_DE_EVENTOS =
  'Si su servicio es de eventos y tiene contrato, el anticipo puede documentarse con Recibo de Anticipo en vez de factura (Criterio SAT 1-2023).';

/**
 * El aviso de un anticipo (§24.10-F1 y F2): de dos ramas en servicios. La de eventos solo se ofrece si el régimen del
 * mes es el general (el recibo de anticipo es de ese régimen). Con el recibo ya anotado no hay nada que avisar, y a una
 * empresa no inscrita no se le habla de la factura de un bien.
 */
export function avisosDeAnticipo(
  datos: DatosDeAnticipo,
  { regimenGeneral, inscrita }: { regimenGeneral: boolean; inscrita: boolean },
): string[] {
  if (datos.dte !== null) return [];
  if (datos.naturaleza === 'bien') return inscrita ? [AVISO_DE_BIEN] : [];
  return regimenGeneral ? [AVISO_DE_OTROS_SERVICIOS, AVISO_DE_EVENTOS] : [AVISO_DE_OTROS_SERVICIOS];
}
