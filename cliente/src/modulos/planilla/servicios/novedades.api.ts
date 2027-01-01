import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe, type IntercambioDeDatos } from '@/modulos/core/servicios/intercambio';

/** Las que se escriben en «Novedades». */
export type ClaseQueSeEscribe = 'ausencia' | 'dias' | 'horas' | 'unidades' | 'monto' | 'horas_en_descanso_o_asueto';
/** El trabajo en el día de descanso o en un asueto: horas que se pagan con recargo, además del día ya pagado. */
export const CLASE_EN_DESCANSO = 'horas_en_descanso_o_asueto';
/** `horas_ordinarias` solo llega de El día de la cuadrilla. */
export type ClaseDeNovedad = ClaseQueSeEscribe | 'horas_ordinarias';
export type MotivoDeAusencia =
  'injustificada' | 'permiso_sin_goce' | 'suspension_igss' | 'suspension_sin_cobertura_igss' | 'permiso_con_goce';
export type EstadoDeNovedad = 'vigente' | 'anulada';

/** Una novedad como la manda el servidor; el monto de la clase `monto` llega en `null` sin ver montos. */
export interface Novedad {
  id: string;
  trabajadorId: string;
  localidadId: string;
  grupoDePagoId: string;
  fecha: string;
  clase: ClaseDeNovedad;
  /** «vacaciones» es un goce: se registra aparte y no se ofrece al capturar. */
  motivoDeAusencia: MotivoDeAusencia | 'vacaciones' | null;
  conceptoId: string | null;
  cantidad: string | null;
  monto: string | null;
  /** Primer día del período de aguinaldo o Bono 14 que paga una novedad de monto; `null` en las demás. */
  periodoDePrestacion?: string | null;
  origen: string;
  moduloDeOrigen: string | null;
  planillaId: string | null;
  estado: EstadoDeNovedad;
  observaciones: string | null;
  /** En las horas con recargo de un destajo, lo que se produjo en ellas. */
  loProducido?: { cantidad: string; unidad: string };
  /** La jornada de cuadrilla de la que salió: se corrige desde ella. */
  jornadaDeCuadrillaId?: string | null;
  /** Solo en el goce de vacaciones. */
  diasHabiles?: string | null;
  pagoDeVacaciones?: 'planilla' | 'con_su_sueldo' | 'ya_pagado' | null;
  /** Solo al registrarla: algo que conviene revisar y no impidió guardarla. */
  aviso?: string;
}

/** Los motivos con los que se justifica una falta. */
export type MotivoQueJustifica = Exclude<MotivoDeAusencia, 'injustificada'>;

/** Lo que hizo el servidor al justificar una falta, según el estado real de la planilla que la había tomado. */
export interface JustificacionHecha {
  caso: 'sin_planilla' | 'calculada' | 'cerrada';
  planilla: { id: string; numero: number; anio: number; complementaA: string | null } | null;
}

/** Lo que se escribe de una novedad. */
export interface DatosDeNovedad {
  trabajadorId: string;
  fecha: string;
  clase: ClaseQueSeEscribe;
  motivoDeAusencia?: MotivoDeAusencia | null;
  conceptoId?: string | null;
  cantidad?: string | null;
  monto?: string | null;
  /** Obligatorio en el monto de un concepto de aguinaldo o Bono 14: el 1 de diciembre o el 1 de julio del período. */
  periodoDePrestacion?: string | null;
  /** Lo que sustenta una comisión; el monto lo calcula el servidor. */
  comision?: DetalleDeComision | null;
  observaciones?: string | null;
  /** En las horas con recargo de quien trabajó a destajo: lo que produjo en ellas. */
  producido?: { conceptoId: string; cantidad: string } | null;
}

