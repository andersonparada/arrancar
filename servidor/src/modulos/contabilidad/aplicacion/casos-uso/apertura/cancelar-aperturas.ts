import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import type { Partida } from '../../../dominio/partida.js';
import { periodoDeFecha } from '../../../dominio/periodo.js';
import { partidaParaAuditoria } from '../../dto/partida-para-auditoria.js';
import { RECURSO_DE_PARTIDAS } from '../partidas/dependencias-de-partidas.js';
import { SE_VUELVEN_A_ASENTAR } from '../../../dominio/hechos/altas-que-se-anulan.js';
import type { AnuladaSinPartida, RegistradaTarde } from '../../puertos/puertos-de-apertura.js';
import type { DependenciasDeApertura } from './dependencias-de-apertura.js';
import { exigirMesesAbiertosDesde } from './exigir-meses-abiertos.js';
import { exigirModulosActivos } from './modulos-apagados.js';
import { ClasificacionesDeCompras, esClasificacion } from './rearmar-clasificaciones.js';

export interface PedidoDeCancelar {
  inicio: InicioContable;
  motivo: string;
  /** La fecha a la que pasa el inicio, si la cancelación es por cambiarlo. */
  fechaNueva?: string;
}

/**
 * Cancela (anula, con su rastro en la auditoría) las partidas de apertura de los módulos y deja el inicio por armar
 * otra vez. Lo llaman la reapertura de la carga inicial y el cambio de fecha o de caso del inicio. Con el período de
 * una apertura ya cerrado, lanza su error y quien llama se deshace (veto). También anula las partidas de hechos
 * anteriores al inicio que se registraron tarde (van con la fecha del inicio) y deja esos hechos como
 * `anterior_al_inicio`: al armar otra vez, los saldos al corte ya los incluyen y no se contarían dos veces. Con ellas se
 * anulan sus reversas anteriores al inicio, la de una puesta en uso que se quitó y las de lo anulado, aunque sean
 * posteriores; la anulación queda pendiente para asentarse como la de una recogida.
 */
export class CancelarAperturas {
  private readonly clasificaciones: ClasificacionesDeCompras;

  constructor(private readonly dependencias: DependenciasDeApertura) {
    this.clasificaciones = new ClasificacionesDeCompras(dependencias);
  }

