import type { Tomada } from '../puertos/repositorio-del-envio.js';
import type { AnotadorDeResultados } from './anotar-resultado.js';
import { cambiarConMiToma, type DependenciasDelMotor } from './dependencias.js';
import type { Llamada } from './preparar-llamada.js';

export class Emisor {
  constructor(
    private readonly dependencias: DependenciasDelMotor,
    private readonly anotador: AnotadorDeResultados,
  ) {}

  /**
   * Siempre con la misma referencia. Antes de llamar deja escrito que salió: si el proceso muere aquí, el turno vence y
   * queda incierta, nunca pendiente.
   * @returns si quedó recibida y falta leerla.
   */
  async enviar(tomada: Tomada, llamada: Llamada): Promise<boolean> {
    const { unidadDeTrabajo, envio } = this.dependencias;
    const { operador, solicitud, certificador, acceso } = llamada;
    const numero = solicitud.intentos + 1;
    const empezoEn = new Date();
    await unidadDeTrabajo.ejecutar(operador, () =>
      cambiarConMiToma(envio, tomada, {
        estado: 'enviando',
        intentos: numero,
        enviadaEn: empezoEn,
        reenvioAutorizadoPor: null,
      }),
    );
    const accion = tomada.operacion === 'anular' ? 'anular' : 'enviar';
    const llamar = accion === 'anular' ? certificador.anular : certificador.emitir;
    const resultado = await llamar.call(certificador, llamada.envio, acceso);
    const siNoSalio = tomada.accion === 'enviar' ? 'pendiente' : 'incierta';
    const intento = { accion, empezoEn } as const;
    await this.anotador.anotar({ tomada, llamada, resultado, intento, intentos: numero, siNoSalio });
    return resultado.resultado === 'certificado';
  }
}
