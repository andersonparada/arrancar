import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type {
  ClaseDeContrato,
  FichaDeContrato,
  FormaDeRenta,
  LadoDeContrato,
  PeriodicidadDeRenta,
  QuienPagaElIusi,
  TipoDeDocumentoDeContrato,
} from '../../servicios/contratos.api';
import { hoyEnIso } from '../mediciones/edicion-de-medicion';

/** Una parcela elegida para el contrato; `superficieM2` vacío quiere decir que lo cubre entero. */
export interface ParcelaElegida {
  parcelaId: string;
  superficieM2: string;
}

/** Lo que muestra el formulario de un contrato: todo con texto, como lo escribe el operador. */
export interface EdicionDeContrato {
  id: string | null;
  localidadId: string | null;
  clase: ClaseDeContrato;
  lado: LadoDeContrato;
  contraparteId: string | null;
  fechaDeInicio: string;
  fechaDeFin: string;
  prorrogaAutomatica: boolean;
  formaDeRenta: FormaDeRenta | null;
  periodicidad: PeriodicidadDeRenta | null;
  montoPorPeriodo: string;
  moneda: string;
  montoIncluyeIva: boolean;
  cantidadPorPeriodo: string;
  unidadDeEspecie: string;
  porcentajeDeCosecha: string;
  producto: string;
  articuloId: string | null;
  unidadDeEspecieId: string | null;
  diaDeVencimiento: string;
  mesesDeRentaAnticipada: string;
  iusiACargoDe: QuienPagaElIusi;
  tipoDeDocumento: TipoDeDocumentoDeContrato | null;
  documento: string;
  inscrito: boolean;
  fechaDeInscripcion: string;
  datosDeInscripcion: string;
  observaciones: string;
  parcelas: ParcelaElegida[];
  abrirUsoCedido: boolean;
}

/** Con qué se abre un contrato nuevo; la localidad y las parcelas pueden venir ya elegidas (desde la ficha de una parcela). */
export interface InicioDeContrato {
  localidadId?: string | null;
  parcelaIds?: string[];
}

/** La parte del formulario que es la renta. */
type RentaEnEdicion = Pick<
  EdicionDeContrato,
  | 'formaDeRenta'
  | 'periodicidad'
  | 'montoPorPeriodo'
  | 'moneda'
  | 'montoIncluyeIva'
  | 'cantidadPorPeriodo'
  | 'unidadDeEspecie'
  | 'porcentajeDeCosecha'
  | 'producto'
  | 'articuloId'
  | 'unidadDeEspecieId'
  | 'diaDeVencimiento'
  | 'mesesDeRentaAnticipada'
>;

/** La parte del formulario que es el papel del contrato y su inscripción. */
type DocumentoEnEdicion = Pick<
  EdicionDeContrato,
  'tipoDeDocumento' | 'documento' | 'inscrito' | 'fechaDeInscripcion' | 'datosDeInscripcion'
>;

/** La renta más común: en dinero, cada mes, en quetzales. */
const rentaNueva = (): RentaEnEdicion => ({
  formaDeRenta: 'dinero',
  periodicidad: 'mensual',
  montoPorPeriodo: '',
  moneda: 'GTQ',
  montoIncluyeIva: false,
  cantidadPorPeriodo: '',
  unidadDeEspecie: '',
  porcentajeDeCosecha: '',
  producto: '',
  articuloId: null,
  unidadDeEspecieId: null,
  diaDeVencimiento: '',
  mesesDeRentaAnticipada: '0',
});

const documentoNuevo = (): DocumentoEnEdicion => ({
  tipoDeDocumento: null,
  documento: '',
  inscrito: false,
  fechaDeInscripcion: '',
  datosDeInscripcion: '',
});

