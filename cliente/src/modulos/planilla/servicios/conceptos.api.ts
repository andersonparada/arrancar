import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type TipoDeConcepto = 'ingreso' | 'descuento' | 'aporte_patronal' | 'provision';

export type FormaDeCalculo =
  'monto_fijo' | 'monto_mensual' | 'por_dia' | 'por_hora' | 'por_unidad' | 'porcentaje' | 'formula' | 'sistema';

export type BaseDePorcentaje = 'seguridad_social' | 'isr' | 'ordinario' | 'devengado' | 'conceptos';

/** En qué bases entra un concepto; las da su naturaleza y solo se ajustan con permiso y motivo. */
export interface Afectaciones {
  afectaSeguridadSocial: boolean;
  afectaIsr: boolean;
  afectaIndemnizacion: boolean;
  afectaAguinaldoBono14: boolean;
  afectaVacaciones: boolean;
  cuentaParaMinimo: boolean;
  afectaBaseEmbargable: boolean;
}

/** Lo que se escribe de un concepto. */
export interface DatosDeConcepto {
  codigo: string;
  nombre: string;
  nombreEnRecibo: string | null;
  tipo: TipoDeConcepto;
  naturaleza: string;
  formaDeCalculo: FormaDeCalculo;
  referenciaDeProductividad: string | null;
  valor: string | null;
  proporcional: boolean;
  baseDePorcentaje: BaseDePorcentaje | null;
  conceptosBaseIds: string[];
  unidad: string | null;
  formulaTexto: string | null;
  ordenEnRecibo: number;
  imprimir: boolean;
  activo: boolean;
}

/** Concepto tal como lo manda el servidor. */
export interface Concepto extends DatosDeConcepto, Afectaciones {
  id: string;
  claveDeSistema: string | null;
  usaAfiliacion: boolean;
  afectacionesAjustadas: boolean;
  motivoDeAjuste: string | null;
  advertencias: string[];
}

export interface AjusteDeAfectaciones {
  afectaciones: Afectaciones;
  motivo: string;
}

/** Datos de ejemplo de una prueba de fórmula: número como texto, por nombre de variable, clave de parámetro o código. */
export interface PruebaDeFormulaSolicitada {
  formulaTexto: string;
  variables: Record<string, string>;
  parametros: Record<string, string>;
  conceptos: Record<string, string>;
}

export interface UsosDeFormula {
  variables: string[];
  parametros: string[];
  conceptos: string[];
}

export interface ResultadoDePruebaDeFormula {
  formulaTexto: string;
  usos: UsosDeFormula;
  usaAfiliacion: boolean;
  /** Los datos que faltan (los parámetros con `param.` delante); con alguno faltando no hay resultado. */
  faltantes: string[];
  resultado: string | null;
}

const RUTA = '/planilla/conceptos';

export class ApiConceptos {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Concepto[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Concepto>(`${RUTA}/${id}`);
  }

  crear(datos: DatosDeConcepto) {
    return this.http.crear<Concepto>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDeConcepto) {
    return this.http.reemplazar<Concepto>(`${RUTA}/${id}`, datos);
  }

  ajustarAfectaciones(id: string, ajuste: AjusteDeAfectaciones) {
    return this.http.reemplazar<Concepto>(`${RUTA}/${id}/afectaciones`, ajuste);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }

  probarFormula(solicitud: PruebaDeFormulaSolicitada) {
    return this.http.crear<ResultadoDePruebaDeFormula>(`${RUTA}/probar-formula`, solicitud);
  }
}

export const apiConceptos = new ApiConceptos(clienteHttp);
