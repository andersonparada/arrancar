import type { ImpuestoRetenido, ReglaDeRetencion, RetencionRecibida } from '../../servicios/retenciones.api';
import { etiquetaDePeriodo } from '../documentos/filtros-de-documentos';

/** El mes que escogió la empresa para un grupo de clientes. */
export type MesDeAplicacion = 'factura' | 'constancia';

/** Las dos opciones de la empresa; nulas si el valor no llegó (entonces no se marca ninguno). */
export interface ReglasDelMes {
  privados: MesDeAplicacion | null;
  sectorPublico: MesDeAplicacion | null;
}

export const CLAVE_DEL_MES_DE_PRIVADOS = 'libro-de-ventas.retenciones.mes_de_aplicacion_del_iva';
export const CLAVE_DEL_MES_DEL_SECTOR_PUBLICO = 'libro-de-ventas.retenciones.mes_de_aplicacion_del_sector_publico';

export const REGLAS_DE_CLIENTES_PRIVADOS: readonly ReglaDeRetencion[] = [
  'iva_exportador_agropecuario',
  'iva_exportador',
  'iva_contribuyente_especial',
  'iva_otro_agente',
];

const SIN_CONSTANCIA_CUENTAN: readonly ReglaDeRetencion[] = [
  'isr_opcional_simplificado',
  'iva_factura_especial',
  'isr_factura_especial',
];

/** El IVA (salvo el de factura especial) solo se resta si tiene constancia. */
export const cuentaSoloConConstancia = (regla: ReglaDeRetencion): boolean => !SIN_CONSTANCIA_CUENTAN.includes(regla);

export const esDeFacturaEspecial = (regla: ReglaDeRetencion): boolean =>
  regla === 'iva_factura_especial' || regla === 'isr_factura_especial';

/** La misma tabla que el servidor (`mesDeLaRegla`); `null` si la opción de la empresa no llegó. */
export function mesDeLaRegla(
  retencion: Pick<RetencionRecibida, 'regla' | 'documentoId'>,
  reglas: ReglasDelMes,
): MesDeAplicacion | 'el_suyo' | null {
  const { regla, documentoId } = retencion;
  if (!cuentaSoloConConstancia(regla)) return 'el_suyo';
  if (documentoId === null) return 'constancia';
  if (regla === 'iva_sector_publico') return reglas.sectorPublico;
  return REGLAS_DE_CLIENTES_PRIVADOS.includes(regla) ? reglas.privados : 'constancia';
}

/** Los meses posibles de una retención (cada uno como su primer día) y el que propone la regla. */
export interface MesesDeRetencion {
  retencion: RetencionRecibida;
  deLaFactura: string | null;
  deLaConstancia: string;
  deLaRegla: string | null;
}

export const primerDia = (fecha: string): string => `${fecha.slice(0, 7)}-01`;

/** El de la constancia nunca es anterior al de la factura. */
export function mesesDe(retencion: RetencionRecibida, fecha: string, reglas: ReglasDelMes): MesesDeRetencion {
  const deLaFactura = retencion.fechaDelDocumento === null ? null : primerDia(retencion.fechaDelDocumento);
  const escrito = primerDia(fecha);
  const deLaConstancia = deLaFactura !== null && escrito < deLaFactura ? deLaFactura : escrito;
  const porRegla = {
    factura: deLaFactura ?? deLaConstancia,
    constancia: deLaConstancia,
    el_suyo: retencion.periodoDeAplicacion,
  };
  const regla = mesDeLaRegla(retencion, reglas);
  return { retencion, deLaFactura, deLaConstancia, deLaRegla: regla === null ? null : porRegla[regla] };
}

/** Los meses sin repetir, del más antiguo al más reciente. */
export const sinRepetir = (meses: readonly string[]): string[] => [...new Set(meses)].sort();

/** El mes en letras; el año solo si hay meses de años distintos entre `contexto`. */
export function nombreDelMes(mes: string, contexto: readonly string[]): string {
  const completo = etiquetaDePeriodo(mes);
  const unSoloAnio = new Set([mes, ...contexto].map((otro) => otro.slice(0, 4))).size === 1;
  return unSoloAnio ? (completo.split(' de ')[0] ?? completo) : completo;
}

/** «marzo», «marzo y abril», «enero, marzo y abril». */
export function enumerar(partes: readonly string[]): string {
  if (partes.length < 2) return partes[0] ?? '';
  return `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
}

export const esIva = (impuesto: ImpuestoRetenido): boolean => impuesto === 'iva';
