import type {
  ClienteHttpSaliente,
  DestinoSaliente,
  PeticionSaliente,
} from '../../../core/compartido/aplicacion/cliente-http-saliente.js';
import type {
  AccesoFel,
  AmbienteFel,
  CampoDeCredencial,
  CapacidadesDelCertificador,
  CertificadorFel,
  EnvioFel,
  ReceptorConsultado,
  ResultadoDeLaConsulta,
  ResultadoDeLaPrueba,
  ResultadoDelEnvio,
} from '../../aplicacion/puertos/certificador-fel.js';
import { clasificarFalla, clasificarRespuesta, incierto, type RespuestaLeida } from './clasificacion.js';

export type OperacionFel = 'emitir' | 'consultar' | 'anular' | 'probar';

/** Lo que se le pide a la clase que ponga en el cuerpo. */
export type Pedido =
  | { operacion: 'emitir' | 'anular'; envio: EnvioFel }
  | { operacion: 'consultar'; referencia: string }
  | { operacion: 'probar' };

export type Contenido = Pick<PeticionSaliente, 'cabeceras' | 'cuerpo'>;

/** Template Method: llama por el cliente seguro y clasifica; cada certificador dice a dónde, qué manda y cómo lee. */
export abstract class CertificadorBase implements CertificadorFel {
  abstract readonly clave: string;
  abstract readonly nombre: string;
  abstract readonly capacidades: CapacidadesDelCertificador;
  abstract readonly credenciales: readonly CampoDeCredencial[];
  protected abstract readonly direcciones: Record<AmbienteFel, Record<OperacionFel, DestinoSaliente>>;
  protected abstract readonly rechazosConocidos: readonly string[];
  protected abstract readonly codigosDeCredencial: readonly string[];

  constructor(private readonly transporte: ClienteHttpSaliente) {}

  protected abstract prepararCuerpo(pedido: Pedido, acceso: AccesoFel): Contenido;
  protected abstract leerRespuesta(cuerpo: Buffer): RespuestaLeida | null;

  emitir(envio: EnvioFel, acceso: AccesoFel): Promise<ResultadoDelEnvio> {
    return this.enviar({ operacion: 'emitir', envio }, acceso);
  }

  anular(envio: EnvioFel, acceso: AccesoFel): Promise<ResultadoDelEnvio> {
    return this.enviar({ operacion: 'anular', envio }, acceso);
  }

  async consultar(referencia: string, acceso: AccesoFel): Promise<ResultadoDeLaConsulta> {
    if (!this.capacidades.consultaPorReferencia) return incierto('sin_consulta');
    return this.llamar({ operacion: 'consultar', referencia }, acceso);
  }

  async probarConexion(acceso: AccesoFel): Promise<ResultadoDeLaPrueba> {
    const resultado = await this.llamar({ operacion: 'probar' }, acceso);
    if (resultado.resultado === 'certificado') return { correcta: true, mensaje: 'La conexión responde.' };
    const mensaje = 'mensaje' in resultado ? resultado.mensaje : 'No se pudo comprobar la conexión.';
    return { correcta: false, mensaje };
  }

  leerCertificado(respuesta: Buffer) {
    try {
      const leida = this.leerRespuesta(respuesta);
      return leida && 'certificado' in leida ? leida.certificado : null;
    } catch {
      return null;
    }
  }

  /** La clase que ofrezca PDF o consulta de receptor lo redefine. */
  descargarPdf(_autorizacion: string, _acceso: AccesoFel): Promise<Uint8Array | null> {
    return Promise.resolve(null);
  }

  consultarReceptor(_identificacion: string, _acceso: AccesoFel): Promise<ReceptorConsultado | null> {
    return Promise.resolve(null);
  }

  /** Un envío nunca termina en «no existe»: si el certificador contesta eso, es incierto. */
  private async enviar(pedido: Pedido, acceso: AccesoFel): Promise<ResultadoDelEnvio> {
    const resultado = await this.llamar(pedido, acceso);
    if (resultado.resultado === 'no_existe' || resultado.resultado === 'rechazado_por_la_sat') {
      return incierto('respuesta_no_reconocida');
    }
    return resultado;
  }

  private peticion(pedido: Pedido, acceso: AccesoFel): PeticionSaliente {
    const porOperacion = Object.values(this.direcciones).flatMap((destinos) => Object.values(destinos));
    return {
      destino: this.direcciones[acceso.ambiente][pedido.operacion],
      metodo: 'POST',
      tiempoMaximoMs: acceso.tiempoMaximoMs,
      hostsPermitidos: [...new Set(porOperacion.map((destino) => destino.host))],
      ...this.prepararCuerpo(pedido, acceso),
    };
  }

  private async llamar(pedido: Pedido, acceso: AccesoFel): Promise<ResultadoDeLaConsulta> {
    const reglas = {
      rechazosConocidos: this.rechazosConocidos,
      codigosDeCredencial: this.codigosDeCredencial,
      leer: (cuerpo: Buffer) => this.leerRespuesta(cuerpo),
    };
    try {
      const respuesta = await this.transporte.enviar(this.peticion(pedido, acceso));
      return clasificarRespuesta({ respuesta, reglas, acceso });
    } catch (error) {
      return clasificarFalla(error);
    }
  }
}