/** Lo ganado antes de devoluciones, lo devuelto, el mes en que se ganó y si se gana al vender o al cobrar. */
export interface DetalleDeComision {
  bruta: string;
  devoluciones: string;
  netaPorContrato: boolean;
  ganadaEn: string | null;
  /** Los días en que se ganó; sin ellos vale el mes. */
  ganadaDesde?: string | null;
  ganadaHasta?: string | null;
  /** Los días trabajados en ese tiempo, de quien no los anota. */
  diasTrabajados?: string | null;
  por: 'venta' | 'cobro';
}

/** Lo más que el servidor acepta por solicitud. */
export const TOPE_DE_NOVEDADES_POR_LOTE = 200;

const RUTA = '/planilla/novedades';

/** Las novedades: las de una planilla en borrador (grilla) y las que se mandan sin planilla desde el campo. */
/** El pago de aguinaldo o Bono 14 que se está escribiendo. */
export interface PagoPorRevisar {
  trabajadorId: string;
  conceptoId: string;
  fecha: string;
  monto: string;
  periodoDePrestacion: string;
}

export interface AvisoDelPago {
  codigo: string;
  mensaje: string;
}

export class ApiNovedades {
  constructor(private readonly http: ClienteHttp) {}

  /**
   * Excel de los pagos de aguinaldo y Bono 14 (novedades de monto): exportar todos, y bajar la plantilla e importar los
   * de una planilla (las filas quedan en ella).
   */
  intercambioDeLaPlanilla(planillaId: string): IntercambioDeDatos {
    const rutaDeLaPlanilla = `/planilla/planillas/${planillaId}/novedades-excel`;
    return {
      exportar: intercambioDe(this.http, RUTA).exportar,
      plantilla: intercambioDe(this.http, rutaDeLaPlanilla).plantilla,
      importar: intercambioDe(this.http, rutaDeLaPlanilla).importar,
    };
  }

  /** Las novedades de un grupo y un rango de fechas (para ver lo que ya se registró). */
  listar(filtro: {
    grupoDePagoId?: string;
    trabajadorId?: string;
    desde?: string;
    hasta?: string;
    motivo?: 'vacaciones';
    /** Solo lo que dura hasta esta fecha o más: con `hasta`, lo que se cruza con un período. */
    terminaDesde?: string;
    /** Solo lo registrado hasta ese momento (ISO). */
    registradasHasta?: string;
  }) {
    return this.http.obtener<Novedad[]>(RUTA, { ...filtro });
  }

  deLaPlanilla(planillaId: string) {
    return this.http.obtener<Novedad[]>(`/planilla/planillas/${planillaId}/novedades`);
  }

  /** Todo o nada; cada novedad se revisa contra el período y el grupo de la planilla. */
  /** Los avisos de un pago de aguinaldo o Bono 14 que todavía no se registra. */
  avisosDelPago(planillaId: string, pago: PagoPorRevisar) {
    return this.http.crear<AvisoDelPago[]>(`/planilla/planillas/${planillaId}/aviso-de-prestacion`, pago);
  }

  registrarEnLaPlanilla(planillaId: string, novedades: DatosDeNovedad[]) {
    return this.http.crear<Novedad[]>(`/planilla/planillas/${planillaId}/novedades`, { novedades });
  }

  /**
   * Todo o nada; sin planilla, solo contra la condición vigente de cada persona. Con la misma clave de idempotencia, un
   * reintento tras un corte de red no repite lo ya guardado.
   */
  registrarDeCampo(novedades: DatosDeNovedad[], claveDeIdempotencia?: string) {
    return this.http.crear<Novedad[]>(`${RUTA}/campo`, { novedades, claveDeIdempotencia });
  }

  /** El permiso y la anulación de la falta van juntos: con la misma clave, un reintento no repite nada. */
  justificar(novedadId: string, motivo: MotivoQueJustifica, claveDeIdempotencia: string) {
    return this.http.crear<JustificacionHecha>(`${RUTA}/${novedadId}/justificar`, { motivo, claveDeIdempotencia });
  }

  anular(novedadId: string) {
    return this.http.crear(`${RUTA}/${novedadId}/anular`);
  }
}

export const apiNovedades = new ApiNovedades(clienteHttp);
