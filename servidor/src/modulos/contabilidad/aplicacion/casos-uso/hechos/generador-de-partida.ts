import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { partidaAutomatica } from '../../../dominio/partida-automatica.js';
import type { Partida } from '../../../dominio/partida.js';
import { ContabilizadorDePartida } from '../partidas/contabilizador-de-partida.js';
import { compensarLineas } from '../../../dominio/hechos/compensar-lineas.js';
import { protegerRetenciones } from '../../../dominio/hechos/proteger-retenciones.js';
import { ArmadorDeLineas } from './armador-de-lineas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { laMayor } from './salida-resuelta.js';

/** Lo que se comparte entre las partidas de un mismo evento: cada enlace y cada día abierto se buscan una vez. */
interface Compartido {
  operador: Operador;
  eventoId: string;
  armador: ArmadorDeLineas;
  dias: Map<string, string>;
}

/**
 * Arma partidas automáticas desde los planes de una regla y las contabiliza: la fecha contable es la del hecho o, si su
 * mes ya cerró, el primer día abierto (CT-P4); las cuentas salen de los enlaces; los números, del correlativo del año.
 * Se guardan por tandas: un recálculo puede traer cientos (B-P6).
 */
export class GeneradorDePartida {
  private readonly contabilizador: ContabilizadorDePartida;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.contabilizador = new ContabilizadorDePartida(dependencias);
  }

  /**
   * @returns por cada plan, false si no hubo partida porque el origen no tiene partidas vigentes (soloConPartidaVigente)
   * o, compensadas las líneas, no cambia ninguna cuenta (soloSiCambiaDeCuenta).
   * @throws FaltaEnlace, HechoIncompleto, PartidaDescuadrada, CuentaInactiva, CuentaNoEsDeDetalle y los demás errores
   * esperados de una partida: quien llama los anota en el hecho.
   */
  async generar(
    operador: Operador,
    { eventoId, planes }: { eventoId: string; planes: readonly PartidaPlanificada[] },
  ): Promise<boolean[]> {
    const { enlaces, proveedores, partidas } = this.dependencias;
    const armador = new ArmadorDeLineas(enlaces, proveedores);
    const compartido: Compartido = { operador, eventoId, armador, dias: new Map() };
    const armadas: (Partida | null)[] = [];
    for (const plan of planes) armadas.push(await this.armar(plan, compartido));
    const nuevas = armadas.filter((partida) => partida !== null);
    await this.contabilizador.revisarVarias(nuevas);
    await partidas.agregarVarias(nuevas);
    await this.contabilizador.hacerEfectivas(nuevas);
    return armadas.map((partida) => partida !== null);
  }

  private async armar(plan: PartidaPlanificada, compartido: Compartido): Promise<Partida | null> {
    const { operador, eventoId, armador } = compartido;
    if (plan.soloConPartidaVigente && !(await this.tienePartidaPropia(plan))) return null;
    const { lineas, glosa } = await this.lineasDe(plan, armador);
    if (lineas.length === 0) return null;
    return partidaAutomatica({
      empresaId: operador.empresaId,
      hechoEventoId: eventoId,
      fecha: await this.diaAbierto(laMayor(plan.fechaDelHecho, plan.noAntesDe ?? ''), compartido),
      fechaDelHecho: plan.fechaDelHecho,
      glosa,
      origen: plan.origen,
      lineas,
      deLoRecogido: plan.deLoRecogido,
    });
  }

  private async lineasDe(plan: PartidaPlanificada, armador: ArmadorDeLineas) {
    const armadas = await armador.armar(plan.lineas);
    const lineas = plan.soloSiCambiaDeCuenta ? compensarLineas(armadas) : armadas;
    if (!plan.retenciones) return { lineas, glosa: plan.glosa };
    const cuenta = await this.dependencias.enlaces.cuentaDe('retenciones_a_terceros_por_pagar', null);
    return protegerRetenciones({ lineas, glosa: plan.glosa }, cuenta, plan.retenciones);
  }

  /** Las que corrigen lo que trae la apertura no cuentan: lo recogido no se reclasifica. */
  private async tienePartidaPropia({ origen }: PartidaPlanificada): Promise<boolean> {
    const vigentes = await this.dependencias.origenes.vigentesDe(origen);
    return vigentes.some((partida) => !partida.instantanea().deLoRecogido);
  }

  private async diaAbierto(fecha: string, { dias }: Compartido): Promise<string> {
    const dia = dias.get(fecha) ?? (await this.dependencias.calendario.primerDiaAbierto(fecha));
    dias.set(fecha, dia);
    return dia;
  }
}
