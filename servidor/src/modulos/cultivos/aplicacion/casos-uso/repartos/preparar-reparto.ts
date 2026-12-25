import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { RepartoInvalido, RepartoRepetido } from '../../../dominio/errores-de-repartos.js';
import { fechaDeAsignacion, type FechaDeAsignacion } from '../../../dominio/fecha-de-asignacion.js';
import { ultimoDiaDelMes } from '../../../dominio/meses.js';
import type { DatosDeReparto } from '../../../dominio/reparto.js';
import {
  exigirMesDeReparto,
  exigirMesYaEmpezado,
  fechaContableDelReparto,
  montoARepartir,
} from '../../../dominio/reglas-de-reparto.js';
import type { AvisoDeReparto, SolicitudDeReparto } from '../../dto/reparto.dto.js';
import { cicloAbiertoParaLabores } from '../labores/dependencias-de-labores.js';
import { avisosDeJornalesRepetidos, avisosDeRegistro } from './avisos-de-reparto.js';
import { CalculadorDeReparto, type CalculoDeReparto } from './calculador-de-reparto.js';
import type { DependenciasDeRepartos } from './dependencias-de-repartos.js';

/** Lo que sale de revisar una solicitud: los datos del reparto, sus ciclos bloqueados y lo que hay que avisar. */
export interface RepartoPreparado {
  datos: DatosDeReparto;
  ciclos: Ciclo[];
  avisos: AvisoDeReparto[];
  /** Lo que se había calculado cuando el usuario corrigió las líneas a mano; nulo si confirmó lo propuesto. */
  calculoOriginal: CalculoDeReparto | null;
}

type Piezas = Pick<
  DependenciasDeRepartos,
  | 'bolsa'
  | 'ciclos'
  | 'ciclosParaRepartir'
  | 'configuracion'
  | 'fechas'
  | 'jornalesRepetidos'
  | 'referencias'
  | 'repositorio'
  | 'reloj'
  | 'superficie'
>;

type Decision = Pick<DatosDeReparto, 'base' | 'superficieUtilCentesimas' | 'lineas' | 'montoNoAbsorbidoCentavos'> & {
  calculoOriginal: CalculoDeReparto | null;
  avisosDeSuperficie: AvisoDeReparto[];
};

/** Revisa que se pueda repartir lo pedido y arma los datos: monto, líneas, fecha y ciclos (§5.12). */
export class PreparadorDeReparto {
  private readonly calculador: CalculadorDeReparto;

  constructor(private readonly piezas: Piezas) {
    this.calculador = new CalculadorDeReparto(piezas);
  }

  /**
   * Orden: destino (localidad y rubro), candado de la bolsa, mes, repetido, fecha, monto (contra el saldo), líneas y
   * ciclos abiertos de la localidad. Todo dentro de la unidad de trabajo del caso de uso.
   * @throws RecursoNoEncontrado si la localidad, el rubro o un ciclo no existen o el operador no los ve.
   * @throws RepartoInvalido, RepartoDeMesFuturo, RepartoRepetido o BolsaSinSaldo si no se puede repartir eso.
   * @throws LaborDeCicloCerrado si un ciclo de las líneas está cerrado o anulado.
   */
  async preparar(operador: Operador, solicitud: SolicitudDeReparto): Promise<RepartoPreparado> {
    const { localidadId, mes, deCierre, rubroId } = solicitud;
    exigirMesDeReparto(mes, deCierre);
    await this.exigirDestino({ localidadId, rubroId });
    await this.piezas.bolsa.bloquear(localidadId);
    exigirMesYaEmpezado(mes, await this.piezas.reloj.hoy(operador));
    await this.exigirNoRepetido({ localidadId, mes, deCierre });
    const fecha = await this.fecha(operador, mes);
    const montoCentavos = await this.monto(solicitud);
    const decision = await this.decidir(operador, { solicitud, montoCentavos });
    const ids = decision.lineas.map((linea) => linea.cicloId);
    const ciclos = await this.ciclosAbiertos(localidadId, ids);
    const { calculoOriginal, avisosDeSuperficie, ...resto } = decision;
    const datos = { localidadId, mes, fecha: fecha.fecha, deCierre, rubroId, montoCentavos, ...resto };
    const porRevisar = [...avisosDeSuperficie, ...(await this.repetidas(operador, solicitud))];
    return {
      datos,
      ciclos,
      calculoOriginal,
      avisos: avisosDelPreparado({ base: datos.base, fecha, manual: calculoOriginal !== null }, porRevisar),
    };
  }

  private async repetidas(operador: Operador, { localidadId, mes }: SolicitudDeReparto): Promise<AvisoDeReparto[]> {
    const bolsa = { localidadId, hasta: ultimoDiaDelMes(mes) };
    return avisosDeJornalesRepetidos(await this.piezas.jornalesRepetidos.porRepartir(operador, bolsa));
  }

