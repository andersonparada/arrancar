import { readFile, stat } from 'node:fs/promises';
import { z } from 'zod';
import type {
  LectorDelEstadoDelRespaldo,
  LecturaDelRespaldo,
} from '../aplicacion/puertos/lector-del-estado-del-respaldo.js';
import { ESTADO_SIN_RESPALDOS, type EstadoDelRespaldo } from '../dominio/estado-del-respaldo.js';

const fecha = z.iso.datetime().transform((texto) => new Date(texto));
const fallo = z.object({ en: fecha, motivo: z.string().regex(/^[a-z]{1,30}$/) }).nullable();

/** Lo que escribe `infra/respaldo/respaldo.sh`. */
const esquema = z.object({
  ultimo_local: fecha.nullable(),
  ultimo_externo: fecha.nullable(),
  externo_configurado: z.boolean(),
  error_local: fallo,
  error_externo: fallo,
});

function estadoDe(escrito: z.output<typeof esquema>): EstadoDelRespaldo {
  return {
    local: { configurada: true, ultima: escrito.ultimo_local, fallo: escrito.error_local },
    externa: {
      configurada: escrito.externo_configurado,
      ultima: escrito.ultimo_externo,
      fallo: escrito.error_externo,
    },
  };
}

function interpretar(texto: string): EstadoDelRespaldo | null {
  try {
    const revisado = esquema.safeParse(JSON.parse(texto));
    return revisado.success ? estadoDe(revisado.data) : null;
  } catch {
    return null;
  }
}

/** El estado mide unos cientos de bytes; más que esto no es el que deja el respaldo. */
const BYTES_COMO_MAXIMO = 4096;

/** Solo un archivo normal y pequeño: uno enorme gastaría memoria y una tubería dejaría colgada la petición. */
async function leerEstado(ruta: string): Promise<EstadoDelRespaldo | null> {
  const datos = await stat(ruta);
  if (!datos.isFile() || datos.size > BYTES_COMO_MAXIMO) return null;
  return interpretar(await readFile(ruta, 'utf8'));
}

/** Sin ruta no se vigila. Con ruta y sin archivo, todavía no se ha respaldado nunca. */
export class EstadoDelRespaldoEnArchivo implements LectorDelEstadoDelRespaldo {
  constructor(private readonly ruta: string | undefined) {}

  async leer(): Promise<LecturaDelRespaldo> {
    if (!this.ruta) return { vigilado: false };
    try {
      return { vigilado: true, estado: await leerEstado(this.ruta) };
    } catch (error) {
      const falta = (error as NodeJS.ErrnoException).code === 'ENOENT';
      return { vigilado: true, estado: falta ? ESTADO_SIN_RESPALDOS : null };
    }
  }
}
