import type { AjustesDeNaturaleza } from '../../../dominio/contingencia-laboral.js';
import type {
  CondicionParaAvisosDeContrato,
  RelacionParaAvisosDeContrato,
} from '../../../dominio/avisos-de-contrato.js';
import type { TipoDePago } from '../../../dominio/datos-de-puesto.js';
import type { CausaDeFin, ModalidadDelPlazo } from '../../../dominio/datos-de-relacion.js';
import type { EstadoDelFiniquito } from '../../../dominio/finiquito-pendiente.js';

/** Una relación de una persona con lo que hace falta para avisar de su contrato, su terminación y su finiquito. */
export interface RelacionDeContingencia extends RelacionParaAvisosDeContrato {
  id: string;
  causaDeFin: CausaDeFin | null;
  modalidadDelPlazo: ModalidadDelPlazo | null;
  fechaDeFinEstimada: string | null;
  /** Cómo se le paga según su última condición. */
  tipoDePago: TipoDePago | null;
  /** La fecha de su última novedad vigente. */
  ultimaNovedad: string | null;
  finiquito: EstadoDelFiniquito;
}

/** Una persona activa con sus relaciones (la más reciente primero) y condiciones, como las lee la ficha. */
export interface PersonaDeContingencia {
  id: string;
  nombre: string;
  esMadre: boolean;
  datosIncompletos: boolean;
  afiliadoIgss: boolean;
  numeroDeAfiliacion: string | null;
  relaciones: RelacionDeContingencia[];
  condiciones: CondicionParaAvisosDeContrato[];
}

/** Un recibo donde no se cotizó al IGSS, con las tasas vigentes al fin de su período (porcentajes como texto). */
export interface ReciboSinCotizar {
  trabajadorId: string;
  afiliado: boolean;
  /** Centavos. */
  base: number;
  igssLaboralPct: string;
  igssPatronalPct: string;
  irtraPct: string;
  intecapPct: string;
  aplicaIrtra: boolean;
  aplicaIntecap: boolean;
}

/** Lo que la empresa decidió en la configuración y que cambia lo que el reporte avisa o cómo lo clasifica. */
export interface PoliticaDeContingencia {
  diasParaPagarElFiniquito: number;
  diasSinActividad: number;
  /** Días pagados sin DPI por persona y año calendario (`planilla.sin_dpi.dias_por_anio`). */
  diasSinDpiPorAnio: number;
  /** Días que un retiro de efectivo puede seguir abierto antes de avisar (`planilla.retiros.dias_para_aviso`). */
  diasParaAvisoDeRetiro: number;
  finiquitoHabilitado: boolean;
  cuotasOmitidas: 'revelar' | 'provisionar';
  naturalezas: AjustesDeNaturaleza;
}

/** Un hallazgo del reporte; una fila puede llevar varios códigos de aviso. */
export interface Hallazgo {
  avisos: string[];
  trabajador: string | null;
  desde: string | null;
  detalle: string;
}

/** Lo que las reglas de las personas necesitan saber del corte y de la política. */
export interface ContextoDeHallazgos {
  desde: string;
  corte: string;
  diasMaxContratoVerbal: number | null;
  politica: PoliticaDeContingencia;
}
