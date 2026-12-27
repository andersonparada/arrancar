import type { TipoDeAjusteDeConteo } from '../../dominio/conteos/tipos-de-ajuste.js';
import type { DestinoDeSalida, TipoDeComprobanteDeSalida } from '../../dominio/salidas/tipos-de-salida.js';

type Rango = { desde: string; hasta: string };

/** Una salida como la revisa el dueño, también las anuladas. */
export interface SalidaLeida {
  fecha: string;
  numero: string;
  destino: DestinoDeSalida;
  montoCentavos: number;
  entregadoA: string;
  concepto: string | null;
  tipoDeComprobante: TipoDeComprobanteDeSalida | null;
  numeroDeComprobante: string | null;
  banco: string | null;
  cuenta: string | null;
  boleta: string | null;
  motivo: string | null;
  registradaPor: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
}

export interface ConteoLeido {
  fecha: string;
  /** `HH:MM`, hora de Guatemala. */
  hora: string;
  registradoPor: string | null;
  contadoPor: string | null;
  contadoCentavos: number;
  esperadoCentavos: number;
}

export interface AjusteLeido {
  /** La del conteo. */
  fecha: string;
  tipo: TipoDeAjusteDeConteo;
  montoCentavos: number;
  motivo: string;
  registradoPor: string | null;
  /** Lo registró quien contó. */
  hechoPorUnaSolaPersona: boolean;
  fechaDeAnulacion: string | null;
  anuladoPor: string | null;
  motivoDeAnulacion: string | null;
}

export type TipoAnotadoDespues =
  'recibo' | 'venta' | 'deposito' | 'deposito_anulado' | 'deposito_corregido' | 'devolucion';

/** Efectivo que se anotó o se deshizo después de un ajuste vigente, con la fecha de su conteo o antes (§24). */
export interface AnotadoDespuesDeUnAjuste {
  fecha: string;
  tipo: TipoAnotadoDespues;
  documento: string | null;
  montoCentavos: number;
  /** El más reciente de los que le tocan. */
  fechaDelAjuste: string;
  tipoDeAjuste: TipoDeAjusteDeConteo;
}

/** Las salidas, los conteos y lo anotado después de un ajuste (CXC-DG-C). Cada método corre en la transacción. */
export interface ConsultasDelControlDelGuardado {
  /** Las del período y las anteriores anuladas en él. */
  salidas(rango: Rango): Promise<SalidaLeida[]>;
  conteos(rango: Rango): Promise<ConteoLeido[]>;
  ajustes(rango: Rango): Promise<AjusteLeido[]>;
  /** Con el documento o su ajuste dentro del período. */
  anotadoDespuesDeUnAjuste(rango: Rango): Promise<AnotadoDespuesDeUnAjuste[]>;
}
