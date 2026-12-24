import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AperturaDeModulo } from '../../../dominio/apertura.js';
import { AperturaSinAlcanceTotal } from '../../../dominio/errores-de-inicio.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import { partidaDeApertura } from '../../../dominio/partida-de-apertura.js';
import { ContabilizadorDePartida } from '../partidas/contabilizador-de-partida.js';
import { ArmadorDeLineasDeApertura } from './armador-de-lineas-de-apertura.js';
import { aperturasDe, saldosAlCorteDeApertura, type DependenciasDeApertura } from './dependencias-de-apertura.js';

/** Con una respuesta incompleta la apertura quedaría con cifras de menos: no se arma ninguna. */
function exigirAlcanceTotal(aperturas: readonly AperturaDeModulo[]): void {
  const mensajes = aperturas.flatMap(({ alcanceIncompleto }) => alcanceIncompleto ?? []);
  if (mensajes.length > 0) throw new AperturaSinAlcanceTotal(mensajes);
}

/**
 * Arma y contabiliza la partida de apertura de cada módulo con lo que dijo tener el día anterior al inicio contable,
 * contra la puente (§3.6), y deja constancia en el inicio. Lo llaman el cierre de la carga inicial (caso a), el inicio
 * en una fecha posterior (caso b) y la reapertura que vuelve a armarlas. Todo o nada: un error deshace la transacción
 * de quien llama.
 */
export class ArmarAperturas {
  private readonly contabilizador: ContabilizadorDePartida;

  constructor(private readonly dependencias: DependenciasDeApertura) {
    this.contabilizador = new ContabilizadorDePartida(dependencias);
  }

  /**
   * @returns cuántas partidas de apertura se armaron (un módulo sin saldos no arma ninguna).
   * @throws AperturaSinEnlace si falta la cuenta de un rol, PeriodoContableCerrado o PeriodoDefinitivo si el mes del
   * inicio ya no admite partidas, y los errores de cuenta (inactiva, no es de detalle).
   * @throws AperturaSinAlcanceTotal si quien arma no ve todos los registros de algún módulo.
   */
  ejecutar(operador: Operador, inicio: InicioContable): Promise<number> {
    const { unidadDeTrabajo, hechos, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await hechos.bloquearContabilizacion();
      const respuestas = await saldosAlCorteDeApertura(this.dependencias, { operador, fechaDeInicio: inicio.fecha });
      const todas = aperturasDe(respuestas);
      exigirAlcanceTotal(todas);
      const aperturas = todas.filter(({ lineas }) => lineas.length > 0);
      for (const apertura of aperturas) await this.armar(operador, { inicio, apertura });
      const modulos = respuestas.map(({ modulo }) => modulo);
      inicio.marcarIniciada({ en: new Date(), por: operador.usuarioId, modulos });
      await inicios.guardar(inicio);
      await this.dependencias.clasificaciones.ejecutar(operador);
      return aperturas.length;
    });
  }

  private async armar(
    operador: Operador,
    { inicio, apertura }: { inicio: InicioContable; apertura: AperturaDeModulo },
  ): Promise<void> {
    const { partidas, enlaces } = this.dependencias;
    const lineas = await new ArmadorDeLineasDeApertura(enlaces).armar(apertura.lineas);
    const partida = partidaDeApertura({
      empresaId: operador.empresaId,
      fecha: inicio.fecha,
      modulo: apertura.modulo,
      glosa: `Apertura de ${apertura.nombreDelModulo} al ${inicio.fecha}`,
      lineas,
    });
    await this.contabilizador.revisar(partida);
    await partidas.agregar(partida);
    await this.contabilizador.hacerEfectiva(partida);
  }
}
