import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { MAXIMO_POR_PAGINA } from '../aplicacion/casos-uso/animales/listar-animales.js';
import {
  CAMPOS_DE_IDENTIFICACION,
  MOTIVOS_DE_CAMBIO_DE_IDENTIFICACION,
} from '../aplicacion/dto/historiales-del-animal.dto.js';
import { ORIGENES_ELEGIBLES, PROPIEDADES, PROPOSITOS, SEXOS } from '../dominio/datos-del-animal.js';
import { ESPECIES } from '../dominio/especies.js';
import { METODOS_DE_PESAJE } from '../dominio/pesaje.js';
import { MOTIVOS_ELEGIBLES_DE_CATEGORIA } from '../dominio/historial-de-categorias.js';
import { MOTIVOS_ELEGIBLES_DE_PROPIEDAD } from '../dominio/propiedad.js';

/** Lo que describe a un animal: lo comparten el alta y la corrección. */
const descripcion = {
  nombre: textoOpcional(60),
  especie: opcionObligatoria(ESPECIES),
  sexo: opcionObligatoria(SEXOS),
  castrado: z.boolean().default(false),
  razaId: idOpcional(),
  detalleDeRaza: textoOpcional(80),
  fechaDeNacimiento: fechaOpcional(),
  nacimientoEstimado: z.boolean().default(false),
  madreId: idOpcional(),
  padreId: idOpcional(),
  padreExterno: textoOpcional(120),
  fechaDeAlta: fechaObligatoria(),
  detalleDeOrigen: textoOpcional(200),
  registroGenealogico: textoOpcional(60),
  observaciones: textoOpcional(500),
};

/** Forma de lo que llega al dar de alta un animal; las reglas de negocio las revisa el dominio. */
export const esquemaAltaDeAnimal = z
  .object({
    ...descripcion,
    arete: textoOpcional(20),
    diio: textoOpcional(15),
    origen: opcionObligatoria(ORIGENES_ELEGIBLES).default('inventario_inicial'),
    categoria: textoOpcional(30),
    proposito: opcionObligatoria(PROPOSITOS),
    localidadId: idObligatorio(),
    parcelaId: idOpcional(),
    fierroId: idOpcional(),
    fierroAjeno: textoOpcional(80),
    loteId: idOpcional(),
    pesoAlAltaKg: decimalOpcional(2),
    metodoDelPesoAlAlta: opcionOpcional(METODOS_DE_PESAJE),
    propiedad: opcionObligatoria(PROPIEDADES).default('propio'),
    propietarioId: idOpcional(),
    propietario: textoOpcional(150),
    porcentajePropio: decimalOpcional(2),
  })
  .strict();

/** Forma de lo que llega al corregir un animal: sin arete ni DIIO (tienen su propio cambio) ni origen. */
export const esquemaEdicionDeAnimal = z.object({ ...descripcion, categoria: textoOpcional(30) }).strict();

export const esquemaCambioDeIdentificacion = z
  .object({
    campo: opcionObligatoria(CAMPOS_DE_IDENTIFICACION),
    nuevo: textoOpcional(20),
    motivo: opcionObligatoria(MOTIVOS_DE_CAMBIO_DE_IDENTIFICACION),
    fecha: fechaObligatoria(),
  })
  .strict();

export const esquemaReclasificacion = z
  .object({
    categoria: z.string().trim().min(1).max(30),
    proposito: opcionObligatoria(PROPOSITOS),
    fecha: fechaObligatoria(),
    motivo: opcionObligatoria(MOTIVOS_ELEGIBLES_DE_CATEGORIA).default('manual'),
  })
  .strict();

export const esquemaFierroDeAnimal = z
  .object({ fierroId: idOpcional(), fierroAjeno: textoOpcional(80), fecha: fechaObligatoria() })
  .strict();

export const esquemaCambioDePropiedad = z
  .object({
    propiedad: opcionObligatoria(PROPIEDADES),
    propietarioId: idOpcional(),
    propietario: textoOpcional(150),
    porcentajePropio: decimalOpcional(2),
    fecha: fechaObligatoria(),
    motivo: opcionObligatoria(MOTIVOS_ELEGIBLES_DE_PROPIEDAD).default('otro'),
  })
  .strict();

/** El buscador y los filtros del hato; todo es opcional. */
export const esquemaFiltroDeAnimales = z.object({
  texto: z.string().trim().max(60).optional(),
  localidadId: z.uuid().optional(),
  parcelaId: z.uuid().optional(),
  loteId: z.uuid().optional(),
  especie: z.enum(ESPECIES).optional(),
  categoria: z.string().max(30).optional(),
  propiedad: z.enum(PROPIEDADES).optional(),
  limite: z.coerce.number().int().min(1).max(MAXIMO_POR_PAGINA).optional(),
  desplazamiento: z.coerce.number().int().min(0).optional(),
});

export const esquemaParamsAnimal = z.object({ animalId: z.uuid() });

export type AltaDeAnimalSolicitada = z.infer<typeof esquemaAltaDeAnimal>;
export type EdicionDeAnimalSolicitada = z.infer<typeof esquemaEdicionDeAnimal>;
export type CambioDeIdentificacionSolicitado = z.infer<typeof esquemaCambioDeIdentificacion>;
export type ReclasificacionSolicitada = z.infer<typeof esquemaReclasificacion>;
export type FierroDeAnimalSolicitado = z.infer<typeof esquemaFierroDeAnimal>;
export type CambioDePropiedadSolicitado = z.infer<typeof esquemaCambioDePropiedad>;
export type FiltroDeAnimalesSolicitado = z.infer<typeof esquemaFiltroDeAnimales>;
export type ParamsAnimal = z.infer<typeof esquemaParamsAnimal>;
