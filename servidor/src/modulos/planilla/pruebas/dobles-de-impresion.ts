import type {
  DatosDelPdfDeRecibos,
  LineaImprimible,
  PlanillaCitada,
  PoliticaDeImpresion,
  DetalleDeNovedad,
  ReciboImprimible,
} from '../aplicacion/dto/impresion.dto.js';
import type {
  ConsultasParaImprimir,
  GeneradorDePdfDeRecibos,
  PoliticasDeImpresion,
} from '../aplicacion/puertos/puertos-de-impresion.js';

export const POLITICA_POR_OMISION: PoliticaDeImpresion = {
  maximoPorSolicitud: 200,
  permitirSinAprobar: true,
  copias: 1,
  mostrarAportesPatronales: false,
  rotuloDeEmbargos: 'generico',
  leyendaDeConformidad: 'Recibí conforme.',
};

const SIN_FECHAS_QUE_CUBRA = { semanaDesde: null, fecha: null, tiempoPerdido: null, periodoDePrestacion: null };

/** Una línea de ingreso con los datos mínimos; los demás campos se cambian al llamarla. */
export function lineaDePrueba(cambios: Partial<LineaImprimible> = {}): LineaImprimible {
  return {
    id: 'linea-1',
    conceptoId: 'concepto-jornal',
    codigo: 'JORNAL',
    tipo: 'ingreso',
    naturaleza: 'salario_ordinario',
    cantidad: '5.00',
    valor: '110.0000',
    base: null,
    monto: '550.00',
    origen: 'novedad',
    novedadId: null,
    descuentoProgramadoId: null,
    motivoDeAjuste: null,
    pendienteNoDescontado: '0.00',
    ...SIN_FECHAS_QUE_CUBRA,
    repartoPorFuente: null,
    nombreDelConcepto: 'Jornal',
    imprimir: true,
    ordenEnRecibo: 10,
    ...cambios,
  };
}

const DATOS_DEL_RECIBO: ReciboImprimible = {
  id: 'recibo-1',
  periodoDesde: '2026-03-02',
  numero: 1,
  anio: 2026,
  trabajadorId: 'trabajador-1',
  nombreDelTrabajador: 'Ana Pérez',
  relacionId: 'relacion-1',
  condicionId: 'condicion-1',
  grupoDePagoId: 'grupo-1',
  localidadId: 'localidad-1',
  afiliadoIgss: true,
  cotizaIgss: true,
  sinDocumento: false,
  diasPagados: '5.00',
  diasLaborados: '5.00',
  baseSeguridadSocial: '550.00',
  baseIsr: '550.00',
  baseOrdinaria: '550.00',
  baseIndemnizacion: '550.00',
  baseVacaciones: '550.00',
  devengado: '550.00',
  descuentos: '26.69',
  neto: '523.31',
  aportes: '69.67',
  provisiones: '45.80',
  avisos: [],
  estadoDePago: 'pendiente',
  codigoDelTrabajador: 'T-001',
  nombreDelPuesto: 'Cortador',
  lineas: [],
};

const sinCantidad = { cantidad: null, valor: null };

const descuentoDelIgss = (): LineaImprimible =>
  lineaDePrueba({
    ...sinCantidad,
    id: 'linea-2',
    conceptoId: 'concepto-igss',
    codigo: 'IGSS_LABORAL',
    tipo: 'descuento',
    naturaleza: 'igss_laboral',
    monto: '26.69',
    nombreDelConcepto: 'Cuota laboral IGSS',
    ordenEnRecibo: 100,
  });

const cuotaPatronal = (): LineaImprimible =>
  lineaDePrueba({
    ...sinCantidad,
    id: 'linea-3',
    conceptoId: 'concepto-patronal',
    codigo: 'IGSS_PATRONAL',
    tipo: 'aporte_patronal',
    naturaleza: 'igss_patronal',
    monto: '69.67',
    nombreDelConcepto: 'Cuota patronal IGSS',
    ordenEnRecibo: 200,
  });

/** El jornal, el descuento del IGSS y la cuota patronal de un recibo normal. */
const lineasDelRecibo = (): LineaImprimible[] => [lineaDePrueba(), descuentoDelIgss(), cuotaPatronal()];

/** Un recibo de una persona afiliada con un jornal y el descuento del IGSS. */
export function reciboDePrueba(cambios: Partial<ReciboImprimible> = {}): ReciboImprimible {
  return { ...DATOS_DEL_RECIBO, lineas: lineasDelRecibo(), ...cambios };
}

/** Los recibos de la planilla y quién los consulta: todos o ninguno, a la manera de la base. */
export class RecibosParaImprimirEnMemoria implements ConsultasParaImprimir {
  constructor(public recibosGuardados: ReciboImprimible[] = []) {}
  detalle: DetalleDeNovedad[] = [];
  pagaron: PlanillaCitada[] = [];

  async planillasQuePagaron(): Promise<PlanillaCitada[]> {
    return this.pagaron;
  }

  async detalleDeNovedades(ids: string[]): Promise<DetalleDeNovedad[]> {
    return this.detalle.filter(({ novedadId }) => ids.includes(novedadId));
  }

  async recibos(): Promise<ReciboImprimible[]> {
    return this.recibosGuardados;
  }
}

/** Guarda lo que se le pidió dibujar y devuelve un PDF mínimo. */
export class GeneradorDePdfEnMemoria implements GeneradorDePdfDeRecibos {
  pedidos: DatosDelPdfDeRecibos[] = [];

  async generar(datos: DatosDelPdfDeRecibos): Promise<Buffer> {
    this.pedidos.push(datos);
    return Buffer.from('%PDF-prueba');
  }
}

export class PoliticaDeImpresionFija implements PoliticasDeImpresion {
  constructor(public politica: PoliticaDeImpresion = POLITICA_POR_OMISION) {}

  async paraImprimir(): Promise<PoliticaDeImpresion> {
    return this.politica;
  }
}
