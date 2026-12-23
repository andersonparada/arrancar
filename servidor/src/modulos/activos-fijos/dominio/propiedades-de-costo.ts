import type { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { ClaseDeCosto, ContrapartidaDeCosto, EstadoDeCosto, OrigenDeCosto } from './tipos-de-costo.js';

export type CostoId = Identificador<'Costo'>;

/** El costo con el que se guarda. El monto va en centavos enteros: nunca se calcula con decimales. */
export interface PropiedadesDeCosto {
  id: CostoId;
  empresaId: Identificador<'Empresa'>;
  activoId: string;
  origen: OrigenDeCosto;
  claseDeCosto: ClaseDeCosto;
  documentoDeCompraId: string | null;
  lineaDeDocumentoId: string | null;
  /** La mejora o el costo posterior que lo agrupa (activo en uso); nulo si es de la capitalización. */
  mejoraId: string | null;
  /** La división que lo creó (AFI-5); nulo en los demás. */
  divisionId: string | null;
  /** El documento de Inventarios (salida a obra) que lo creó; solo con `origen = 'inventario'`, sin llave (INV-AF). */
  referenciaDeOrigen: string | null;
  fecha: string;
  montoCentavos: number;
  aplicaAlLibroFiscal: boolean;
  motivoFueraDelLibroFiscal: string | null;
  noEsEdificacion: boolean;
  documentoDeSoporte: string | null;
  archivoId: string | null;
  descripcion: string | null;
  /** El gasto de un costo de bien de control (CT-ORI-g). */
  conceptoDeGastoId: string | null;
  /** De dónde sale un costo manual; nula en los demás orígenes y en los anteriores a CT-ORI-g. */
  contrapartida: ContrapartidaDeCosto | null;
  /** El primer costo de la cadena, si nació de una reclasificación entre obras. */
  costoRaizId: string | null;
  estado: EstadoDeCosto;
  anuladoEn: Date | null;
  anuladoPor: string | null;
  motivoDeAnulacion: string | null;
}

/** Lo que dice quien registra un costo a mano (E3): su soporte y, si no va al libro fiscal, el porqué (V-8). */
export interface DatosDeCostoManual {
  claseDeCosto: ClaseDeCosto;
  fecha: string;
  montoCentavos: number;
  documentoDeSoporte: string;
  descripcion: string | null;
  aplicaAlLibroFiscal: boolean;
  motivoFueraDelLibroFiscal: string | null;
  noEsEdificacion: boolean;
  /** La mejora o el costo posterior al que pertenece. */
  mejoraId?: string | null;
  contrapartida: ContrapartidaDeCosto | null;
  conceptoDeGastoId?: string | null;
}
