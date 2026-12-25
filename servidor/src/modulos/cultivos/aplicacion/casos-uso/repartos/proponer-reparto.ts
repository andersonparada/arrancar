import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { ultimoDiaDelMes } from '../../../dominio/meses.js';
import { exigirMesDeReparto, fechaContableDelReparto } from '../../../dominio/reglas-de-reparto.js';
import { centesimasATexto } from '../../../dominio/superficie.js';
import type {
  AvisoDeReparto,
  LineaDeRepartoDto,
  PropuestaDeRepartoDto,
  VistaDeRepartos,
} from '../../dto/reparto.dto.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import { avisosDeBase, avisosDeJornalesRepetidos } from './avisos-de-reparto.js';
import { CalculadorDeReparto, type CalculoDeReparto } from './calculador-de-reparto.js';
import type { DependenciasDeRepartos } from './dependencias-de-repartos.js';

/** Las líneas calculadas con el código de cada ciclo, listas para mostrar. */
export function lineasPropuestas({ calculado, codigos }: CalculoDeReparto): LineaDeRepartoDto[] {
  return calculado.lineas.map((linea) => ({
    cicloId: linea.cicloId,
    cicloCodigo: codigos.get(linea.cicloId) ?? '',
    baseCalculada: linea.baseCalculada,
    monto: deCentavos(linea.montoCentavos),
  }));
}

export class ProponerReparto {
  private readonly calculador: CalculadorDeReparto;

  constructor(private readonly dependencias: DependenciasDeRepartos) {
    this.calculador = new CalculadorDeReparto(dependencias);
  }

  /**
   * Calcula, sin guardar nada, cómo se repartiría hoy la bolsa de la localidad en el mes: el saldo, la base elegida por
   * la empresa, lo que recibe cada ciclo y lo que va a gasto por no estar sembrado. Con saldo cero la propuesta va vacía.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si la localidad no existe o el operador no la ve.
   * @throws RepartoInvalido si el mes no es el primer día de un mes o si el reparto de cierre no es de diciembre.
   */
  ejecutar(
    operador: Operador,
    entrada: { localidadId: string; mes: string; deCierre: boolean; vista: VistaDeRepartos },
  ): Promise<PropuestaDeRepartoDto> {
    const { unidadDeTrabajo, referencias, bolsa, reloj } = this.dependencias;
    const { localidadId, mes, deCierre } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      exigirMesDeReparto(mes, deCierre);
      if (!(await referencias.localidadVisible(localidadId))) throw new RecursoNoEncontrado('La localidad');
      const saldo = await bolsa.saldoCentavos(localidadId, ultimoDiaDelMes(mes));
      const fecha = fechaContableDelReparto(ultimoDiaDelMes(mes), await reloj.hoy(operador));
      const propuesta = await this.armar(operador, { localidadId, mes, fecha, deCierre, saldoCentavos: saldo });
      return saldo > 0 ? this.conJornalesRepetidos(operador, propuesta) : propuesta;
    });
  }

  private async conJornalesRepetidos(
    operador: Operador,
    propuesta: PropuestaDeRepartoDto,
  ): Promise<PropuestaDeRepartoDto> {
    const { localidadId, mes } = propuesta;
    const bolsa = { localidadId, hasta: ultimoDiaDelMes(mes) };
    const repetidas = await this.dependencias.jornalesRepetidos.porRepartir(operador, bolsa);
    return { ...propuesta, avisos: [...propuesta.avisos, ...avisosDeJornalesRepetidos(repetidas)] };
  }

  private async armar(
    operador: Operador,
    entrada: { localidadId: string; mes: string; fecha: string; deCierre: boolean; saldoCentavos: number },
  ): Promise<PropuestaDeRepartoDto> {
    const { localidadId, mes, fecha, deCierre, saldoCentavos } = entrada;
    const montoCentavos = Math.max(saldoCentavos, 0);
    const base = { localidadId, mes, fecha, deCierre, saldoDeLaBolsa: deCentavos(montoCentavos) };
    if (deCierre || montoCentavos === 0) return this.sinCalculo({ ...base, montoCentavos });
    const calculo = await this.calculador.calcular(operador, { localidadId, mes, montoCentavos });
    return {
      ...base,
      base: calculo.base,
      monto: deCentavos(montoCentavos),
      superficieUtilM2: centesimasATexto(calculo.superficieUtilCentesimas),
      montoNoAbsorbido: deCentavos(calculo.calculado.montoNoAbsorbidoCentavos),
      lineas: lineasPropuestas(calculo),
      avisos: [...avisosDeBase(calculo.base), ...calculo.avisosDeSuperficie],
    };
  }

  /** El de cierre y el de la bolsa vacía no se calculan: todo va a gasto, o no hay nada que repartir. */
  private sinCalculo(
    entrada: Pick<PropuestaDeRepartoDto, 'localidadId' | 'mes' | 'fecha' | 'deCierre' | 'saldoDeLaBolsa'> & {
      montoCentavos: number;
    },
  ): PropuestaDeRepartoDto {
    const { montoCentavos, ...resto } = entrada;
    const avisos: AvisoDeReparto[] = [];
    return {
      ...resto,
      base: 'manual',
      monto: deCentavos(montoCentavos),
      superficieUtilM2: null,
      montoNoAbsorbido: deCentavos(montoCentavos),
      lineas: [],
      avisos,
    };
  }
}
