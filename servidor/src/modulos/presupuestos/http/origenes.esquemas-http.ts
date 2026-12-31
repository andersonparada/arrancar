import { z } from 'zod';
import { textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';

/** Cuántas cuentas o conceptos caben en un rubro. */
const MAXIMO_DE_ORIGENES = 500;

const lista = z.array(z.uuid().toLowerCase()).max(MAXIMO_DE_ORIGENES).optional();

export const esquemaOrigenes = z.object({ cuentaIds: lista, conceptoIds: lista, motivo: textoOpcional(300) });

export type OrigenesSolicitados = z.infer<typeof esquemaOrigenes>;
