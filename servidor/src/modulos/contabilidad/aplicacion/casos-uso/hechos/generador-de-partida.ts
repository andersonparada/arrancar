import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { partidaAutomatica } from '../../../dominio/partida-automatica.js';
import { ContabilizadorDePartida } from '../partidas/contabilizador-de-partida.js';
import { compensarLineas } from '../../../dominio/hechos/compensar-lineas.js';
import { ArmadorDeLineas } from './armador-de-lineas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/**
 * Arma una partida automática desde el plan de una regla y la contabiliza: la fecha contable es la del hecho o, si su
 * mes ya cerró, el primer día abierto (CT-P4); las cuentas salen de los enlaces; el número lo da el correlativo del año.
 */
export class GeneradorDePartida {
  private readonly contabilizador: ContabilizadorDePartida;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.contabilizador = new ContabilizadorDePartida(dependencias);
  }

  /**
   * @returns false si no hubo partida porque el origen no tiene partidas vigentes (soloConPartidaVigente) o, compensadas las líneas, no cambia ninguna cuenta (soloSiCambiaDeCuenta).
   * @throws FaltaEnlace, HechoIncompleto, PartidaDescuadrada, CuentaInactiva, CuentaNoEsDeDetalle y los demás errores
   * esperados de una partida: quien llama los anota en el hecho.
   */
  async generar(operador: Operador, datos: { eventoId: string; plan: PartidaPlanificada }): Promise<boolean> {
    const { calendario, enlaces, proveedores, partidas } = this.dependencias;
    const { plan } = datos;
    if (plan.soloConPartidaVigente && (await this.dependencias.origenes.vigentesDe(plan.origen)).length === 0)
      return false;
    const armadas = await new ArmadorDeLineas(enlaces, proveedores).armar(plan.lineas);
    const lineas = plan.soloSiCambiaDeCuenta ? compensarLineas(armadas) : armadas;
    if (lineas.length === 0) return false;
    const partida = partidaAutomatica({
      empresaId: operador.empresaId,
      hechoEventoId: datos.eventoId,
      fecha: await calendario.primerDiaAbierto(plan.fechaDelHecho),
      fechaDelHecho: plan.fechaDelHecho,
      glosa: plan.glosa,
      origen: plan.origen,
      lineas,
    });
    await this.contabilizador.revisar(partida);
    await partidas.agregar(partida);
    await this.contabilizador.hacerEfectiva(partida);
    return true;
  }
}