  /**
   * @returns cuántas partidas se anularon.
   * @throws MesesCerradosDesdeLaApertura si algún mes desde el del inicio está cerrado o es definitivo.
   * @throws PeriodoContableCerrado o PeriodoDefinitivo si el mes de alguna apertura ya no admite cambios.
   * @throws AperturaDeModuloApagado si un módulo cuyo saldo se anularía está apagado.
   */
  ejecutar(operador: Operador, datos: PedidoDeCancelar): Promise<number> {
    const { unidadDeTrabajo, hechos, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await hechos.bloquearContabilizacion();
      await exigirMesesAbiertosDesde(this.dependencias.periodosDelCierre, datos.inicio.fecha);
      // Lo que quitó algo de la apertura anterior se anula y se vuelve a hacer con lo que traiga la nueva.
      await this.anularLoDeLoRecogido(operador, datos.motivo);
      await hechos.reabrirLasAnulaciones();
      // Se lee y se revisa todo antes de anular la primera.
      const { vigentes, tardias, anuladas } = await this.porCancelar(operador, datos);
      for (const partida of vigentes) await this.anular(operador, { partida, motivo: datos.motivo });
      await this.anularTardias(operador, { tardias, motivo: datos.motivo });
      await this.devolverAContar(anuladas);
      await this.anularLasClasificaciones(operador, datos.motivo);
      datos.inicio.desmarcarIniciada();
      await inicios.guardar(datos.inicio);
      return vigentes.length;
    });
  }

  /** Al adelantar el inicio, las compras anuladas entre las dos fechas también quedan antes de él. */
  private async porCancelar(operador: Operador, { inicio, fechaNueva }: PedidoDeCancelar) {
    const { apertura } = this.dependencias;
    const fechaDeInicio = inicio.fecha;
    const hasta = fechaNueva && fechaNueva > fechaDeInicio ? fechaNueva : fechaDeInicio;
    const vigentes = await apertura.aperturasDeModulos();
    const tardias = await apertura.registradasTarde(fechaDeInicio);
    const anuladas = await apertura.anuladasSinPartida(hasta);
    await exigirModulosActivos(this.dependencias, operador, { vigentes, tardias: [...tardias, ...anuladas] });
    return { vigentes, tardias, anuladas };
  }

  /** Lo anulado entra en la apertura nueva: su alta queda antes del inicio y su anulación se asienta otra vez. */
  private async devolverAContar(anuladas: readonly AnuladaSinPartida[]): Promise<void> {
    const { hechos } = this.dependencias;
    for (const { alta } of anuladas) await hechos.resolver(alta);
    await hechos.volverAPendiente(anuladas.map(({ anulacionEventoId }) => anulacionEventoId));
  }

  /**
   * Un hecho de salida de la puente que pierde alguna partida queda pendiente: puede tener otras que se conservan. Las
   * anulaciones de `SE_VUELVEN_A_ASENTAR` también: la apertura nueva trae lo anulado y hay que asentar su contraria.
   */
  private async anularTardias(
    operador: Operador,
    { tardias, motivo }: { tardias: readonly RegistradaTarde[]; motivo: string },
  ): Promise<void> {
    const { hechos } = this.dependencias;
    for (const { partida, hecho } of await this.clasificaciones.sinLasClasificaciones(tardias)) {
      await this.anular(operador, { partida, motivo });
      if (esClasificacion(hecho.nombre) || SE_VUELVEN_A_ASENTAR.includes(hecho.nombre))
        await hechos.volverAPendiente([hecho.eventoId]);
      else await hechos.resolver(hecho);
    }
  }

  private async anularLasClasificaciones(operador: Operador, motivo: string): Promise<void> {
    const partidas = await this.clasificaciones.porAnular();
    // Una compra anulada con reversa también reversó sus salidas: esas reversas sobran con la original.
    for (const partida of await this.dependencias.apertura.reversasDe(partidas)) {
      if (partidas.every(({ id }) => id.valor !== partida.id.valor)) await this.anular(operador, { partida, motivo });
    }
    await this.anularYDejarPendiente(operador, { partidas, motivo });
  }

  /**
   * Con las reversas que un hecho posterior les hubiera hecho (la anulación con inverso de la nota que salió de la
   * apertura): sin ellas quedaría la reversa sola, y con su hecho pendiente se vuelve a reversar.
   */
  private async anularLoDeLoRecogido(operador: Operador, motivo: string): Promise<void> {
    const { apertura } = this.dependencias;
    const partidas = await apertura.deLoRecogido();
    const propias = new Set(partidas.map(({ id }) => id.valor));
    const reversas = (await apertura.reversasDe(partidas)).filter(({ id }) => !propias.has(id.valor));
    await this.anularYDejarPendiente(operador, { partidas: [...reversas, ...partidas], motivo });
  }

  private async anularYDejarPendiente(
    operador: Operador,
    { partidas, motivo }: { partidas: readonly Partida[]; motivo: string },
  ): Promise<void> {
    for (const partida of partidas) await this.anular(operador, { partida, motivo });
    const eventos = partidas.flatMap((partida) => partida.instantanea().hechoEventoId ?? []);
    await this.dependencias.hechos.volverAPendiente([...new Set(eventos)]);
  }

  private async anular(operador: Operador, datos: { partida: Partida; motivo: string }): Promise<void> {
    const { partidas, consultas, periodos, auditoria } = this.dependencias;
    const { partida, motivo } = datos;
    const periodo = await periodos.bloquearParaEscribir(periodoDeFecha(partida.fecha, partida.mes === 13));
    periodo.exigirAbierto();
    const anterior = partidaParaAuditoria(await consultas.obtener(partida.id.valor));
    partida.anular({ usuarioId: operador.usuarioId, motivo, ahora: new Date() });
    await partidas.guardar(partida);
    await auditoria.registrar({
      recurso: RECURSO_DE_PARTIDAS,
      registroId: partida.id.valor,
      accion: 'anular',
      anterior,
      motivo,
    });
  }
}
