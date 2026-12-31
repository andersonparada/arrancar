import type { PapelDeInterviniente } from '../../dominio/datos-de-planilla.js';
import type { Naturaleza, TipoDeConcepto } from '../../dominio/naturalezas.js';
import type { VistaDeMontos } from './planilla.dto.js';
import { avisosParaQuienVeNovedades } from './avisos-de-novedades.js';
import { conAvisoDeCuotaAsumida } from './aviso-de-cuota-asumida.js';
import { conEnlacesDeAvisos } from './enlaces-de-avisos.js';
import { conEmbargosGenericos, puedeVerEmbargos } from './rotulo-de-embargos.js';

/** Un aviso del cálculo: su código y, si hace falta, un dato corto. Su única cifra es `monto`. */
export interface AvisoDeReciboDto {
  codigo: string;
  detalle: string | null;
  /** Con `saldo_de_deuda_sin_cubrir`: la clase del descuento (anticipo, deuda con el patrono, préstamo de tercero…). */
  clase?: string;
  /** Con `saldo_de_deuda_sin_cubrir`: por qué quedó el saldo (`limite_legal`, `sin_disponible`, `sin_autorizacion_aguinaldo_bono14`, `monto_desconocido`, `conservado_por_la_empresa`, `ajustado_por_la_empresa` o `saldo_del_descuento`). */
  causa?: string;
  /** Con `cuota_del_mes_con_faltante` o `cuota_laboral_a_cargo_de_la_empresa`: la cifra; sin `planilla.montos.ver` no sale. */
  monto?: string;
  /** Con `embargo_activo_en_terminacion`: el expediente de la orden; solo para quien ve embargos. */
  expediente?: string;
  /** A qué ficha ir para corregir lo que dice el aviso. */
  enlace?: { trabajadorId: string };
}

/** Una línea del recibo; el dinero viaja como texto con dos decimales, o `null` sin permiso de ver montos. */
export interface LineaDeReciboDto {
  id: string;
  conceptoId: string;
  codigo: string;
  /** El nombre que el recibo imprime, para mostrarlo sin necesitar ver los conceptos. */
  nombreDelConcepto: string;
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
  /** En un embargo, el expediente de su orden, para distinguir dos líneas; solo para quien ve embargos. */
  expedienteDelEmbargo?: string | null;
  motivoDeAjuste: string | null;
  pendienteNoDescontado: string | null;
  /** Lo que se fijó a mano en la línea de un descuento programado; con él se dice cuánto se redujo (`null` sin permiso de montos). */
  montoAjustado?: string | null;
  /** Préstamo de tercero u otro voluntario sin monto total: la ventana de ajuste pide confirmar el saldo con el acreedor. */
  sinSaldoConocido?: boolean;
  semanaDesde: string | null;
  /** De un asueto, el día que paga; nulo en lo guardado sin él y en las demás líneas. */
  fechaDelAsueto?: string | null;
  /** La fecha trabajada que completa; solo la llevan los dos complementos. */
  fecha: string | null;
  /** De un complemento, lo que se paga porque la empresa cortó el día; `null` sin permiso de montos. */
  tiempoPerdido: string | null;
  /** Primer día del período de aguinaldo o Bono 14 que paga la línea. */
  periodoDePrestacion: string | null;
  /** Solo en los embargos del finiquito: lo que tomaron de cada fuente (texto con dos decimales); `null` sin permiso. */
  repartoPorFuente: RepartoPorFuenteDto | null;
}

/** De qué fuente de la liquidación salió lo que retuvo un embargo: la suma es el monto de la línea. */
export interface RepartoPorFuenteDto {
  salarial: string;
  indemnizacion: string;
  aguinaldo: string;
  bono14: string;
}

