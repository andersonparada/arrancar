import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Conexion } from '../../dominio/conexion.js';
import type { Solicitud } from '../../dominio/solicitud/solicitud.js';
import { descifrarCredenciales } from '../acceso-de-la-conexion.js';
import type { AccesoFel, CertificadorFel, EnvioFel } from '../puertos/certificador-fel.js';
import type { Tomada } from '../puertos/repositorio-del-envio.js';
import type { DependenciasDelMotor } from './dependencias.js';
import type { ContenidoDeSolicitud } from '../puertos/repositorio-de-solicitudes.js';

/** Todo lo que hace falta para hablar con el certificador fuera de la unidad de trabajo. */
export interface Llamada {
  operador: Operador;
  solicitud: Solicitud;
  conexion: Conexion;
  certificador: CertificadorFel;
  acceso: AccesoFel;
  envio: EnvioFel;
  /** Las que se enviaron, para comparar lo que vuelva. */
  frases: ContenidoDeSolicitud['frases'];
}

export class PreparadorDeLlamada {
  constructor(private readonly dependencias: DependenciasDelMotor) {}

  /**
   * `null` si ya no se puede llamar: falta el certificador o el contenido, o el NIT de la empresa cambió (y entonces
   * la conexión queda detenida).
   */
  async preparar(operador: Operador, tomada: Tomada): Promise<Llamada | null> {
    const tiempoMaximoMs = (await this.dependencias.politica.segundosDeEspera(operador)) * 1000;
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { envio, conexiones, certificadores, cifrador } = this.dependencias;
      const solicitud = (await envio.buscar(tomada.id))!;
      const conexion = (await conexiones.consultar(solicitud.conexionId))!;
      const certificador = certificadores.de(conexion.certificador);
      const contenido = await envio.contenido(tomada);
      // Leer lo ya certificado no depende de que la empresa siga con el mismo NIT.
      const nitDelEmisor = tomada.accion === 'leer' ? conexion.nitDelEmisor : await this.nitQueSigueValiendo(conexion);
      if (!certificador || !contenido || (nitDelEmisor === null && tomada.accion !== 'leer')) return null;
      const guardadas = await conexiones.credenciales(conexion.id);
      const credenciales = descifrarCredenciales(guardadas, { operador, cifrador });
      const acceso = { ambiente: conexion.uso, nitDelEmisor: nitDelEmisor ?? '', credenciales, tiempoMaximoMs };
      const pedido = { referencia: solicitud.id, xml: contenido.xmlEnviado, documento: contenido.documento };
      const { frases } = contenido;
      return { operador, solicitud, conexion, certificador, acceso, envio: pedido, frases };
    });
  }

  private async nitQueSigueValiendo({ id, nitDelEmisor }: Conexion): Promise<string | null> {
    const { nit, conexiones } = this.dependencias;
    const actual = (await nit.obtener()) ?? '';
    if (!nitDelEmisor || nitDelEmisor === actual) return actual;
    await conexiones.cambiar(id, { detenidaEn: new Date(), motivoDeDetencion: 'nit' });
    return null;
  }
}
