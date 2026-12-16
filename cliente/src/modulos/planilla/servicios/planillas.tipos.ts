/** Los tipos de Planillas tal como los manda y los recibe el servidor. Los montos viajan como texto, o `null` sin `montos.ver`. */

export type EstadoDePlanilla = 'borrador' | 'calculada' | 'aprobada' | 'pagada' | 'anulada';
export type TipoDePlanilla = 'ordinaria' | 'complementaria' | 'aguinaldo' | 'bono_14' | 'finiquito' | 'vacaciones';
export type TipoDeLinea = 'ingreso' | 'descuento' | 'aporte_patronal' | 'provision';
export type PapelDeInterviniente =
  | 'novedad'
  | 'ajuste'
  | 'calculo'
  | 'trabajadores'
  | 'alta_de_trabajador'
  | 'cambio_de_cuenta'
  | 'cambio_de_salario'
  | 'novedad_de_monto'
  | 'reparto_de_cuadrilla';

/** Una planilla como la manda el servidor; los totales vienen en `null` sin permiso de ver montos. */
export interface Planilla {
  id: string;
  numero: number;
  anio: number;
  grupoDePagoId: string;
  tipo: TipoDePlanilla;
  complementaA: string | null;
  desde: string;
  hasta: string;
  fechaDePago: string;
  fechaDeDevengo: string;
  mesDeSeguridadSocial: string;
  estado: EstadoDePlanilla;
  calculadaEn: string | null;
  aprobadaEn: string | null;
  anuladaEn: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  motivoBajoMinimo: string | null;
  motivoSinDocumento: string | null;
  aprobadaPorLaMismaPersona: boolean;
  localidadId: string | null;
  totalDevengado: string | null;
  totalDescuentos: string | null;
  totalNeto: string | null;
  totalAportes: string | null;
  totalProvisiones: string | null;
}

/** El período que sigue en un grupo y las fechas que se sugieren para crear su planilla. */
export interface SugerenciaDePlanilla {
  grupoDePagoId: string;
  desde: string;
  hasta: string;
  fechaDePago: string;
  mesDeSeguridadSocial: string;
}

export interface DatosDePlanillaNueva {
  grupoDePagoId: string;
  desde: string;
  hasta: string;
  fechaDePago: string | null;
  mesDeSeguridadSocial: string | null;
}

export interface FiltroDePlanillas {
  grupoDePagoId?: string;
  estado?: EstadoDePlanilla;
  anio?: number;
}

/** Un aviso del cálculo: su código y, si hace falta, un dato corto. */
export interface AvisoDeRecibo {
  codigo: string;
  detalle: string | null;
}

export interface LineaDeRecibo {
  id: string;
  conceptoId: string;
  codigo: string;
  tipo: TipoDeLinea;
  naturaleza: string;
  cantidad: string | null;
  valor: string | null;
  base: string | null;
  monto: string | null;
  origen: string;
  novedadId: string | null;
  motivoDeAjuste: string | null;
  pendienteNoDescontado: string | null;
  semanaDesde: string | null;
}

/** El recibo de una persona en una planilla, con sus líneas y avisos. */
export interface Recibo {
  id: string;
  numero: number;
  anio: number;
  trabajadorId: string;
  nombreDelTrabajador: string;
  grupoDePagoId: string;
  localidadId: string;
  afiliadoIgss: boolean;
  cotizaIgss: boolean;
  sinDocumento: boolean;
  diasPagados: string;
  diasLaborados: string;
  devengado: string | null;
  descuentos: string | null;
  neto: string | null;
  aportes: string | null;
  provisiones: string | null;
  avisos: AvisoDeRecibo[];
  estadoDePago: string;
  lineas: LineaDeRecibo[];
}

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
  desde: string | null;
  cambios: CambioDeLaFicha[];
  recibosBajoElMinimo: number;
  recibosSinDocumentoExcedido: number;
  /** Recibos con un embargo fijado a mano sobre el tope de la ley: no se puede aprobar hasta corregirlos. */
  recibosConEmbargoFijadoSobreElTope: number;
  /** Lo que la política de la empresa exige escribir al aprobar. */
  exigeMotivoBajoMinimo: boolean;
  exigeMotivoSinDocumento: boolean;
}

export interface PersonaSinRecibo {
  trabajadorId: string;
  codigo: string;
}

/** Lo que responde calcular: la planilla con sus totales y quienes quedaron sin recibo. */
export interface ResultadoDelCalculo {
  planilla: Planilla;
  sinRecibo: PersonaSinRecibo[];
  ajustesDescartados: number;
}

export interface DatosDeAprobacion {
  motivoBajoMinimo?: string | null;
  motivoSinDocumento?: string | null;
}

export interface DatosDeAnulacion {
  motivo: string;
  fecha?: string | null;
}

export interface DatosDeAjusteDeLinea {
  monto: string;
  motivo: string;
}
