import { readFile, stat } from 'node:fs/promises';
import { z } from 'zod';
import type {
  LectorDelEstadoDelRespaldo,
  LecturaDelRespaldo,
} from '../aplicacion/puertos/lector-del-estado-del-respaldo.js';
import { ESTADO_SIN_RESPALDOS, type EstadoDelRespaldo, type SituacionDeCopia } from '../dominio/estado-del-respaldo.js';
import { estadoDeLaNubeDe } from './estado-de-la-nube.js';

const fecha = z.iso.datetime().transform((texto) => new Date(texto));
const fallo = z.object({ en: fecha, motivo: z.string().regex(/^[a-z]{1,30}$/) }).nullable();

/** Lo que escribe `infra/respaldo/respaldo.sh`. */
const esquema = z.object({
  ultimo_local: fecha.nullable(),
  ultimo_externo: fecha.nullable(),
  externo_configurado: z.boolean(),
  error_local: fallo,
  error_externo: fallo,
  nube_configurada: z.boolean().default(false),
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

type Escrito = z.output<typeof esquema>;

function interpretar(texto: string): Escrito | null {
  try {
    const revisado = esquema.safeParse(JSON.parse(texto));
    return revisado.success ? revisado.data : null;
  } catch {
    return null;
  }
}

/** El estado mide unos cientos de bytes; más que esto no es el que deja el respaldo. */
const BYTES_COMO_MAXIMO = 4096;

/** Solo un archivo normal y pequeño: uno enorme gastaría memoria y una tubería dejaría colgada la petición. */
async function leerTexto(ruta: string): Promise<string | null> {
  const datos = await stat(ruta);
  if (!datos.isFile() || datos.size > BYTES_COMO_MAXIMO) return null;
  return readFile(ruta, 'utf8');
}

/** Sin archivo, el servicio `nube` todavía no ha subido nada; ilegible, se dice como un fallo suyo. */
async function situacionDeLaNube(ruta: string, escrito: Escrito): Promise<SituacionDeCopia> {
  const sinSubir = { configurada: true, ultima: null, fallo: null };
  // Sin carpeta externa propia, un fallo al cifrar solo se vería aquí.
  const alCifrar = escrito.externo_configurado ? null : escrito.error_externo;
  try {
    const texto = await leerTexto(ruta);
    const nube = texto === null ? null : estadoDeLaNubeDe(texto);
    if (!nube) return { ...sinSubir, fallo: { en: new Date(0), motivo: 'ilegible' } };
    const { ultimaCopiaSubida: ultima, error, horasPermitidas: horasDeTolerancia } = nube;
    return { configurada: true, ultima, fallo: alCifrar ?? error, horasDeTolerancia };
  } catch (error) {
    const falta = (error as NodeJS.ErrnoException).code === 'ENOENT';
    return { ...sinSubir, fallo: falta ? alCifrar : { en: new Date(0), motivo: 'ilegible' } };
  }
}

export interface RutasDelEstado {
  /** Lo que deja el servicio `respaldo`; vacía, no se vigila nada. */
  respaldo: string | undefined;
  /** Lo que deja el servicio `nube`. */
  nube?: string | undefined;
}

/** Sin ruta no se vigila. Con ruta y sin archivo, todavía no se ha respaldado nunca. */
export class EstadoDelRespaldoEnArchivo implements LectorDelEstadoDelRespaldo {
  constructor(private readonly rutas: RutasDelEstado) {}

  async leer(): Promise<LecturaDelRespaldo> {
    if (!this.rutas.respaldo) return { vigilado: false };
    try {
      return { vigilado: true, estado: await this.estado(this.rutas.respaldo) };
    } catch (error) {
      const falta = (error as NodeJS.ErrnoException).code === 'ENOENT';
      return { vigilado: true, estado: falta ? ESTADO_SIN_RESPALDOS : null };
    }
  }

  private async estado(ruta: string): Promise<EstadoDelRespaldo | null> {
    const texto = await leerTexto(ruta);
    const escrito = texto === null ? null : interpretar(texto);
    if (!escrito) return null;
    if (!escrito.nube_configurada || !this.rutas.nube) return estadoDe(escrito);
    return { ...estadoDe(escrito), nube: await situacionDeLaNube(this.rutas.nube, escrito) };
  }
}
