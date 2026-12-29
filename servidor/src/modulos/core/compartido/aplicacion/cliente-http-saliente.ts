import type { Secreto } from '../../secretos/dominio/secreto.js';

/** A dónde se llama. El host y el puerto salen siempre del código, nunca de un dato que escriba alguien. */
export interface DestinoSaliente {
  readonly host: string;
  /** 443 por omisión. */
  readonly puerto?: number;
  readonly ruta: string;
}

export interface PeticionSaliente {
  readonly destino: DestinoSaliente;
  readonly metodo: 'GET' | 'POST';
  /** Las credenciales van como `Secreto`: así no se imprimen por descuido. */
  readonly cabeceras?: Readonly<Record<string, string | Secreto>>;
  readonly cuerpo?: Buffer;
  /** Tiempo total: conectar, enviar y leer la respuesta. */
  readonly tiempoMaximoMs: number;
  /** Los únicos hosts a los que quien llama puede salir. */
  readonly hostsPermitidos: readonly string[];
}

export interface RespuestaSaliente {
  readonly estado: number;
  readonly tipo: string;
  readonly cuerpo: Buffer;
  /** Lo que pide `Retry-After`, si vino en segundos. */
  readonly reintentarEnSegundos: number | null;
}

/**
 * `no_llego` solo si falló el DNS, se rechazó la conexión o falló TLS antes de escribir la petición. Ante cualquier
 * otra cosa puede que el otro lado la haya recibido.
 */
export type AlcanceDeLaFalla = 'no_llego' | 'incierta';

/** Una salida que no terminó. Nunca lleva el error original, que puede repetir cabeceras o la dirección completa. */
export class FallaDeSalida extends Error {
  constructor(
    readonly alcance: AlcanceDeLaFalla,
    /** Código corto y sin datos: `ECONNREFUSED`, `tiempo_vencido`, `redireccion`… */
    readonly motivo: string,
  ) {
    super(`La llamada saliente no terminó (${motivo}).`);
    this.name = 'FallaDeSalida';
  }
}

export interface ClienteHttpSaliente {
  /** @throws FallaDeSalida */
  enviar(peticion: PeticionSaliente): Promise<RespuestaSaliente>;
}

/**
 * Convierte un enlace que devolvió el otro lado (por ejemplo, el de un PDF) en un destino, solo si es HTTPS, sin
 * credenciales y de un host permitido.
 */
export function destinoDeEnlace(enlace: string, hostsPermitidos: readonly string[]): DestinoSaliente | null {
  if (!URL.canParse(enlace)) return null;
  const url = new URL(enlace);
  const seguro = url.protocol === 'https:' && !url.username && !url.password;
  if (!seguro || !hostsPermitidos.includes(url.hostname)) return null;
  return { host: url.hostname, puerto: Number(url.port || 443), ruta: `${url.pathname}${url.search}` };
}
