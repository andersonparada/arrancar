import type { ResultadoDeLaConsulta } from '../puertos/certificador-fel.js';
import type { Intento, Tomada } from '../puertos/repositorio-del-envio.js';
import { cambiarConMiToma, type DependenciasDelMotor } from './dependencias.js';
import { cambiosPorResultado, type SituacionDelEnvio } from './cambios-por-resultado.js';
import { puedeReenviarseDesde } from './plazos.js';
import type { Llamada } from './preparar-llamada.js';

export interface Hecho {
  tomada: Tomada;
  llamada: Llamada;
  resultado: ResultadoDeLaConsulta;
  intento: Pick<Intento, 'accion' | 'empezoEn'>;
  /** El contador de las esperas, con esta llamada; el número del historial lo pone la base. */
  intentos: number;
  siNoSalio: SituacionDelEnvio['siNoSalio'];
}

const detalleDe = (resultado: ResultadoDeLaConsulta) => ({
  codigo: 'codigo' in resultado ? resultado.codigo : 'motivo' in resultado ? resultado.motivo : undefined,
  mensaje: 'mensaje' in resultado ? resultado.mensaje : undefined,
});

/** Escribe, en una transacción corta, lo que pasó con una llamada (H5): la respuesta se guarda tal como llegó. */
export class AnotadorDeResultados {
  constructor(private readonly dependencias: DependenciasDelMotor) {}

  async anotar(hecho: Hecho): Promise<void> {
    const { unidadDeTrabajo, envio } = this.dependencias;
    const { llamada, tomada, resultado } = hecho;
    const situacion = await this.situacionDe(hecho);
    await unidadDeTrabajo.ejecutar(llamada.operador, async () => {
      if ('respuesta' in resultado && resultado.respuesta) {
        await envio.guardarRespuesta(tomada, resultado.respuesta);
      }
      await this.escribirElHistorial(hecho);
      if (resultado.resultado === 'credenciales_invalidas') await this.detenerLaConexion(llamada);
      await cambiarConMiToma(envio, tomada, cambiosPorResultado(resultado, situacion));
    });
  }

  /** Lo que se preguntó y no cambia nada también queda en el historial: «el certificador no la tiene». */
  dejarConstancia(hecho: Pick<Hecho, 'tomada' | 'llamada' | 'resultado' | 'intento'>): Promise<void> {
    const { unidadDeTrabajo } = this.dependencias;
    return unidadDeTrabajo.ejecutar(hecho.llamada.operador, () => this.escribirElHistorial(hecho));
  }

  private async situacionDe(hecho: Hecho): Promise<SituacionDelEnvio> {
    const { llamada, intentos, siNoSalio } = hecho;
    return {
      siNoSalio,
      intentos,
      intentosAntes: llamada.solicitud.intentos,
      minutos: await this.dependencias.politica.minutosEntreIntentos(llamada.operador),
      confirmarRechazoEn: await this.cuandoConfirmarElRechazo(hecho),
      rechazoPorConfirmar: llamada.solicitud.codigoDeRechazo !== null,
    };
  }

  /** Lo que contesta una consulta, o un reenvío que una persona autorizó («no salió»), ya es seguro. */
  private async cuandoConfirmarElRechazo({ llamada, intento, siNoSalio }: Hecho): Promise<Date | null> {
    const { certificador, solicitud, operador } = llamada;
    if (intento.accion === 'consultar' || siNoSalio === 'pendiente' || solicitud.reenvioAutorizadoPor) return null;
    if (!certificador.capacidades.consultaPorReferencia) return new Date();
    return puedeReenviarseDesde(new Date(), await this.dependencias.politica.minutosAntesDeReenviar(operador));
  }

  /** El historial es un apoyo: si falla, la respuesta y la autorización se guardan igual (H5). */
  private async escribirElHistorial({
    tomada,
    resultado,
    intento,
  }: Pick<Hecho, 'tomada' | 'resultado' | 'intento'>): Promise<void> {
    const { envio, alFallar } = this.dependencias;
    try {
      await envio.registrarIntento(tomada.id, {
        ...intento,
        duracionMs: Date.now() - intento.empezoEn.getTime(),
        resultado: resultado.resultado,
        ...detalleDe(resultado),
      });
    } catch (error) {
      alFallar(error);
    }
  }

  private detenerLaConexion({ conexion }: Llamada): Promise<void> {
    const cambios = { detenidaEn: new Date(), motivoDeDetencion: 'credencial' };
    return this.dependencias.conexiones.cambiar(conexion.id, cambios);
  }
}
