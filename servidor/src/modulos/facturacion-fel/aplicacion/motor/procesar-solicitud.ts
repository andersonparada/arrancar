import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Tomada } from '../puertos/repositorio-del-envio.js';
import { adjuntarPdf } from './adjuntar-pdf.js';
import { AnotadorDeResultados } from './anotar-resultado.js';
import { Consultor } from './consultar.js';
import { contextoDelTrabajador } from './contexto-del-trabajador.js';
import type { DependenciasDelMotor } from './dependencias.js';
import { Entregador } from './entregar.js';
import { Emisor } from './enviar.js';
import { TomaPerdida } from './errores.js';
import { LectorDeCertificados } from './leer-certificado.js';
import { PreparadorDeLlamada, type Llamada } from './preparar-llamada.js';
import { proximoIntento } from './plazos.js';

/** Lo que se supo del certificador, para el corte automático. */
export interface Atendida {
  certificador: string | null;
  fallo: boolean;
}

export class ProcesarSolicitud {
  private readonly preparador: PreparadorDeLlamada;
  private readonly emisor: Emisor;
  private readonly consultor: Consultor;
  private readonly lector: LectorDeCertificados;
  private readonly entregador: Entregador;

  constructor(private readonly dependencias: DependenciasDelMotor) {
    const anotador = new AnotadorDeResultados(dependencias);
    this.preparador = new PreparadorDeLlamada(dependencias);
    this.emisor = new Emisor(dependencias, anotador);
    this.consultor = new Consultor(dependencias, { emisor: this.emisor, anotador });
    this.lector = new LectorDeCertificados(dependencias);
    this.entregador = new Entregador(dependencias);
  }

  /** Perder el turno no es un error: otro trabajador sigue con ella. */
  async ejecutar(tomada: Tomada): Promise<Atendida> {
    const operador = contextoDelTrabajador(tomada);
    try {
      if (tomada.accion === 'entregar') {
        await this.entregador.entregar(operador, tomada);
        return { certificador: null, fallo: false };
      }
      return await this.conElCertificador(operador, tomada);
    } catch (error) {
      if (error instanceof TomaPerdida) return { certificador: null, fallo: false };
      throw error;
    }
  }

  private async conElCertificador(operador: Operador, tomada: Tomada): Promise<Atendida> {
    const llamada = await this.preparador.preparar(operador, tomada);
    if (!llamada) {
      await this.aplazar(operador, tomada);
      return { certificador: null, fallo: false };
    }
    if (await this.avanzar(tomada, llamada)) await this.terminar(tomada, llamada);
    return { certificador: llamada.conexion.certificador, fallo: await this.quedoIncierta(operador, tomada) };
  }

  /** @returns si hay una respuesta por leer. */
  private async avanzar(tomada: Tomada, llamada: Llamada): Promise<boolean> {
    if (tomada.accion === 'leer') return true;
    if (tomada.accion === 'enviar') return this.emisor.enviar(tomada, llamada);
    return this.consultor.consultar(tomada, llamada);
  }

  private async terminar(tomada: Tomada, llamada: Llamada): Promise<void> {
    const { unidadDeTrabajo, envio } = this.dependencias;
    const solicitud = (await unidadDeTrabajo.ejecutar(llamada.operador, () => envio.buscar(tomada.id)))!;
    await this.lector.leer(tomada, { ...llamada, solicitud });
    await adjuntarPdf(this.dependencias, tomada, llamada);
  }

  private async quedoIncierta(operador: Operador, tomada: Tomada): Promise<boolean> {
    const { unidadDeTrabajo, envio } = this.dependencias;
    const solicitud = await unidadDeTrabajo.ejecutar(operador, () => envio.buscar(tomada.id));
    return solicitud?.estado === 'incierta' || solicitud?.estado === 'pendiente';
  }

  private async aplazar(operador: Operador, tomada: Tomada): Promise<void> {
    const { unidadDeTrabajo, envio, politica } = this.dependencias;
    const minutos = await politica.minutosEntreIntentos(operador);
    const proximoIntentoEn = proximoIntento(new Date(), { minutos, intentos: minutos.length });
    const estado = tomada.accion === 'enviar' ? ({ estado: 'pendiente' } as const) : {};
    await unidadDeTrabajo.ejecutar(operador, () =>
      envio.cambiar(tomada, { ...estado, proximoIntentoEn, soltar: true }),
    );
  }
}
