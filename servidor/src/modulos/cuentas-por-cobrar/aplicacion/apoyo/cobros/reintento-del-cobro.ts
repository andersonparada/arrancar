import { createHash } from 'node:crypto';
import { ClaveDeIdempotenciaReutilizada } from '../../errores-de-ventas.js';
import type { CobroConDetalleDto } from '../../dto/cobro.dto.js';
import { detalleDelCobro } from './detalle-del-cobro.js';
import type { DependenciasDeCobrar } from './dependencias-de-cobros.js';
import type { PeticionDeCobro } from './peticion-de-cobro.js';

const OTRO_CONTENIDO =
  'Este cobro ya se había guardado con otros datos: revíselo en la lista de cobros antes de anotar otro.';

/** La clave y la huella que se guardan con el recibo; vacío si la petición no trae clave. */
export type HuellaDelCobro = { claveDeIdempotencia: string; hashDelContenido: string } | Record<string, never>;

/** Lo que no es contenido del cobro: la autorización se gasta en el primer intento y los permisos los pone la ruta. */
const FUERA_DE_LA_HUELLA = ['autorizacionId', 'claveDeIdempotencia', 'puedeCobrarDirecto', 'puedeAjustar'];

/** Con las llaves ordenadas: el orden en que llegan los campos no cambia la huella. */
const canonico = (valor: unknown): string =>
  JSON.stringify(valor, (_llave, dato: unknown) =>
    dato && typeof dato === 'object' && !Array.isArray(dato)
      ? Object.fromEntries(Object.entries(dato).sort(([a], [b]) => a.localeCompare(b)))
      : dato,
  );

export function hashDelContenidoDelCobro(pedido: PeticionDeCobro): string {
  const contenido = Object.entries(pedido).filter(([llave]) => !FUERA_DE_LA_HUELLA.includes(llave));
  return createHash('sha256')
    .update(canonico(Object.fromEntries(contenido)))
    .digest('hex');
}

/** Con mala señal la respuesta se pierde y la pantalla reintenta: el mismo cobro no crea dos recibos. */
export class ReintentoDelCobro {
  constructor(private readonly dependencias: Pick<DependenciasDeCobrar, 'cobros' | 'lecturas'>) {}

  /** @throws ClaveDeIdempotenciaReutilizada si la clave ya se usó con otro contenido. */
  async revisar(pedido: PeticionDeCobro): Promise<{ previo: CobroConDetalleDto | null; huella: HuellaDelCobro }> {
    const { claveDeIdempotencia } = pedido;
    if (!claveDeIdempotencia) return { previo: null, huella: {} };
    const hashDelContenido = hashDelContenidoDelCobro(pedido);
    const huella = { claveDeIdempotencia, hashDelContenido };
    const existente = await this.dependencias.cobros.reservarClave(claveDeIdempotencia);
    if (!existente) return { previo: null, huella };
    if (existente.hashDelContenido !== hashDelContenido) throw new ClaveDeIdempotenciaReutilizada(OTRO_CONTENIDO);
    return { previo: await detalleDelCobro(this.dependencias.lecturas, existente.id, []), huella };
  }
}
