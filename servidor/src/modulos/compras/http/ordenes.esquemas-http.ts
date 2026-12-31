import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  enteroObligatorio,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import {
  DESTINOS_DEL_COSTO,
  LARGO_DE_LA_DESCRIPCION,
  MAXIMO_DE_LINEAS,
  TIPOS_DE_LINEA,
} from '../dominio/linea-de-orden.js';
import { ESTADOS_DE_ORDEN } from '../dominio/orden.js';
import { LARGO_DE_LOS_TEXTOS, LARGO_DEL_MOTIVO } from '../dominio/reglas-de-la-orden.js';

const combustible = z
  .object({ combustibleId: idObligatorio(), galones: decimalObligatorio(3) })
  .nullish()
  .transform((valor) => valor ?? null);

/** Forma de lo que llega; las reglas de negocio las revisa el dominio. */
const esquemaLinea = z.object({
  id: idOpcional(),
  tipo: opcionObligatoria(TIPOS_DE_LINEA),
  destinoDelCosto: opcionObligatoria(DESTINOS_DEL_COSTO),
  conceptoId: idObligatorio(),
  descripcion: textoObligatorio(LARGO_DE_LA_DESCRIPCION),
  articuloId: idOpcional(),
  unidadId: idOpcional(),
  cantidad: decimalObligatorio(4),
  precioUnitario: decimalOpcional(6),
  montoEstimado: decimalOpcional(2),
  precioConIva: z.boolean().default(true),
  exento: z.boolean().default(false),
  combustible,
});

export const esquemaOrden = z.object({
  proveedorId: idObligatorio(),
  fecha: fechaObligatoria(),
  fechaEsperada: fechaOpcional(),
  localidadId: idOpcional(),
  departamentoId: idOpcional(),
  moneda: z
    .string()
    .regex(/^[A-Z]{3}$/, 'Elija una moneda.')
    .default('GTQ'),
  tipoDeCambioPactado: decimalOpcional(6),
  condiciones: textoOpcional(LARGO_DE_LOS_TEXTOS),
  observaciones: textoOpcional(LARGO_DE_LOS_TEXTOS),
  lineas: z.array(esquemaLinea).min(1, 'Agregue al menos una línea.').max(MAXIMO_DE_LINEAS),
});

/** La revisión de la orden que tenía a la vista quien actúa. */
export const esquemaEnvio = z.object({ revision: enteroObligatorio().min(1) });

export const esquemaCorreccion = esquemaOrden.extend(esquemaEnvio.shape);

export const esquemaMotivo = z.object({ motivo: textoObligatorio(LARGO_DEL_MOTIVO) });

/** Cerrar y anular una orden: con la revisión que se vio. */
export const esquemaDesenlace = esquemaMotivo.extend(esquemaEnvio.shape);

export const esquemaRevisionVista = z.object({ revision: z.coerce.number().int().min(1) });

export const esquemaParamsLinea = z.object({
  ordenId: z.uuid().toLowerCase(),
  lineaId: z.uuid().toLowerCase(),
});

export const esquemaFiltro = z.object({
  estado: z
    .enum(ESTADOS_DE_ORDEN)
    .optional()
    .transform((valor) => valor ?? null),
  proveedorId: z
    .uuid()
    .optional()
    .transform((valor) => valor ?? null),
});

export const esquemaParamsOrden = z.object({ ordenId: z.uuid().toLowerCase() });

export type OrdenSolicitada = z.infer<typeof esquemaOrden>;
export type CorreccionSolicitada = z.infer<typeof esquemaCorreccion>;
export type EnvioSolicitado = z.infer<typeof esquemaEnvio>;
export type MotivoSolicitado = z.infer<typeof esquemaMotivo>;
export type DesenlaceSolicitado = z.infer<typeof esquemaDesenlace>;
export type RevisionVista = z.infer<typeof esquemaRevisionVista>;
export type ParamsLinea = z.infer<typeof esquemaParamsLinea>;
export type FiltroSolicitado = z.infer<typeof esquemaFiltro>;
export type ParamsOrden = z.infer<typeof esquemaParamsOrden>;