/** Un contrato nuevo: un arrendamiento recibido en dinero que empieza hoy, lo más común. */
export const contratoNuevo = (inicio: InicioDeContrato = {}): EdicionDeContrato => ({
  id: null,
  localidadId: inicio.localidadId ?? null,
  clase: 'arrendamiento',
  lado: 'recibido',
  contraparteId: null,
  fechaDeInicio: hoyEnIso(),
  fechaDeFin: '',
  prorrogaAutomatica: false,
  ...rentaNueva(),
  iusiACargoDe: 'arrendador',
  ...documentoNuevo(),
  observaciones: '',
  parcelas: (inicio.parcelaIds ?? []).map((parcelaId) => ({ parcelaId, superficieM2: '' })),
  abrirUsoCedido: true,
});

const rentaDe = (ficha: FichaDeContrato): RentaEnEdicion => ({
  formaDeRenta: ficha.formaDeRenta,
  periodicidad: ficha.periodicidad,
  montoPorPeriodo: textoDeEdicion(ficha.montoPorPeriodo),
  moneda: ficha.moneda ?? 'GTQ',
  montoIncluyeIva: ficha.montoIncluyeIva ?? false,
  cantidadPorPeriodo: textoDeEdicion(ficha.cantidadPorPeriodo),
  unidadDeEspecie: textoDeEdicion(ficha.unidadDeEspecie),
  porcentajeDeCosecha: textoDeEdicion(ficha.porcentajeDeCosecha),
  producto: textoDeEdicion(ficha.producto),
  articuloId: ficha.articuloId,
  unidadDeEspecieId: ficha.unidadDeEspecieId,
  diaDeVencimiento: textoDeEdicion(ficha.diaDeVencimiento),
  mesesDeRentaAnticipada: String(ficha.mesesDeRentaAnticipada),
});

const documentoDe = (ficha: FichaDeContrato): DocumentoEnEdicion => ({
  tipoDeDocumento: ficha.tipoDeDocumento,
  documento: textoDeEdicion(ficha.documento),
  inscrito: ficha.inscrito,
  fechaDeInscripcion: textoDeEdicion(ficha.fechaDeInscripcion),
  datosDeInscripcion: textoDeEdicion(ficha.datosDeInscripcion),
});

/** El formulario de un contrato que ya existe. */
export const edicionDeContrato = (ficha: FichaDeContrato): EdicionDeContrato => ({
  id: ficha.id,
  localidadId: ficha.localidadId,
  clase: ficha.clase,
  lado: ficha.lado,
  contraparteId: ficha.contraparteId,
  fechaDeInicio: ficha.fechaDeInicio,
  fechaDeFin: textoDeEdicion(ficha.fechaDeFin),
  prorrogaAutomatica: ficha.prorrogaAutomatica,
  ...rentaDe(ficha),
  iusiACargoDe: ficha.iusiACargoDe,
  ...documentoDe(ficha),
  observaciones: textoDeEdicion(ficha.observaciones),
  parcelas: ficha.parcelas.map(({ parcelaId, superficieM2 }) => ({
    parcelaId,
    superficieM2: textoDeEdicion(superficieM2),
  })),
  abrirUsoCedido: false,
});

/** Si la renta se pregunta: un comodato es gratuito y no lleva. */
export const llevaRenta = (clase: ClaseDeContrato): boolean => clase !== 'comodato';

/** Si el contrato debe tener renta: el arrendamiento y la aparcería la necesitan; el usufructo y «otro» pueden ser gratuitos. */
export const exigeRenta = (clase: ClaseDeContrato): boolean => clase === 'arrendamiento' || clase === 'aparceria';

/** Al cambiar la clase a una gratuita se limpia la renta; al pasar a una que la exige se propone la más común. */
export function ajustarRentaALaClase(edicion: EdicionDeContrato): void {
  if (!llevaRenta(edicion.clase)) {
    edicion.formaDeRenta = null;
    edicion.periodicidad = null;
  } else if (exigeRenta(edicion.clase) && edicion.formaDeRenta === null) {
    edicion.formaDeRenta = 'dinero';
    edicion.periodicidad = edicion.periodicidad ?? 'mensual';
  }
}
