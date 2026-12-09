import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  DatosDeAltaDeAnimal,
  DatosDeAnimal,
  FichaDeAnimal,
  Propiedad,
  Proposito,
  Sexo,
} from '../../servicios/animales.api';
import type { Especie } from '../especies';

/** Lo que muestra cada campo del formulario del animal; todo es texto o casilla, el servidor recibe `null` en lo vacío. */
export interface EdicionDeAnimal {
  id: string | null;
  arete: string;
  diio: string;
  nombre: string;
  especie: Especie;
  sexo: Sexo;
  castrado: boolean;
  razaId: string | null;
  detalleDeRaza: string;
  fechaDeNacimiento: string;
  nacimientoEstimado: boolean;
  madreId: string | null;
  /** El arete de la madre ya guardada: así se ofrece aunque no salga en la búsqueda. */
  madreTexto: string;
  padreId: string | null;
  padreTexto: string;
  padreExterno: string;
  fechaDeAlta: string;
  detalleDeOrigen: string;
  registroGenealogico: string;
  observaciones: string;
  /** `null`: que el sistema la proponga por la edad. */
  categoria: string | null;
  proposito: Proposito;
  origen: 'inventario_inicial' | 'otra';
  localidadId: string | null;
  parcelaId: string | null;
  fierroId: string | null;
  fierroAjeno: string;
  propiedad: Propiedad;
  propietarioId: string | null;
  propietario: string;
  porcentajePropio: string;
  /** Al editar: la especie y el sexo con que se abrió, para saber si cambiaron y hay que elegir la categoría. */
  claseOriginal: { especie: Especie; sexo: Sexo } | null;
}

