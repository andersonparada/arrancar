import type {
  ClaseDeCosto,
  ClaseDeCostoElegible,
  ContrapartidaDeCosto,
  EstadoDeCosto,
  OrigenDeCosto,
} from '../../dominio/tipos-de-costo.js';

/** Un costo del activo; el monto va como texto con dos decimales (negativo en una nota de crédito). */
export interface CostoDto {
  id: string;
  activoId: string;
  origen: OrigenDeCosto;
  claseDeCosto: ClaseDeCosto;
  documentoDeCompraId: string | null;
  lineaDeDocumentoId: string | null;
  /** La mejora o el costo posterior al que pertenece; nulo si es de la capitalización. */
  mejoraId: string | null;
  /** Serie y número del documento del libro; nulo si no viene de una línea. */
  documento: string | null;
  proveedorNombre: string | null;
  fecha: string;
  monto: string;
  aplicaAlLibroFiscal: boolean;
  motivoFueraDelLibroFiscal: string | null;
  noEsEdificacion: boolean;
  documentoDeSoporte: string | null;
  descripcion: string | null;
  /** De dónde sale un costo manual (CT-ORI-g). */
  contrapartida: ContrapartidaDeCosto | null;
  /** El gasto de un costo de bien de control. */
  conceptoDeGastoId: string | null;
  estado: EstadoDeCosto;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

/** Los costos de un activo y su suma vigente. */
export interface CostosDeActivoDto {
  costos: CostoDto[];
  total: string;
}

/** Lo que se recibe para registrar un costo manual (E3). */
export interface SolicitudDeCostoManual {
  claseDeCosto: ClaseDeCostoElegible;
  fecha: string;
  montoCentavos: number;
  documentoDeSoporte: string;
  descripcion: string | null;
  aplicaAlLibroFiscal: boolean;
  motivoFueraDelLibroFiscal: string | null;
  noEsEdificacion: boolean;
  contrapartida: ContrapartidaDeCosto | null;
  /** Solo en un bien de control: a qué gasto va. */
  conceptoDeGastoId?: string | null;
}

/** Lo que la ventana de un costo manual necesita. */
export interface PropuestaDeCostoManualDto {
  procedenciaPropuesta: 'segun_clase' | 'ninguna';
  /** Solo en un bien de control con Contabilidad activa. */
  pideConcepto: boolean;
  conceptoPropuestoId: string | null;
  conceptos: { id: string; nombre: string }[];
}
