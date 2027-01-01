import { z } from 'zod';
import { opcionObligatoria, textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { LARGO_DEL_MOTIVO } from '../dominio/cambios.js';
import { CLASES_DE_IMPUESTO } from '../dominio/dinero/impuestos.js';
import { ACCIONES_DE_SEGUIMIENTO } from '../dominio/dinero/seguimiento.js';

const monto = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, 'El monto va con hasta dos decimales y no es negativo.');
const mes = z.iso.date();

export const esquemaConsultaDeDinero = z.object({ meses: z.coerce.number().int().min(1).max(24).default(12) });

export const esquemaMarca = z.object({
  renglonId: z.uuid(),
  accion: opcionObligatoria(ACCIONES_DE_SEGUIMIENTO),
  mes,
  monto: monto.nullish(),
  mesNuevo: mes.nullish(),
  claveDeIdempotencia: z.uuid().nullish(),
});

export const esquemaQuitarAtrasados = z.object({ lista: z.enum(['porResponder', 'sinConfirmar']) });

export const esquemaParamsMarca = z.object({ marcaId: z.uuid() });

export const esquemaImpuesto = z.object({
  mes,
  clase: opcionObligatoria(CLASES_DE_IMPUESTO),
  monto,
  motivo: textoOpcional(LARGO_DEL_MOTIVO),
});

export const esquemaLlaveDeImpuesto = esquemaImpuesto.pick({ mes: true, clase: true });
