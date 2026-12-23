import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { diasDelMes, diasEnElMes, ultimoDiaDelMes } from '../../../dominio/meses.js';
import {
  repartirBolsa,
  type BaseDeReparto,
  type CicloParaReparto,
  type RepartoCalculado,
} from '../../../dominio/reparto-de-bolsa.js';
import { textoACentesimas } from '../../../dominio/superficie.js';
import type { AvisoDeReparto } from '../../dto/reparto.dto.js';
import type { CicloEnMarcha } from '../../puertos/repartos.js';
import type { DependenciasDeRepartos } from './dependencias-de-repartos.js';

/** Lo que sale de calcular el reparto de un mes: la base, la superficie útil y lo que le toca a cada ciclo. */
export interface CalculoDeReparto {
  base: Exclude<BaseDeReparto, 'manual'>;
  superficieUtilCentesimas: number;
  avisosDeSuperficie: AvisoDeReparto[];
  calculado: RepartoCalculado;
  /** El código de cada ciclo en marcha, para mostrarlo. */
  codigos: Map<string, string>;
}

type Piezas = Pick<DependenciasDeRepartos, 'ciclosParaRepartir' | 'superficie' | 'configuracion'>;

/** Un ciclo en marcha, con los días que estuvo vivo en el mes y sus áreas en centésimas de m². */
function paraRepartir(ciclo: CicloEnMarcha, mes: string): CicloParaReparto {
  return {
    cicloId: ciclo.cicloId,
    asociadoACicloId: ciclo.asociadoACicloId,
    dias: diasEnElMes(mes, { desde: ciclo.fechaDeSiembra, hasta: null }),
    parcelas: ciclo.parcelas.map((parcela) => ({
      parcelaId: parcela.parcelaId,
      areaCentesimas: textoACentesimas(parcela.areaSembradaM2),
      factorCentesimas: textoACentesimas(parcela.factorDeOcupacion),
    })),
  };
}

/** Calcula cómo se repartiría un monto de la bolsa entre los ciclos en marcha de la localidad (§5.12). */
export class CalculadorDeReparto {
  constructor(private readonly piezas: Piezas) {}

  async calcular(
    operador: Operador,
    entrada: { localidadId: string; mes: string; montoCentavos: number },
  ): Promise<CalculoDeReparto> {
    const { localidadId, mes, montoCentavos } = entrada;
    const [base, enMarcha, superficie] = await Promise.all([
      this.piezas.configuracion.base(operador),
      this.piezas.ciclosParaRepartir.enMarcha(localidadId, mes),
      this.piezas.superficie.consultar(operador, { localidadId, fecha: ultimoDiaDelMes(mes) }),
    ]);
    const { centesimas: superficieUtilCentesimas, avisos: avisosDeSuperficie } = superficie;
    const calculado = repartirBolsa({
      montoCentavos,
      base,
      superficieUtilCentesimas,
      diasDelMes: diasDelMes(mes),
      ciclos: enMarcha.map((ciclo) => paraRepartir(ciclo, mes)),
    });
    const codigos = new Map(enMarcha.map((ciclo) => [ciclo.cicloId, ciclo.codigo]));
    return { base, superficieUtilCentesimas, avisosDeSuperficie, calculado, codigos };
  }
}
