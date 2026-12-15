import type { PapelDeInterviniente } from '../../dominio/datos-de-planilla.js';
import type { Naturaleza, TipoDeConcepto } from '../../dominio/naturalezas.js';
import type { VistaDeMontos } from './planilla.dto.js';

/** Un aviso del cálculo: su código y, si hace falta, un dato corto. Nunca lleva cifras de dinero. */
export interface AvisoDeReciboDto {
  codigo: string;
  detalle: string | null;
}

/** Una línea del recibo; el dinero viaja como texto con dos decimales, o `null` sin permiso de ver montos. */
export interface LineaDeReciboDto {
  id: string;
  conceptoId: string;
  codigo: string;
  tipo: TipoDeConcepto;
  naturaleza: Naturaleza;
  cantidad: string | null;
  valor: string | null;
  base: string | null;
  monto: string | null;
  origen: string;
  novedadId: string | null;
  /** El descuento programado que la originó (embargo, anticipo, préstamo…); nulo en las demás. */
  descuentoProgramadoId: string | null;
  motivoDeAjuste: string | null;
  pendienteNoDescontado: string | null;
  semanaDesde: string | null;
}

/** El recibo de una persona en una planilla, con sus líneas y avisos. */
export interface ReciboDto {
  id: string;
  numero: number;
  anio: number;
  trabajadorId: string;
  nombreDelTrabajador: string;
  relacionId: string;
  condicionId: string;
  grupoDePagoId: string;
  localidadId: string;
  afiliadoIgss: boolean;
  cotizaIgss: boolean;
  sinDocumento: boolean;
  diasPagados: string;
  diasLaborados: string;
  baseSeguridadSocial: string | null;
  baseIsr: string | null;
  baseOrdinaria: string | null;
  baseIndemnizacion: string | null;
  baseVacaciones: string | null;
  devengado: string | null;
  descuentos: string | null;
  neto: string | null;
  aportes: string | null;
  provisiones: string | null;
  avisos: AvisoDeReciboDto[];
  estadoDePago: string;
  lineas: LineaDeReciboDto[];
}

/** Un cambio desde la última planilla aprobada del grupo que quien aprueba debe conocer (S1). Sin montos ni cuentas. */
export interface CambioDeLaFicha {
  papel: PapelDeInterviniente;
  trabajadorId: string;
  nombreDelTrabajador: string;
  localidadId: string | null;
  usuarioId: string;
  nombreDelUsuario: string;
  en: string;
  referenciaId: string | null;
}

/** La ficha de aprobación: qué cambió desde la última planilla aprobada y qué pide revisar. */
export interface FichaDeAprobacion {
  planillaId: string;
  /** Cuándo se aprobó la última planilla del grupo; `null` si es la primera. */
  desde: string | null;
  cambios: CambioDeLaFicha[];
  recibosBajoElMinimo: number;
  recibosSinDocumentoExcedido: number;
  /** Según la política de la empresa: si aprobar con recibos bajo el mínimo exige un motivo escrito. */
  exigeMotivoBajoMinimo: boolean;
  /** Según la política de la empresa: si aprobar con personas sin DPI pasado el plazo exige un motivo escrito. */
  exigeMotivoSinDocumento: boolean;
}

/** Lo que se escribe para aprobar: los motivos, solo si los recibos los piden. */
export interface SolicitudDeAprobacionDto {
  motivoBajoMinimo?: string | null;
  motivoSinDocumento?: string | null;
}

/** Lo que se escribe para anular una planilla aprobada. */
export interface SolicitudDeAnulacion {
  motivo: string;
  /** Fecha contable de la anulación; hoy si falta. */
  fecha?: string | null;
}

/** Lo que se escribe para ajustar una línea. */
export interface SolicitudDeAjuste {
  /** El nuevo monto de la línea, en quetzales como texto con dos decimales. */
  monto: string;
  motivo: string;
}

const DINERO_DEL_RECIBO = [
  'baseSeguridadSocial',
  'baseIsr',
  'baseOrdinaria',
  'baseIndemnizacion',
  'baseVacaciones',
  'devengado',
  'descuentos',
  'neto',
  'aportes',
  'provisiones',
] as const;

const DINERO_DE_LA_LINEA = ['base', 'monto', 'pendienteNoDescontado', 'valor'] as const;

const NATURALEZAS_DE_EMBARGO: readonly string[] = ['embargo_alimentos', 'embargo_judicial'];

/**
 * Sin `planilla.embargos.ver` (P-14) un embargo de alimentos revelaría un litigio familiar: la línea sale como un descuento
 * judicial cualquiera, sin su concepto ni su descuento, y los avisos de embargos sin el dato de cuál es.
 */
function sinDetalleDeEmbargos(recibo: ReciboDto): ReciboDto {
  const lineas = recibo.lineas.map((linea) =>
    NATURALEZAS_DE_EMBARGO.includes(linea.naturaleza)
      ? {
          ...linea,
          conceptoId: '',
          codigo: 'EMB_JUDICIAL',
          naturaleza: 'embargo_judicial' as const,
          descuentoProgramadoId: null,
        }
      : linea,
  );
  const avisos = recibo.avisos.map((aviso) => (aviso.codigo.includes('embargo') ? { ...aviso, detalle: null } : aviso));
  return { ...recibo, lineas, avisos };
}

/** El único lugar donde se decide qué cifras de un recibo ve cada quien: sin `montos.ver`, el dinero sale en `null`. */
export function proyectarMontosDeRecibo(recibo: ReciboDto, vista: VistaDeMontos): ReciboDto {
  const visible = vista.verEmbargos === false ? sinDetalleDeEmbargos(recibo) : recibo;
  if (vista.verMontos) return visible;
  const sinDinero: Partial<Record<(typeof DINERO_DEL_RECIBO)[number], null>> = {};
  for (const campo of DINERO_DEL_RECIBO) sinDinero[campo] = null;
  const lineas = visible.lineas.map((linea) => {
    const vacia: Partial<Record<(typeof DINERO_DE_LA_LINEA)[number], null>> = {};
    for (const campo of DINERO_DE_LA_LINEA) vacia[campo] = null;
    return { ...linea, ...vacia };
  });
  return { ...visible, ...sinDinero, lineas };
}
