import { isIP } from 'node:net';
import { connect } from 'node:tls';
import type { LectorDelCertificado } from '../aplicacion/puertos/medidores.js';
import type { LecturaDelCertificado } from '../dominio/avisos-del-servidor.js';

export interface OpcionesDelCertificado {
  /** `servidor:puerto` donde se presenta el certificado (en producción, `caddy:443`). */
  destino: string | undefined;
  urlPublica: string;
  milisegundos?: number;
}

const MILISEGUNDOS_DE_ESPERA = 3000;

/**
 * Pregunta al proxy qué certificado presenta para el nombre público y devuelve cuándo vence. No se valida la cadena ni
 * se manda nada: hay que poder leer la fecha también de un certificado vencido.
 */
export class CertificadoPorTls implements LectorDelCertificado {
  constructor(private readonly opciones: OpcionesDelCertificado) {}

  async leer(): Promise<LecturaDelCertificado> {
    const { destino, urlPublica } = this.opciones;
    const { protocol, hostname } = new URL(urlPublica);
    if (!destino || protocol !== 'https:') return { vigilado: false };
    return { vigilado: true, vence: await this.vencimiento(destino, hostname) };
  }

  private vencimiento(destino: string, nombre: string): Promise<Date | null> {
    const separador = destino.lastIndexOf(':');
    const host = destino.slice(0, separador);
    const port = Number(destino.slice(separador + 1));
    const servername = isIP(nombre) ? undefined : nombre;
    return new Promise((resolver) => {
      const conexion = connect({ host, port, servername, rejectUnauthorized: false });
      const terminar = (vence: Date | null) => {
        conexion.destroy();
        resolver(vence);
      };
      conexion.setTimeout(this.opciones.milisegundos ?? MILISEGUNDOS_DE_ESPERA, () => terminar(null));
      conexion.once('error', () => terminar(null));
      conexion.once('secureConnect', () => terminar(fechaDe(conexion.getPeerCertificate().valid_to)));
    });
  }
}

function fechaDe(texto: string | undefined): Date | null {
  const fecha = new Date(texto ?? '');
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}
