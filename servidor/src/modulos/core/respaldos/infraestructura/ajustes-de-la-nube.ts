import { z } from 'zod';
import { FalloDeSubida } from '../dominio/fallo-de-subida.js';
import type { DestinoS3 } from './s3/cliente-s3.js';

const texto = z.string().trim();
const vacio = (valor: unknown) => (valor === '' ? undefined : valor);
const conOmision = <T extends z.ZodType>(esquema: T) => z.preprocess(vacio, esquema);

/** Las variables de `infra/.env` que usa el servicio `nube`. Los mensajes nombran la variable, nunca su valor. */
const esquema = z
  .object({
    RESPALDO_NUBE_URL: z.url({ protocol: /^https?$/ }),
    RESPALDO_NUBE_BUCKET: texto.regex(/^[a-z0-9.-]{3,63}$/),
    RESPALDO_NUBE_REGION: conOmision(texto.default('us-east-1')),
    RESPALDO_NUBE_CLAVE_ID: texto.min(1),
    RESPALDO_NUBE_CLAVE_SECRETA: texto.min(1),
    RESPALDO_NUBE_PREFIJO: conOmision(texto.regex(/^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/).default('')),
    RESPALDO_NUBE_ESTILO: conOmision(z.enum(['ruta', 'dominio']).default('ruta')),
    // Menos de 25 avisaría entre una copia diaria y la siguiente.
    RESPALDO_NUBE_HORAS: conOmision(z.coerce.number().int().min(26).max(744).default(26)),
    RESPALDO_NUBE_PERMITIR_HTTP: conOmision(z.enum(['si', 'no']).default('no')),
  })
  .refine((v) => v.RESPALDO_NUBE_URL.startsWith('https:') || v.RESPALDO_NUBE_PERMITIR_HTTP === 'si', {
    path: ['RESPALDO_NUBE_URL'],
  });

export interface AjustesDeLaNube {
  destino: DestinoS3;
  prefijo: string;
  horasPermitidas: number;
}

/** `lee`: el servicio `descargar`, que recibe en `CLAVE_*` la credencial escrita en la terminal. */
export type UsoDeLaCredencial = 'sube' | 'lee';

/** El mensaje nombra la variable que la persona puede cambiar, y dónde. */
function faltantes(variables: string[], uso: UsoDeLaCredencial): string {
  const esDeLectura = (variable: string): boolean => uso === 'lee' && variable.startsWith('RESPALDO_NUBE_CLAVE_');
  const enTerminal = variables.filter(esDeLectura).map((v) => v.replace('NUBE_', 'NUBE_LECTURA_'));
  const enArchivo = variables.filter((variable) => !esDeLectura(variable));
  return [
    ...(enArchivo.length > 0 ? [`Revise en .env: ${enArchivo.join(', ')}.`] : []),
    ...(enTerminal.length > 0 ? [`Escriba en la terminal, no en .env: ${enTerminal.join(', ')}.`] : []),
  ].join(' ');
}

export function ajustesDeLaNube(
  entorno: Record<string, string | undefined>,
  uso: UsoDeLaCredencial = 'sube',
): AjustesDeLaNube {
  const revisado = esquema.safeParse(entorno);
  if (!revisado.success) {
    const variables = [...new Set(revisado.error.issues.map((problema) => problema.path.join('.')))];
    throw new FalloDeSubida('configuracion', faltantes(variables, uso));
  }
  const v = revisado.data;
  const credencial = {
    id: v.RESPALDO_NUBE_CLAVE_ID,
    secreta: v.RESPALDO_NUBE_CLAVE_SECRETA,
    region: v.RESPALDO_NUBE_REGION,
  };
  return {
    destino: { url: v.RESPALDO_NUBE_URL, bucket: v.RESPALDO_NUBE_BUCKET, estilo: v.RESPALDO_NUBE_ESTILO, credencial },
    prefijo: v.RESPALDO_NUBE_PREFIJO,
    horasPermitidas: v.RESPALDO_NUBE_HORAS,
  };
}
