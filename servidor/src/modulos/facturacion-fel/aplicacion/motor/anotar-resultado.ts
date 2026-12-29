import type { ResultadoDeLaConsulta } from '../puertos/certificador-fel.js';
import type { Intento, Tomada } from '../puertos/repositorio-del-envio.js';
import { cambiarConMiToma, type DependenciasDelMotor } from './dependencias.js';
import { cambiosPorResultado, type SituacionDelEnvio } from './cambios-por-resultado.js';
import type { Llamada } from './preparar-llamada.js';

export interface Hecho {
  tomada: Tomada;
  llamada: Llamada;
  resultado: ResultadoDeLaConsulta;
  intento: Pick<Intento, 'numero' | 'accion' | 'empezoEn'>;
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
    const { unidadDeTrabajo, politica, envio } = this.dependencias;
    const { llamada, tomada, resultado, intento, siNoSalio } = hecho;
    const minutos = await politica.minutosEntreIntentos(llamada.operador);
    await unidadDeTrabajo.ejecutar(llamada.operador, async () => {
      if ('respuesta' in resultado && resultado.respuesta) {
        await envio.guardarRespuesta(tomada, resultado.respuesta);
      }
      await envio.registrarIntento(tomada.id, {
        ...intento,
        duracionMs: Date.now() - intento.empezoEn.getTime(),
        resultado: resultado.resultado,
        ...detalleDe(resultado),
      });
      if (resultado.resultado === 'credenciales_invalidas') await this.detenerLaConexion(llamada);
      const situacion = { siNoSalio, minutos, intentos: intento.numero, intentosAntes: llamada.solicitud.intentos };
      await cambiarConMiToma(envio, tomada, cambiosPorResultado(resultado, situacion));
    });
  }

  private detenerLaConexion({ conexion }: Llamada): Promise<void> {
    const cambios = { detenidaEn: new Date(), motivoDeDetencion: 'credencial' };
    return this.dependencias.conexiones.cambiar(conexion.id, cambios);
  }
}
