import type { IncomingMessage } from 'node:http';
import { request, type RequestOptions } from 'node:https';
import { Secreto } from '../../secretos/dominio/secreto.js';
import {
  FallaDeSalida,
  type ClienteHttpSaliente,
  type PeticionSaliente,
  type RespuestaSaliente,
} from '../aplicacion/cliente-http-saliente.js';

export const TOPE_DE_RESPUESTA_SALIENTE = 5 * 1024 * 1024;

interface Opciones {
  /** Autoridades de confianza además de las del sistema: solo para las pruebas. */
  autoridades?: string;
}

const revelar = (valor: string | Secreto) => (valor instanceof Secreto ? valor.revelar() : valor);

function cabecerasDe({ cabeceras = {}, cuerpo }: PeticionSaliente): Record<string, string | number> {
  const reveladas = Object.entries(cabeceras).map(([nombre, valor]) => [nombre, revelar(valor)]);
  const largo = cuerpo ? [['Content-Length', cuerpo.length]] : [];
  return Object.fromEntries([...reveladas, ...largo]);
}

function exigirDestinoPermitido({ destino, hostsPermitidos }: PeticionSaliente): void {
  const forma = /^[a-z0-9.-]+$/i.test(destino.host) && destino.ruta.startsWith('/');
  if (!forma || !hostsPermitidos.includes(destino.host)) throw new FallaDeSalida('no_llego', 'host_no_permitido');
}

async function cuerpoAcotado(respuesta: IncomingMessage): Promise<Buffer> {
  const anunciado = Number(respuesta.headers['content-length'] ?? 0);
  const partes: Buffer[] = [];
  let total = 0;
  if (anunciado > TOPE_DE_RESPUESTA_SALIENTE) throw new FallaDeSalida('incierta', 'respuesta_demasiado_grande');
  for await (const parte of respuesta as AsyncIterable<Buffer>) {
    total += parte.length;
    if (total > TOPE_DE_RESPUESTA_SALIENTE) throw new FallaDeSalida('incierta', 'respuesta_demasiado_grande');
    partes.push(parte);
  }
  if (!respuesta.complete) throw new FallaDeSalida('incierta', 'respuesta_cortada');
  return Buffer.concat(partes);
}

async function leer(respuesta: IncomingMessage): Promise<RespuestaSaliente> {
  const estado = respuesta.statusCode ?? 0;
  if (estado >= 300 && estado < 400) throw new FallaDeSalida('incierta', 'redireccion');
  const espera = Number(respuesta.headers['retry-after']);
  return {
    estado,
    tipo: respuesta.headers['content-type'] ?? '',
    cuerpo: await cuerpoAcotado(respuesta),
    reintentarEnSegundos: Number.isInteger(espera) && espera >= 0 ? espera : null,
  };
}

/**
 * La única salida de los certificadores: HTTPS con TLS 1.2 o más, certificado siempre verificado, sin seguir
 * redirecciones, con tiempo total y tope de 5 MB, y solo a los hosts que declara quien llama.
 */
export class ClienteHttpsSaliente implements ClienteHttpSaliente {
  constructor(private readonly opciones: Opciones = {}) {}

  async enviar(peticion: PeticionSaliente): Promise<RespuestaSaliente> {
    exigirDestinoPermitido(peticion);
    const control = new AbortController();
    const reloj = setTimeout(() => control.abort(), peticion.tiempoMaximoMs);
    try {
      return await this.llamar(peticion, control.signal);
    } finally {
      clearTimeout(reloj);
      control.abort();
    }
  }

  private opcionesDe(peticion: PeticionSaliente, signal: AbortSignal): RequestOptions {
    const { host, puerto = 443, ruta } = peticion.destino;
    return {
      host,
      port: puerto,
      path: ruta,
      method: peticion.metodo,
      headers: cabecerasDe(peticion),
      // Una conexión por llamada: así se sabe si el saludo TLS de esta petición llegó a completarse.
      agent: false,
      minVersion: 'TLSv1.2',
      rejectUnauthorized: true,
      ca: this.opciones.autoridades,
      signal,
    };
  }

  private llamar(peticion: PeticionSaliente, signal: AbortSignal): Promise<RespuestaSaliente> {
    return new Promise((resolver, rechazar) => {
      let conectada = false;
      const fallar = (error: unknown) => rechazar(clasificar(error, { conectada, vencida: signal.aborted }));
      const solicitud = request(this.opcionesDe(peticion, signal), (respuesta) => {
        leer(respuesta).then(resolver, fallar);
      });
      solicitud.on('socket', (socket) => socket.once('secureConnect', () => (conectada = true)));
      solicitud.on('error', fallar);
      solicitud.end(peticion.cuerpo);
    });
  }
}

function clasificar(error: unknown, momento: { conectada: boolean; vencida: boolean }): FallaDeSalida {
  if (error instanceof FallaDeSalida) return error;
  if (momento.vencida) return new FallaDeSalida('incierta', 'tiempo_vencido');
  const { code } = error as { code?: unknown };
  const motivo = typeof code === 'string' && /^[A-Z0-9_]+$/.test(code) ? code : 'conexion';
  return new FallaDeSalida(momento.conectada ? 'incierta' : 'no_llego', motivo);
}
