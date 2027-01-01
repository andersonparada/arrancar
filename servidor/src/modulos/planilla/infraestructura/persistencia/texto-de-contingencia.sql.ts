import { sql, type SQL } from 'drizzle-orm';
import type { AvisoDeContingencia } from '../../dominio/contingencia-laboral.js';
import { TEXTOS_DE_CONTINGENCIA } from '../../aplicacion/reportes/contingencia/textos-de-contingencia.js';

/** El texto de un aviso como parámetro de texto (así la unión de consultas no duda de su tipo). */
export const textoDeContingencia = (aviso: AvisoDeContingencia): SQL => sql`${TEXTOS_DE_CONTINGENCIA[aviso]}::text`;
