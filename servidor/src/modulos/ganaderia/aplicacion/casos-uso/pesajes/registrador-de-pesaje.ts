import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Animal } from '../../../dominio/animal.js';
import { AnimalDadoDeBaja } from '../../../dominio/errores-de-lotes.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { JornadaCerrada, JornadaInvalida } from '../../../dominio/jornada.js';
import { Pesaje } from '../../../dominio/pesaje.js';
import { exigirDentroDeLaVida } from '../../../dominio/vida-del-animal.js';
import { ClaveDeCapturaReutilizada, PesajeYaRegistrado } from '../../errores-de-pesajes.js';
import type { PesajeRegistradoDto, SolicitudDePesaje } from '../../dto/pesaje.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { jornadaExistente } from '../jornadas/dependencias-de-jornadas.js';
import type { DependenciasDePesajes } from './dependencias-de-pesajes.js';

/**
 * Registra un pesaje dentro de la unidad de trabajo de quien llama (el pesaje suelto, o cada fila de la serie de la
 * jornada). Aquí viven las reglas que comparten: la vida del animal, la jornada abierta de su finca y la clave de
 * captura que hace idempotente el reintento (§12.3).
 */
export class RegistradorDePesaje {
  constructor(private readonly dependencias: DependenciasDePesajes) {}

  /**
   * @throws RecursoNoEncontrado si el animal o la jornada no existen o el operador no los ve.
   * @throws PesajeInvalido, FechaFutura o EventoFueraDeLaVida si no cumple las reglas.
   * @throws AnimalDadoDeBaja si el animal ya salió del hato.
   * @throws JornadaCerrada o JornadaInvalida si la jornada no admite el pesaje.
   * @throws PesajeYaRegistrado si el animal ya tiene un pesaje ese día.
   * @throws ClaveDeCapturaReutilizada si la clave ya creó otro pesaje.
   */
  async registrar(operador: Operador, solicitud: SolicitudDePesaje): Promise<PesajeRegistradoDto> {
    const { animales, consultas } = this.dependencias;
    const animal = await animalExistente(animales, solicitud.animalId);
    const previo = await this.reintento(operador, solicitud);
    if (previo) return { pesaje: await consultas.obtener(previo), repetido: true };
    await this.exigirQuePuedaPesarse(operador, animal, solicitud);
    const pesaje = Pesaje.registrar(Identificador.desde(operador.empresaId), solicitud.animalId, solicitud);
    if (!(await this.dependencias.repositorio.agregar(pesaje))) return this.alChocar(operador, animal, solicitud);
    return { pesaje: await consultas.obtener(pesaje.id.valor), repetido: false };
  }

  /** El pesaje que ya creó esa clave, si el contenido y quien lo registró son los mismos. */
  private async reintento(operador: Operador, solicitud: SolicitudDePesaje): Promise<string | null> {
    if (solicitud.claveDeCaptura === null) return null;
    const guardado = await this.dependencias.repositorio.buscarPorClave(solicitud.claveDeCaptura);
    if (!guardado) return null;
    if (guardado.registradoPor !== operador.usuarioId || !guardado.pesaje.coincideCon(solicitud))
      throw new ClaveDeCapturaReutilizada();
    return guardado.pesaje.id.valor;
  }

  /** No se guardó: o la misma clave la ganó otra solicitud a la vez, o el animal ya tiene pesaje ese día. */
  private async alChocar(
    operador: Operador,
    animal: Animal,
    solicitud: SolicitudDePesaje,
  ): Promise<PesajeRegistradoDto> {
    const previo = await this.reintento(operador, solicitud);
    if (!previo) {
      const { arete, nombre } = animal.instantanea();
      throw new PesajeYaRegistrado(`${arete ?? nombre ?? 'El animal'} ya tiene un pesaje el ${solicitud.fecha}.`);
    }
    return { pesaje: await this.dependencias.consultas.obtener(previo), repetido: true };
  }

  private async exigirQuePuedaPesarse(operador: Operador, animal: Animal, solicitud: SolicitudDePesaje): Promise<void> {
    const { estado, fechaDeAlta } = animal.instantanea();
    if (estado !== 'en_hato') throw new AnimalDadoDeBaja('El animal ya salió del hato: no se pesa.');
    exigirFechaNoFutura(solicitud.fecha, await this.dependencias.reloj.hoy(operador), 'Fecha del pesaje');
    exigirDentroDeLaVida(solicitud.fecha, { fechaDeAlta }, 'El pesaje');
    if (solicitud.jornadaId !== null) await this.exigirJornadaAbierta(animal, solicitud.jornadaId);
  }

  private async exigirJornadaAbierta(animal: Animal, jornadaId: string): Promise<void> {
    const jornada = (await jornadaExistente(this.dependencias.jornadas, jornadaId)).instantanea();
    if (jornada.cerrada) throw new JornadaCerrada('La jornada está cerrada: no admite más pesajes.');
    if (jornada.localidadId !== animal.instantanea().localidadId)
      throw new JornadaInvalida('El animal está en otra finca que la jornada.');
  }
}