/** El recibo de una persona en una planilla, con sus líneas y avisos. */
export interface ReciboDto {
  id: string;
  /** Inicio del período del recibo; en un finiquito es la fecha de fin de la relación. */
  periodoDesde: string;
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
  /** `null` en el reparto de una cuadrilla: es de varias personas. */
  trabajadorId: string | null;
  /** En un reparto, el nombre de la cuadrilla. */
  nombreDelTrabajador: string;
  localidadId: string | null;
  usuarioId: string;
  nombreDelUsuario: string;
  en: string;
  referenciaId: string | null;
  reparto?: { cuadrilla: string; fecha: string; personas: number; altas: number };
  /** Solo en `dia_de_cuadrilla`. */
  dia?: {
    cuadrilla: string;
    fecha: string;
    personas: number;
    /** Solo de un sábado que se ve: cuántos quedaron con la jornada normal. */
    jornadaNormal?: number;
    /** Solo de un sábado que se ve: todos pidieron salir antes. */
    todosPidieronSalir?: boolean;
    cuadrillaId?: string;
    /** No hay horario corto fijado para ese día de la semana. */
    sinHorarioFijo?: boolean;
  };
  /** Solo en `precio_de_labor`: la labor y la última fecha que se paga con ese precio. */
  precio?: { labor: string; fecha: string };
}

/** La ficha de aprobación: qué cambió desde la última planilla aprobada y qué pide revisar. */
export interface FichaDeAprobacion {
  planillaId: string;
  /** Cuándo se aprobó la última planilla del grupo; `null` si es la primera. */
  desde: string | null;
  cambios: CambioDeLaFicha[];
  recibosBajoElMinimo: number;
  recibosSinDocumentoExcedido: number;
  /** Recibos con un embargo fijado a mano por encima del tope de la ley: no se puede aprobar hasta corregirlos. */
  recibosConEmbargoFijadoSobreElTope: number;
  /** Según la política de la empresa: si aprobar con recibos bajo el mínimo exige un motivo escrito. */
  exigeMotivoBajoMinimo: boolean;
  /** Según la política de la empresa: si aprobar con personas sin DPI pasado el plazo exige un motivo escrito. */
  exigeMotivoSinDocumento: boolean;
}

/** Lo que se escribe para aprobar: los motivos, solo si los recibos los piden. */
export interface SolicitudDeAprobacionDto {
  motivoBajoMinimo?: string | null;
  motivoSinDocumento?: string | null;
  /** Con el promedio de las comisiones provisional por falta de historia (vacaciones y finiquito). */
  motivoComision?: string | null;
  /** Aprobar con jornadas de cuadrilla sin repartir, si la empresa lo permite (`avisar`). */
  motivoJornadasSinRepartir?: string | null;
  /** Aprobar con días sin anotar: un solo motivo para toda la planilla. */
  motivoDiasSinAnotar?: string | null;
  motivoSinIgss?: string | null;
  /** Obligatorio si lo pagado de aguinaldo o Bono 14 pasa de lo que corresponde. */
  motivoPrestacionDeMas?: string | null;
  motivoAsuetoPorVenir?: string | null;
  /** Con personas calculadas con datos incompletos en la planilla de una prestación anual. */
  motivoDatosIncompletos?: string | null;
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
  /** Número o fecha del papel en que la persona pide pagar antes que su plan. */
  peticionDePagoAnticipado?: string | undefined;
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

const DINERO_DE_LA_LINEA = [
  'base',
  'monto',
  'pendienteNoDescontado',
  'montoAjustado',
  'valor',
  'tiempoPerdido',
] as const;

/** El único lugar donde se decide qué cifras de un recibo ve cada quien: sin `montos.ver`, el dinero sale en `null`. */
export function proyectarMontosDeRecibo(recibo: ReciboDto, vista: VistaDeMontos): ReciboDto {
  const avisados = { ...recibo, avisos: avisosParaQuienVeNovedades(recibo.avisos, vista) };
  const conAviso = conEnlacesDeAvisos(conAvisoDeCuotaAsumida(avisados));
  const visible = puedeVerEmbargos(vista) ? conAviso : conEmbargosGenericos(conAviso);
  if (vista.verMontos) return visible;
  const sinDinero: Partial<Record<(typeof DINERO_DEL_RECIBO)[number], null>> = {};
  for (const campo of DINERO_DEL_RECIBO) sinDinero[campo] = null;
  const lineas = visible.lineas.map((linea) => {
    const vacia: Partial<Record<(typeof DINERO_DE_LA_LINEA)[number], null>> = {};
    for (const campo of DINERO_DE_LA_LINEA) vacia[campo] = null;
    return { ...linea, ...vacia, repartoPorFuente: null };
  });
  const avisos = visible.avisos.map(({ monto: _sinMonto, ...aviso }) => aviso);
  return { ...visible, ...sinDinero, lineas, avisos };
}
