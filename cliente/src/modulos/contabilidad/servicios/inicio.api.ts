import { clienteHttp, ErrorApi, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type CasoDeInicio = 'desde_la_carga' | 'posterior';

/** El inicio de la contabilidad de la empresa. */
export interface InicioContable {
  /** `AAAA-MM-DD`. */
  fecha: string;
  caso: CasoDeInicio;
  mascara: string;
  plantilla: string | null;
  firmaRepresentante: string | null;
  firmaContador: string | null;
  registroDelContador: string | null;
  /** Cuándo se armaron las aperturas de los módulos; nulo = aún no. Lo pone el servidor. */
  iniciadaEn?: string | null;
  iniciadaPor?: string | null;
}

/** Una línea de la apertura de un módulo; el dinero viaja como texto. */
export interface LineaDeVistaPrevia {
  rol: string;
  llave: string | null;
  etiqueta: string;
  debe: string;
  haber: string;
}

/** Lo de la carga inicial y lo de después de una cuenta; texto con signo (positivo = deudor). */
export interface CuentaDelDesglose {
  rol: string;
  llave: string | null;
  etiqueta: string;
  cargaInicial: string;
  movimientosPosteriores: string;
  total: string;
}

/** Lo que armaría un módulo con sus saldos al día anterior al inicio. */
export interface AperturaDeModulo {
  modulo: string;
  nombreDelModulo: string;
  /** Positivo = deudor. */
  saldoNeto: string;
  lineas: LineaDeVistaPrevia[];
  pendientes: string[];
  /** `null` si el módulo no separa su carga inicial o no hubo movimientos posteriores. */
  desglose: CuentaDelDesglose[] | null;
}

/** Las aperturas que se armarían con una fecha de inicio y lo que quedaría en la puente. */
export interface VistaPreviaDeAperturas {
  fechaDeInicio: string;
  fechaDeCorte: string;
  /** Lo que conviene revisar de las ventas y gastos de la apertura. */
  avisoDeResultados: string | null;
  modulos: AperturaDeModulo[];
  puente: {
    deLosModulos: string;
    efectivoContado: string;
    delContador: string;
    diferencia: string;
    hayPartidaDelContador: boolean;
  };
  /** Roles (llaves de rol) con saldos que aún no tienen cuenta enlazada. */
  sinEnlace: string[];
  /** Lo que se marcó como resuelto a mano y la apertura nueva puede repetir; con casos, armar pide motivo. */
  resueltasAMano?: { casos: string[]; aviso: string | null };
}

export class ApiInicio {
  constructor(private readonly http: ClienteHttp) {}

  /** El inicio, o `null` si la empresa todavía no inició su contabilidad. */
  /** Si la carga inicial de la empresa está cerrada (la ruta es del módulo de empresas; aquí solo se lee). */
  async cargaInicialCerrada(empresaId: string): Promise<boolean> {
    const carga = await this.http.obtener<{ cerrada: boolean }>(`/empresas/${empresaId}/carga-inicial`);
    return carga.cerrada;
  }

  /** La fecha de inicio de la empresa en su carga inicial, o `null` si todavía no la define. */
  async fechaDeLaCarga(empresaId: string): Promise<string | null> {
    const carga = await this.http.obtener<{ fechaDeInicio: string | null }>(`/empresas/${empresaId}/carga-inicial`);
    return carga.fechaDeInicio;
  }

  async obtener(): Promise<InicioContable | null> {
    try {
      return await this.http.obtener<InicioContable>('/contabilidad/inicio');
    } catch (error) {
      if (error instanceof ErrorApi && error.estado === 404) return null;
      throw error;
    }
  }

  guardar(datos: InicioContable & { motivo?: string }) {
    return this.http.reemplazar<InicioContable>('/contabilidad/inicio', datos);
  }

  /** Lo que armaría cada módulo si la contabilidad empezara en `fecha`; no escribe nada. */
  vistaPrevia(fecha: string) {
    return this.http.obtener<VistaPreviaDeAperturas>('/contabilidad/inicio/vista-previa-de-aperturas', { fecha });
  }

  /** Arma las aperturas de los módulos de un inicio que quedó sin ellas. */
  armarAperturas(motivo?: string) {
    return this.http.crear<InicioContable>('/contabilidad/inicio/aperturas', motivo ? { motivo } : undefined);
  }
}

export const apiInicio = new ApiInicio(clienteHttp);
