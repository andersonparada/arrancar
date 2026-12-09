import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ControlLechero } from '../../../dominio/control-lechero.js';
import { CATALOGO_DE_ESPECIES } from '../../../dominio/especies.js';
import { ControlLecheroApagado, EspecieNoOrdena } from '../../../dominio/errores-de-leche.js';
import { ControlLecheroYaRegistrado } from '../../errores-de-leche.js';
import type { ControlRegistradoDto, SolicitudDeControl } from '../../dto/leche.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { idDelReintento, prepararEventoDeHembra } from '../reproduccion/preparar-evento-de-hembra.js';
import { AutorizadorDeRetiroDeLeche } from './autorizador-de-retiro-de-leche.js';
import type { DependenciasDeControles } from './dependencias-de-leche.js';

/**
 * Registra el control lechero de una hembra dentro de la unidad de trabajo de quien llama (el control suelto, o cada
 * fila de la serie de la jornada). Aquí viven las reglas que comparten: el control encendido en la configuración, la
 * hembra que se ordeña, el retiro de leche (que solo se fuerza con permiso y motivo) y la clave de captura que hace
 * idempotente el reintento (§12.3).
 */
export class RegistradorDeControl {
  private readonly autorizador: AutorizadorDeRetiroDeLeche;

  constructor(private readonly dependencias: DependenciasDeControles) {
    this.autorizador = new AutorizadorDeRetiroDeLeche(dependencias);
  }

  /**
   * @throws ControlLecheroApagado si la empresa no lleva el control por hembra.
   * @throws RecursoNoEncontrado si la hembra o la jornada no existen o el operador no las ve.
   * @throws LecheInvalida, FechaFutura, EventoFueraDeLaVida, EventoSoloParaHembras, EspecieNoOrdena o AnimalDadoDeBaja.
   * @throws JornadaCerrada o JornadaInvalida si la jornada no admite el control.
   * @throws LecheEnRetiro, MotivoMuyCorto o AccesoDenegado si la hembra está en retiro y no se puede forzar.
   * @throws ControlLecheroYaRegistrado si la hembra ya tiene un control ese día.
   * @throws ClaveDeCapturaReutilizada si la clave ya creó otro control.
   */
  async registrar(operador: Operador, solicitud: SolicitudDeControl): Promise<ControlRegistradoDto> {
    const { consultas, repositorio, configuracion } = this.dependencias;
    if (!(await configuracion.controlPorHembra(operador)))
      throw new ControlLecheroApagado('El control lechero por hembra está apagado en la configuración.');
    const hembra = await animalExistente(this.dependencias.animales, solicitud.hembraId);
    const previo = await this.reintento(operador, solicitud);
    if (previo) return { control: await consultas.obtenerControl(previo), repetido: true };
    await this.exigirHembraQueSeOrdena(operador, solicitud);
    const autorizacion = await this.autorizador.revisar(operador, solicitud);
    const control = ControlLechero.registrar(Identificador.desde(operador.empresaId), solicitud.hembraId, {
      ...solicitud,
      retiroForzado: autorizacion !== null,
    });
    if (!(await repositorio.agregar(control))) return this.alChocar(operador, { solicitud, nombre: nombreDe(hembra) });
    const controlId = control.id.valor;
    if (autorizacion)
      await this.autorizador.registrar(operador, autorizacion, { controlId, hembraId: solicitud.hembraId });
    return { control: await consultas.obtenerControl(controlId), repetido: false };
  }

  private async exigirHembraQueSeOrdena(operador: Operador, solicitud: SolicitudDeControl): Promise<void> {
    const hembra = await prepararEventoDeHembra(this.dependencias, operador, {
      ...solicitud,
      nombre: 'El control lechero',
    });
    const { especie } = hembra.instantanea();
    if (!CATALOGO_DE_ESPECIES[especie].ordena)
      throw new EspecieNoOrdena(`La especie «${CATALOGO_DE_ESPECIES[especie].nombre}» no se ordeña.`);
  }

  /** El control que ya creó esa clave, si el contenido y quien lo registró son los mismos. */
  private async reintento(operador: Operador, solicitud: SolicitudDeControl): Promise<string | null> {
    if (solicitud.claveDeCaptura === null) return null;
    const guardado = await this.dependencias.repositorio.buscarPorClave(solicitud.claveDeCaptura);
    if (!guardado) return null;
    const { control, registradoPor } = guardado;
    const coincide = control.coincideCon(solicitud);
    return idDelReintento({ id: control.id.valor, registradoPor, coincide }, operador.usuarioId);
  }

  /** No se guardó: o la misma clave la ganó otra solicitud a la vez, o la hembra ya tiene control ese día. */
  private async alChocar(
    operador: Operador,
    { solicitud, nombre }: { solicitud: SolicitudDeControl; nombre: string },
  ): Promise<ControlRegistradoDto> {
    const previo = await this.reintento(operador, solicitud);
    if (!previo) throw new ControlLecheroYaRegistrado(`${nombre} ya tiene un control lechero el ${solicitud.fecha}.`);
    return { control: await this.dependencias.consultas.obtenerControl(previo), repetido: true };
  }
}

function nombreDe(hembra: { instantanea(): { arete: string | null; nombre: string | null } }): string {
  const { arete, nombre } = hembra.instantanea();
  return arete ?? nombre ?? 'La hembra';
}
