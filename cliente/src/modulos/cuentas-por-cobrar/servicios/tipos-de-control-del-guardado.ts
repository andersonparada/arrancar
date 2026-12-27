import type { DestinoDeSalida, TipoDeAjuste, TipoDeComprobante } from './tipos-de-dinero-guardado';

export interface SalidaDelReporte {
  fecha: string;
  numero: string;
  destino: DestinoDeSalida;
  monto: string;
  entregadoA: string;
  concepto: string | null;
  tipoDeComprobante: TipoDeComprobante | null;
  numeroDeComprobante: string | null;
  banco: string | null;
  cuenta: string | null;
  boleta: string | null;
  motivo: string | null;
  registradaPor: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
}

/** Las salidas, los conteos, sus ajustes y lo anotado después de un ajuste (CXC-DG-C). */
export interface ControlDelGuardado {
  salidas: SalidaDelReporte[];
  /** Las del banco sin el módulo Bancos: se comprueban con el estado de cuenta. */
  porComprobar: SalidaDelReporte[];
  salidasPorDestino: { destino: DestinoDeSalida; cantidad: number; total: string }[];
  conteos: {
    fecha: string;
    hora: string;
    registradoPor: string | null;
    contadoPor: string | null;
    contado: string;
    esperado: string;
    diferencia: string;
  }[];
  ajustes: {
    fecha: string;
    tipo: TipoDeAjuste;
    monto: string;
    motivo: string;
    registradoPor: string | null;
    hechoPorUnaSolaPersona: boolean;
    fechaDeAnulacion: string | null;
    anuladoPor: string | null;
    motivoDeAnulacion: string | null;
  }[];
  anotadoDespuesDeUnAjuste: {
    fecha: string;
    tipo: 'recibo' | 'venta' | 'deposito' | 'deposito_anulado' | 'deposito_corregido' | 'devolucion';
    documento: string | null;
    monto: string;
    fechaDelAjuste: string;
    tipoDeAjuste: TipoDeAjuste;
  }[];
}