/** La fecha de hoy del equipo en `AAAA-MM-DD`: lo que el formulario propone para el alta. */
export function hoyEnIso(ahora: Date = new Date()): string {
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${ahora.getFullYear()}-${mes}-${dia}`;
}

const ANIMAL_NUEVO: Omit<EdicionDeAnimal, 'especie' | 'fechaDeAlta'> = {
  id: null,
  arete: '',
  diio: '',
  nombre: '',
  sexo: 'hembra',
  castrado: false,
  razaId: null,
  detalleDeRaza: '',
  fechaDeNacimiento: '',
  nacimientoEstimado: false,
  madreId: null,
  madreTexto: '',
  padreId: null,
  padreTexto: '',
  padreExterno: '',
  detalleDeOrigen: '',
  registroGenealogico: '',
  observaciones: '',
  categoria: null,
  proposito: 'cria',
  origen: 'inventario_inicial',
  localidadId: null,
  parcelaId: null,
  fierroId: null,
  fierroAjeno: '',
  propiedad: 'propio',
  propietarioId: null,
  propietario: '',
  porcentajePropio: '',
  claseOriginal: null,
};

/** Un animal nuevo: de la especie dada, hembra, con la fecha de hoy y propio. */
export const edicionDeAlta = (especie: Especie = 'bovino', hoy: string = hoyEnIso()): EdicionDeAnimal => ({
  ...ANIMAL_NUEVO,
  especie,
  fechaDeAlta: hoy,
});

/** Los padres del animal ya guardado: el id y el arete, para ofrecerlos aunque no salgan en la búsqueda. */
const padresDe = (ficha: FichaDeAnimal) => ({
  madreId: ficha.madreId,
  madreTexto: textoDeEdicion(ficha.madreArete),
  padreId: ficha.padreId,
  padreTexto: textoDeEdicion(ficha.padreArete),
  padreExterno: textoDeEdicion(ficha.padreExterno),
});

/** El formulario con lo que el animal ya tiene (para corregirlo). */
export function edicionDe(ficha: FichaDeAnimal): EdicionDeAnimal {
  return {
    ...edicionDeAlta(ficha.especie, ficha.fechaDeAlta),
    ...padresDe(ficha),
    id: ficha.id,
    arete: textoDeEdicion(ficha.arete),
    diio: textoDeEdicion(ficha.diio),
    nombre: textoDeEdicion(ficha.nombre),
    sexo: ficha.sexo,
    castrado: ficha.castrado,
    razaId: ficha.razaId,
    detalleDeRaza: textoDeEdicion(ficha.detalleDeRaza),
    fechaDeNacimiento: textoDeEdicion(ficha.fechaDeNacimiento),
    nacimientoEstimado: ficha.nacimientoEstimado,
    detalleDeOrigen: textoDeEdicion(ficha.detalleDeOrigen),
    registroGenealogico: textoDeEdicion(ficha.registroGenealogico),
    observaciones: textoDeEdicion(ficha.observaciones),
    proposito: ficha.proposito,
    claseOriginal: { especie: ficha.especie, sexo: ficha.sexo },
  };
}

/** Si al corregir cambió la especie o el sexo, la categoría que tenía puede ya no corresponder: hay que elegirla. */
export const cambioLaClase = ({ claseOriginal, especie, sexo }: EdicionDeAnimal): boolean =>
  claseOriginal !== null && (claseOriginal.especie !== especie || claseOriginal.sexo !== sexo);

/**
 * Lo que se manda al corregir o al dar de alta. Con madre o padre del hato, el padre «de fuera» no se manda; sin
 * fecha de nacimiento no hay nacimiento estimado.
 */
export function datosDeAnimal(edicion: EdicionDeAnimal): DatosDeAnimal {
  const conPadreDelHato = edicion.padreId !== null;
  const conNacimiento = textoONulo(edicion.fechaDeNacimiento) !== null;
  return {
    nombre: textoONulo(edicion.nombre),
    especie: edicion.especie,
    sexo: edicion.sexo,
    castrado: edicion.castrado,
    razaId: edicion.razaId,
    detalleDeRaza: textoONulo(edicion.detalleDeRaza),
    fechaDeNacimiento: textoONulo(edicion.fechaDeNacimiento),
    nacimientoEstimado: conNacimiento && edicion.nacimientoEstimado,
    madreId: edicion.madreId,
    padreId: edicion.padreId,
    padreExterno: conPadreDelHato ? null : textoONulo(edicion.padreExterno),
    fechaDeAlta: edicion.fechaDeAlta,
    detalleDeOrigen: textoONulo(edicion.detalleDeOrigen),
    registroGenealogico: textoONulo(edicion.registroGenealogico),
    observaciones: textoONulo(edicion.observaciones),
    categoria: edicion.categoria,
  };
}

/** De quién es: un animal propio no lleva propietario ni porcentaje; el porcentaje solo es de una sociedad. */
function datosDePropiedad(edicion: EdicionDeAnimal) {
  const propio = edicion.propiedad === 'propio';
  return {
    propiedad: edicion.propiedad,
    propietarioId: propio ? null : edicion.propietarioId,
    propietario: propio || edicion.propietarioId ? null : textoONulo(edicion.propietario),
    porcentajePropio: edicion.propiedad === 'en_sociedad' ? textoONulo(edicion.porcentajePropio) : null,
  };
}

/** Lo que se manda al dar de alta: lo del animal, su identificación, su ubicación, su fierro y su propiedad. */
export function datosDeAlta(edicion: EdicionDeAnimal): DatosDeAltaDeAnimal {
  return {
    ...datosDeAnimal(edicion),
    arete: textoONulo(edicion.arete),
    diio: textoONulo(edicion.diio),
    origen: edicion.origen,
    proposito: edicion.proposito,
    localidadId: edicion.localidadId ?? '',
    parcelaId: edicion.parcelaId,
    fierroId: edicion.fierroId,
    fierroAjeno: edicion.fierroId ? null : textoONulo(edicion.fierroAjeno),
    ...datosDePropiedad(edicion),
  };
}

/**
 * El formulario listo para el siguiente animal de la misma tanda: conserva finca, potrero, especie, sexo, raza,
 * propósito, fecha de alta, fierro y propiedad (lo que se repite al cargar un inventario) y limpia lo que identifica
 * a cada animal.
 */
export const edicionParaOtro = (edicion: EdicionDeAnimal): EdicionDeAnimal => ({
  ...edicion,
  arete: '',
  diio: '',
  nombre: '',
  fechaDeNacimiento: '',
  nacimientoEstimado: false,
  madreId: null,
  madreTexto: '',
  padreId: null,
  padreTexto: '',
  padreExterno: '',
  registroGenealogico: '',
  observaciones: '',
  categoria: null,
});
