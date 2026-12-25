import { z } from 'zod';
import { decimalObligatorio, idObligatorio, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';

export const esquemaCompraYaContada = z.object({
  lineaId: idObligatorio(),
  cicloId: idObligatorio(),
  monto: decimalObligatorio(2),
  confirmarMayorQueElSaldo: z.boolean().default(false),
});

export const esquemaDeshacerYaContada = z.object({ motivo: textoObligatorio(300) });

export const esquemaFiltrosDeYaContadas = z.object({
  cicloId: z.uuid().optional(),
  localidadId: z.uuid().optional(),
  incluirAnuladas: z
    .enum(['true', 'false'])
    .optional()
    .transform((valor) => valor === 'true'),
});

export const esquemaParamsYaContada = z.object({ compraYaContadaId: z.uuid() });

export const esquemaParamsDeLinea = z.object({ lineaId: z.uuid() });

export type CompraYaContadaSolicitada = z.infer<typeof esquemaCompraYaContada>;
export type DeshacerYaContadaSolicitado = z.infer<typeof esquemaDeshacerYaContada>;
export type FiltrosDeYaContadasSolicitados = z.infer<typeof esquemaFiltrosDeYaContadas>;
export type ParamsYaContada = z.infer<typeof esquemaParamsYaContada>;
export type ParamsDeLinea = z.infer<typeof esquemaParamsDeLinea>;
