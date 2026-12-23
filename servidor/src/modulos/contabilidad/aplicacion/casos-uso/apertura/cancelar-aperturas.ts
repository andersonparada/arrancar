import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import type { Partida } from '../../../dominio/partida.js';
import { periodoDeFecha } from '../../../dominio/periodo.js';
import { RECURSO_DE_PARTIDAS } from '../partidas/dependencias-de-partidas.js';
import type { DependenciasDeApertura } from './dependencias-de-apertura.js';

/**
 * Cancela (anula, con su rastro en la auditoría) las partidas de apertura de los módulos y deja el inicio por armar
 * otra vez. Lo llaman la reapertura de la carga inicial y el cambio de fecha o de caso del inicio. Con el período de
 * una apertura ya cerrado, lanza su error y quien llama se deshace (veto). También anula las partidas de hechos
 * anteriores al inicio que se registraron tarde (van con la fecha del inicio) y deja esos hechos como
 * `anterior_al_inicio`: al armar otra vez, los saldos al corte ya los incluyen y no se contarían dos veces. Con ellas se
 * anulan sus reversas anteriores al inicio y la de una puesta en uso que se quitó, aunque sea posterior.
 */
export class CancelarAperturas {
  constructor(private readonly dependencias: DependenciasDeApertura) {}

  /**
   * @returns cuántas partidas se anularon.
   * @throws PeriodoContableCerrado o PeriodoDefinitivo si el mes de alguna apertura ya no admite cambios.
   */
  ejecutar(operador: Operador, datos: { inicio: InicioContable; motivo: string }): Promise<number> {
    const { unidadDeTrabajo, hechos, apertura, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await hechos.bloquearContabilizacion();
      const vigentes = await apertura.aperturasDeModulos();
      for (const partida of vigentes) await this.anular(operador, { partida, motivo: datos.motivo });
      await this.anularLasRegistradasTarde(operador, datos);
      datos.inicio.desmarcarIniciada();
      await inicios.guardar(datos.inicio);
      return vigentes.length;
    });
  }

  private async anularLasRegistradasTarde(
    operador: Operador,
    datos: { inicio: InicioContable; motivo: string },
  ): Promise<void> {
    const { apertura, hechos } = this.dependencias;
    const tardias = await apertura.registradasTarde(datos.inicio.fecha);
    for (const { partida, hecho } of tardias) {
      await this.anular(operador, { partida, motivo: datos.motivo });
      await hechos.resolver(hecho);
    }
  }

  private async anular(operador: Operador, datos: { partida: Partida; motivo: string }): Promise<void> {
    const { partidas, consultas, periodos, auditoria } = this.dependencias;
    const { partida, motivo } = datos;
    const periodo = await periodos.bloquearParaEscribir(periodoDeFecha(partida.fecha, partida.mes === 13));
    periodo.exigirAbierto();
    const anterior = await consultas.obtener(partida.id.valor);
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
