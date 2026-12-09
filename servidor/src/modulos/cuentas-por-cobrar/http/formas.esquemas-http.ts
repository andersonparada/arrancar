import { z } from 'zod';
import { opcionObligatoria, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { PLANTILLAS_DE_COMPROBANTE, TITULOS_DE_COMPROBANTE } from '../dominio/forma-de-venta.js';

const MAXIMO_DE_CAJAS = 200;
const MAXIMO_DE_USUARIOS = 500;

const esquemaCajaDeForma = z.object({ cajaId: z.uuid(), predeterminada: z.boolean().default(false) });

/**
 * Forma de lo que llega al cambiar una forma de venta de control; las reglas de negocio las revisa el dominio. No hay
 * campos de FEL: formas con certificador o transcritas llegan con VCJ-9 y VCJ-17.
 */
export const esquemaForma = z.object({
  nombre: textoObligatorio(80),
  activa: z.boolean().default(true),
  tituloDelComprobante: opcionObligatoria(TITULOS_DE_COMPROBANTE),
  plantilla: opcionObligatoria(PLANTILLAS_DE_COMPROBANTE),
  admiteCredito: z.boolean().default(false),
  aplicaATodasLasCajas: z.boolean().default(true),
  aplicaATodosLosUsuarios: z.boolean().default(true),
  cajas: z.array(esquemaCajaDeForma).max(MAXIMO_DE_CAJAS).default([]),
  usuarios: z.array(z.uuid()).max(MAXIMO_DE_USUARIOS).default([]),
});

/** Para crearla se escribe también el prefijo de su numeración general. */
export const esquemaFormaNueva = esquemaForma.extend({ prefijo: textoObligatorio(6) });

export const esquemaParamsForma = z.object({ formaId: z.uuid() });

export type FormaSolicitada = z.infer<typeof esquemaForma>;
export type FormaNuevaSolicitada = z.infer<typeof esquemaFormaNueva>;
export type ParamsForma = z.infer<typeof esquemaParamsForma>;