  private async exigirDestino(destino: { localidadId: string; rubroId: string }): Promise<void> {
    const { referencias } = this.piezas;
    if (!(await referencias.localidadVisible(destino.localidadId))) throw new RecursoNoEncontrado('La localidad');
    if (!(await referencias.rubroActivo(destino.rubroId))) throw new RecursoNoEncontrado('El rubro');
  }

  private async exigirNoRepetido(filtro: { localidadId: string; mes: string; deCierre: boolean }): Promise<void> {
    if (await this.piezas.repositorio.existeVigente(filtro)) throw new RepartoRepetido();
  }

  /** El último día del mes (sin pasar de hoy), movido al primer día abierto si su período ya cerró. */
  private async fecha(operador: Operador, mes: string): Promise<FechaDeAsignacion> {
    const hoy = await this.piezas.reloj.hoy(operador);
    const fecha = fechaContableDelReparto(ultimoDiaDelMes(mes), hoy);
    const abierto = await this.piezas.fechas.primerDiaAbierto(operador, fecha);
    return fechaDeAsignacion({ fechaDelOrigen: fecha, cierreDelCiclo: null, primerDiaAbierto: abierto });
  }

  private async monto({ localidadId, mes, monto, deCierre }: SolicitudDeReparto): Promise<number> {
    const saldoCentavos = await this.piezas.bolsa.saldoCentavos(localidadId, ultimoDiaDelMes(mes));
    return montoARepartir({ saldoCentavos, pedidoCentavos: monto === null ? null : aCentavos(monto), deCierre });
  }

  /** El de cierre lo manda todo a gasto; con líneas escritas el reparto es manual; si no, el calculado. */
  private async decidir(
    operador: Operador,
    entrada: { solicitud: SolicitudDeReparto; montoCentavos: number },
  ): Promise<Decision> {
    const { solicitud, montoCentavos } = entrada;
    if (solicitud.deCierre)
      return {
        base: 'manual',
        superficieUtilCentesimas: null,
        lineas: [],
        montoNoAbsorbidoCentavos: montoCentavos,
        calculoOriginal: null,
        avisosDeSuperficie: [],
      };
    const { localidadId, mes } = solicitud;
    const calculo = await this.calculador.calcular(operador, { localidadId, mes, montoCentavos });
    if (solicitud.lineas === null) return deLoCalculado(calculo);
    return deLoEscrito({ calculo, escritas: solicitud.lineas, montoCentavos });
  }

  /** Cada ciclo, abierto y bloqueado en orden de id (sin abrazos mortales), y de la localidad del reparto. */
  private async ciclosAbiertos(localidadId: string, ids: string[]): Promise<Ciclo[]> {
    const ciclos: Ciclo[] = [];
    for (const id of [...ids].sort()) {
      const ciclo = await cicloAbiertoParaLabores(this.piezas.ciclos, id);
      if (ciclo.instantanea().localidadId !== localidadId)
        throw new RepartoInvalido('Un ciclo del reparto es de otra localidad.');
      ciclos.push(ciclo);
    }
    return ciclos;
  }
}

/** Los de la confirmación y, después, lo que hay que revisar de las medidas y de la bolsa. */
function avisosDelPreparado(
  registro: Parameters<typeof avisosDeRegistro>[0],
  porRevisar: AvisoDeReparto[],
): AvisoDeReparto[] {
  return [...avisosDeRegistro(registro), ...porRevisar];
}

function deLoCalculado(calculo: CalculoDeReparto): Decision {
  return {
    base: calculo.base,
    superficieUtilCentesimas: calculo.superficieUtilCentesimas,
    lineas: calculo.calculado.lineas,
    montoNoAbsorbidoCentavos: calculo.calculado.montoNoAbsorbidoCentavos,
    calculoOriginal: null,
    avisosDeSuperficie: calculo.avisosDeSuperficie,
  };
}

/** Lo que escribió el usuario manda; la base calculada de cada ciclo sale del cálculo (cero si no entraba). */
function deLoEscrito(entrada: {
  calculo: CalculoDeReparto;
  escritas: Array<{ cicloId: string; monto: string }>;
  montoCentavos: number;
}): Decision {
  const { calculo, escritas, montoCentavos } = entrada;
  const bases = new Map(calculo.calculado.lineas.map((linea) => [linea.cicloId, linea.baseCalculada]));
  const lineas = escritas.map((linea) => ({
    cicloId: linea.cicloId,
    baseCalculada: bases.get(linea.cicloId) ?? '0.0000',
    montoCentavos: aCentavos(linea.monto),
  }));
  const repartido = lineas.reduce((suma, linea) => suma + linea.montoCentavos, 0);
  return {
    base: 'manual',
    superficieUtilCentesimas: calculo.superficieUtilCentesimas,
    lineas,
    montoNoAbsorbidoCentavos: montoCentavos - repartido,
    calculoOriginal: calculo,
    avisosDeSuperficie: calculo.avisosDeSuperficie,
  };
}
