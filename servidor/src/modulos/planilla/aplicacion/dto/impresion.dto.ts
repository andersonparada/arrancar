import type { EntregaDePlanilla } from './planilla.dto.js';
import type { ClaseDeNovedad } from '../../dominio/datos-de-novedad.js';
import type { EstadoDePlanilla, TipoDePlanilla } from '../../dominio/datos-de-planilla.js';
import type { CausaDelDiaIncompleto } from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import type { ComputoDeFiniquitoDto } from './computo-de-finiquito.dto.js';
import type { LineaDeReciboDto, ReciboDto } from './recibo.dto.js';

/** Una línea del recibo con lo que hace falta para imprimirla: el nombre del concepto y si se imprime. */
export interface LineaImprimible extends LineaDeReciboDto {
  nombreDelConcepto: string;
  imprimir: boolean;
  ordenEnRecibo: number;
  /** En un embargo: el juzgado y el expediente de la orden, que solo ve quien tiene `planilla.embargos.ver` (la constancia). */
  expedienteDelEmbargo?: string | null;
  /** En un préstamo de tercero o un descuento voluntario: el nombre del tercero con quien se tiene (la constancia). */
  nombreDelTercero?: string | null;
  /** En una línea de vacaciones gozadas: las fechas y los días hábiles de su goce. */
  goce?: GoceDeLaLinea | null;
}

/** Lo que el recibo dice del goce que paga. */
export interface GoceDeLaLinea {
  primerDia: string;
  ultimoDia: string;
  diasHabiles: string;
}

/** Un recibo con el código y el puesto del trabajador y sus líneas con nombre. */
export interface ReciboImprimible extends Omit<ReciboDto, 'lineas'> {
  codigoDelTrabajador: string;
  nombreDelPuesto: string;
  /** El día en que se entregó su dinero, si el recibo ya está pagado. */
  pagadoEl?: string | null;
  /** Las horas por semana si la condición es de jornada parcial: con ellas la bonificación puede ser proporcional. */
  horasSemanales?: string | null;
  lineas: LineaImprimible[];
}

/** Lo que el recibo no guarda de una novedad pagada: su fecha, sus labores y si el día quedó cortado (PL-DIA §12.1). */
export interface DetalleDeNovedad {
  novedadId: string;
  fecha: string;
  clase: ClaseDeNovedad;
  /** La descripción de cada tarjeta que la novedad paga («Corte · por caja»); vacía fuera de El día de la cuadrilla. */
  labores: string[];
  /** La unidad del destajo, si nació de una labor o se pasó a recargo. */
  unidad: string | null;
  /** En las horas con recargo de un destajo, lo producido. */
  producido?: string | null;
  causa: CausaDelDiaIncompleto | null;
  /** La parte del día que la persona trabajó, según la asistencia. */
  parte: string | null;
  /** El horario corto de ese día, solo si a la persona se le aplicó. */
  horasDelDiaCorto?: string | null;
  /** La puso la oficina al atender el día («Se pagó aparte»): no es de ninguna labor. */
  pagadaAparte: boolean;
}

/** Las reglas con que la empresa imprime los recibos (configuración de `planilla.recibos_pdf.*`). */
export interface PoliticaDeImpresion {
  maximoPorSolicitud: number;
  permitirSinAprobar: boolean;
  copias: 1 | 2;
  mostrarAportesPatronales: boolean;
  /** `planilla.embargos.rotulo_en_boleta`: cómo se rotula un embargo en la boleta. */
  rotuloDeEmbargos: 'generico' | 'concepto';
  leyendaDeConformidad: string;
}

/** Quién emite los recibos. */
export interface EmpresaParaImprimir {
  nombre: string;
  nit: string | null;
}

/** La planilla a la que pertenecen los recibos impresos. */
export interface PlanillaParaImprimir {
  numero: number;
  anio: number;
  desde: string;
  hasta: string;
  fechaDePago: string;
  entrega?: EntregaDePlanilla;
  estado: EstadoDePlanilla;
  tipo: TipoDePlanilla;
  grupo: string;
}

/** La ordinaria que citaron las constancias de las versiones 1 a 3 (§23.4.1, opción a). */
export interface CitaDeLaOrdinaria {
  numero: number;
  anio: number;
}

/** Una planilla aprobada o pagada que le paga a la persona salario hasta la fecha de fin. */
export interface PlanillaCitada {
  tipo: 'ordinaria' | 'complementaria';
  numero: number;
  anio: number;
}

/** Cómo sale la constancia de un recibo: con qué versión del texto y, si es copia, de qué emisión. */
export interface EmisionParaImprimir {
  version: number;
  /** `aaaa-mm-dd` de la primera emisión; con ella la constancia dice «Reimpresión, copia…». `null` en el original. */
  reimpresionDe: string | null;
  /** La ordinaria citada, congelada en la primera emisión: la reimpresión repite lo que dijo el original (P-14 a). */
  ordinaria: CitaDeLaOrdinaria | null;
  /** Desde la versión 4, las planillas citadas, también congeladas; vacía si ninguna le pagaba aún. */
  planillas: PlanillaCitada[];
}

/** Todo lo que el generador del PDF necesita; no hay nada más que leer. */
export interface DatosDelPdfDeRecibos {
  empresa: EmpresaParaImprimir;
  planilla: PlanillaParaImprimir;
  recibos: ReciboImprimible[];
  politica: PoliticaDeImpresion;
  /** En una planilla de Bono 14 o aguinaldo: el cómputo de cada recibo, para que diga cómo se calculó. */
  prestaciones?: ComputoDeFiniquitoDto[];
  /** El detalle por fecha y labor de lo trabajado; solo lo lleva el recibo de pago, no la constancia. */
  detalle?: DetalleDeNovedad[];
  /** Con esto el PDF es la constancia de liquidación de un finiquito, no el recibo de pago. */
  constancia?: {
    computos: ComputoDeFiniquitoDto[];
    /** Por recibo, las planillas que le pagan salario hasta su fecha de fin; es lo que cita un proyecto. */
    pagaron: Record<string, PlanillaCitada[]>;
    /** Por recibo; el que falta sale como original con la versión vigente del texto. */
    emisiones: Record<string, EmisionParaImprimir>;
  };
}

/** El archivo que se descarga: su nombre ya saneado y su contenido. */
export interface ArchivoGenerado {
  nombre: string;
  contenido: Buffer;
}

/** Una columna del reporte: un concepto que aparece en algún recibo. */
export interface ColumnaDelReporte {
  conceptoId: string;
  codigo: string;
  nombre: string;
  tipo: LineaImprimible['tipo'];
}

/** Las sumas de un recibo o de toda la planilla, con dos decimales como texto. */
export interface SumasDelReporte {
  /** Por concepto: solo los conceptos que la fila tiene. */
  montos: Record<string, string>;
  devengado: string;
  descuentos: string;
  neto: string;
  aportes: string;
  provisiones: string;
}

/** Una fila del reporte: un recibo con su monto por concepto. */
export interface FilaDelReporte extends SumasDelReporte {
  reciboId: string;
  numero: number;
  codigoDelTrabajador: string;
  nombreDelTrabajador: string;
  diasPagados: string;
}

/** La planilla del período: recibos en filas, conceptos en columnas y la suma de cada una. */
export interface ReporteDePlanilla {
  planilla: PlanillaParaImprimir;
  empresa: EmpresaParaImprimir;
  columnas: ColumnaDelReporte[];
  filas: FilaDelReporte[];
  totales: SumasDelReporte;
}
