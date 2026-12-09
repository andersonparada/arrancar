import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearOpcion, formatearSiNo, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Animal } from '../../servicios/animales.api';
import { NOMBRES_DE_ESPECIE } from '../especies';
import {
  NOMBRES_DE_ESTADO,
  NOMBRES_DE_ORIGEN,
  NOMBRES_DE_PROPIEDAD,
  NOMBRES_DE_PROPOSITO,
  NOMBRES_DE_SEXO,
  nombreDeCategoria,
} from './textos-de-animales';

/** Dónde está el animal: la finca y, si tiene, el potrero. */
export const ubicacionDe = (animal: Animal): string =>
  animal.parcelaNombre ? `${animal.localidadNombre} · ${animal.parcelaNombre}` : animal.localidadNombre;

/** De quién es: «Propio», o «De Don Pedro», o «En sociedad con Don Pedro (60 % nuestro)». */
export function propiedadDe(animal: Animal): string {
  if (animal.propiedad === 'propio') return NOMBRES_DE_PROPIEDAD.propio;
  const dueno = animal.propietario ? ` ${animal.propietario}` : '';
  if (animal.propiedad === 'de_tercero') return `De${dueno || ' un tercero'}`;
  const parte = animal.porcentajePropio ? ` (${animal.porcentajePropio} % nuestro)` : '';
  return `En sociedad con${dueno || ' un tercero'}${parte}`;
}

/** Lo que muestra la tarjeta del hato debajo del arete; la especie solo si la empresa maneja más de una. */
export const detallesDeTarjeta = (animal: Animal, conEspecie = true): DetalleDeRegistro[] => [
  { etiqueta: 'Categoría', valor: nombreDeCategoria(animal.categoria) },
  ...(conEspecie ? [{ etiqueta: 'Especie', valor: formatearOpcion(NOMBRES_DE_ESPECIE, animal.especie) }] : []),
  { etiqueta: 'Ubicación', valor: ubicacionDe(animal) },
  { etiqueta: 'Propiedad', valor: propiedadDe(animal) },
];

const nacimiento = (animal: Animal): string =>
  animal.fechaDeNacimiento
    ? `${formatearFecha(animal.fechaDeNacimiento)}${animal.nacimientoEstimado ? ' (estimada)' : ''}`
    : formatearTexto(null);

const padres = (animal: Animal): DetalleDeRegistro[] => [
  { etiqueta: 'Madre', valor: formatearTexto(animal.madreArete) },
  { etiqueta: 'Padre', valor: formatearTexto(animal.padreArete ?? animal.padreExterno) },
];

const identidad = (animal: Animal): DetalleDeRegistro[] => [
  { etiqueta: 'Arete', valor: formatearTexto(animal.arete) },
  { etiqueta: 'DIIO', valor: formatearTexto(animal.diio) },
  { etiqueta: 'Nombre', valor: formatearTexto(animal.nombre) },
  { etiqueta: 'Especie', valor: formatearOpcion(NOMBRES_DE_ESPECIE, animal.especie) },
  { etiqueta: 'Sexo', valor: formatearOpcion(NOMBRES_DE_SEXO, animal.sexo) },
  { etiqueta: 'Castrado', valor: formatearSiNo(animal.castrado) },
  { etiqueta: 'Raza', valor: formatearTexto(animal.razaNombre) },
  { etiqueta: 'Detalle de la raza', valor: formatearTexto(animal.detalleDeRaza) },
  { etiqueta: 'Fecha de nacimiento', valor: nacimiento(animal) },
  ...padres(animal),
];

const situacion = (animal: Animal): DetalleDeRegistro[] => [
  { etiqueta: 'Categoría', valor: nombreDeCategoria(animal.categoria) },
  { etiqueta: 'Propósito', valor: formatearOpcion(NOMBRES_DE_PROPOSITO, animal.proposito) },
  { etiqueta: 'Finca y potrero', valor: ubicacionDe(animal) },
  { etiqueta: 'Lote', valor: formatearTexto(animal.loteNombre) },
  { etiqueta: 'Propiedad', valor: propiedadDe(animal) },
  { etiqueta: 'Estado', valor: formatearOpcion(NOMBRES_DE_ESTADO, animal.estado) },
];

const alta = (animal: Animal): DetalleDeRegistro[] => [
  { etiqueta: 'Fecha de alta', valor: formatearFecha(animal.fechaDeAlta) },
  { etiqueta: 'Origen', valor: formatearOpcion(NOMBRES_DE_ORIGEN, animal.origen) },
  { etiqueta: 'Detalle del origen', valor: formatearTexto(animal.detalleDeOrigen) },
  { etiqueta: 'Registro genealógico', valor: formatearTexto(animal.registroGenealogico) },
  { etiqueta: 'Observaciones', valor: formatearTexto(animal.observaciones) },
];

/** Los datos de la pestaña «Datos» de la ficha, ya con formato. */
export const detallesDeFicha = (animal: Animal): DetalleDeRegistro[] => [
  ...identidad(animal),
  ...situacion(animal),
  ...alta(animal),
];
