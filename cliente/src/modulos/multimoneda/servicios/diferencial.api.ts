import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type NaturalezaDeLaPartida =
  'cuenta_bancaria' | 'cuenta_por_pagar' | 'saldo_a_favor' | 'conversion' | 'reversion_por_anulacion';
export type MetodoDelDiferencial = 'acumulativo' | 'reversion';

/** Cómo se trata un monto en el ISR según el régimen; solo una sugerencia para el contador. */
export interface SugerenciaFiscal {
  trato: string;
  texto: string;
}

/** Una partida con su diferencial del mes. Los montos viajan en centavos; positivo es ganancia. */
export interface FilaDelDiferencial {
  modulo: string;
  recurso: string;
  registroId: string;
  descripcion: string;
  ruta: string | null;
  moneda: string;
  naturaleza: NaturalezaDeLaPartida;
  saldoAlInicioCentavos: number;
  saldoAlFinalCentavos: number;
  baseEnQuetzalesCentavos: number;
  tipoDeCierre: string | null;
  realizadoCentavos: number;
  noRealizadoCentavos: number;
  reversionCentavos: number;
  resultadoCentavos: number;
  sugerenciaDelRealizado: SugerenciaFiscal | null;
  sugerenciaDelNoRealizado: SugerenciaFiscal | null;
}

export interface TotalesDelDiferencial {
  realizadoCentavos: number;
  noRealizadoCentavos: number;
  reversionCentavos: number;
  gananciasCentavos: number;
  perdidasCentavos: number;
  resultadoCentavos: number;
}

export interface TotalesPorNaturaleza extends TotalesDelDiferencial {
  naturaleza: NaturalezaDeLaPartida;
}

export interface TipoDeCierreUsado {
  moneda: string;
  fecha: string;
  fechaDelTipo: string;
  referencia: string;
}

export interface ReporteDelDiferencial {
  mes: string;
  desde: string;
  hasta: string;
  moneda: string | null;
  metodo: MetodoDelDiferencial;
  filas: FilaDelDiferencial[];
  totales: TotalesDelDiferencial;
  totalesPorNaturaleza: TotalesPorNaturaleza[];
  tiposDeCierre: TipoDeCierreUsado[];
  fuente: string;
  leyendaFiscal: string;
  avisos: string[];
}

export type MotivoDeRevision = 'tipo_anterior' | 'tipo_distinto_del_vigente';

/** Una operación cuyo tipo de cambio conviene revisar; no se corrige desde aquí. */
export interface OperacionPorRevisar {
  modulo: string;
  recurso: string;
  registroId: string;
  descripcion: string;
  ruta: string | null;
  moneda: string;
  fecha: string;
  fechaDelTipoDeCambio: string;
  tipoDeCambio: string;
  montoEnMonedaCentavos: number;
  montoEnQuetzalesCentavos: number;
  motivos: MotivoDeRevision[];
  tipoVigente: string | null;
  diferenciaEnQuetzalesCentavos: number | null;
}

export interface ListaPorRevisar {
  desde: string;
  hasta: string;
  operaciones: OperacionPorRevisar[];
}

/** Mes `AAAA-MM` y, si se quiere, una sola moneda (el mismo filtro de la pantalla y del Excel). */
export interface FiltroDelDiferencial {
  mes: string;
  moneda?: string;
  [clave: string]: string | undefined;
}

export interface RangoPorRevisar {
  desde: string;
  hasta: string;
  [clave: string]: string;
}

const RUTA = '/multimoneda/diferencial';

/** «Diferencial cambiario» (con su Excel) y «Operaciones por revisar»: solo lectura. */
export class ApiDiferencial {
  constructor(private readonly http: ClienteHttp) {}

  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  reporte(filtro: FiltroDelDiferencial) {
    return this.http.obtener<ReporteDelDiferencial>(RUTA, filtro);
  }

  porRevisar(rango: RangoPorRevisar) {
    return this.http.obtener<ListaPorRevisar>(`${RUTA}/por-revisar`, rango);
  }
}

export const apiDiferencial = new ApiDiferencial(clienteHttp);
