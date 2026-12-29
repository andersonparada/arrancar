import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ejercicioDe, mismaFechaDelAnioAnterior } from '../../../dominio/estados/fechas-de-estados.js';
import { unirSecciones } from '../../../dominio/estados/comparativo.js';
import type { BalanceGeneralDto } from '../../dto/estados.dto.js';
import { ArmadorDeEstados } from './armador-de-estados.js';
import { encabezadoDeEstado, type DependenciasDeEstados } from './dependencias-de-estados.js';
import { parDeImportes, seccionComparativaADto } from './formato-de-estados.js';
import { notasDelBalance } from './notas-del-balance.js';
import { renglonesDelBalance } from './renglones-de-estado.js';

export interface FiltroDelBalanceGeneral {
  /** La fecha de corte; el comparativo es la misma fecha del año anterior. */
  corte: string;
}

export class VerBalanceGeneral {
  private readonly armador: ArmadorDeEstados;

  constructor(private readonly dependencias: DependenciasDeEstados) {
    this.armador = new ArmadorDeEstados(dependencias.consultas);
  }

  /**
   * El balance general (estado de situación financiera) al corte, por rubro y corriente o no corriente, con el
   * comparativo del año anterior, el rótulo del marco y los espacios de firma. Mientras el cierre anual no lleve el
   * resultado al patrimonio, el balance lo muestra en «Resultado del ejercicio» y «Resultados acumulados».
   */
  ejecutar(operador: Operador, filtro: FiltroDelBalanceGeneral): Promise<BalanceGeneralDto> {
    const { corte } = filtro;
    const corteAnterior = mismaFechaDelAnioAnterior(corte);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const cuentas = await this.dependencias.consultas.cuentas();
      const actual = await this.armador.balanceAl(corte, cuentas);
      const anterior = await this.armador.balanceAl(corteAnterior, cuentas);
      const encabezado = await encabezadoDeEstado(this.dependencias, { operador, ejercicio: ejercicioDe(corte) });
      const partes = {
        secciones: unirSecciones(actual.secciones, anterior.secciones, true).map(seccionComparativaADto),
        totalActivo: parDeImportes(actual.totalActivoCentavos, anterior.totalActivoCentavos),
        totalPasivo: parDeImportes(actual.totalPasivoCentavos, anterior.totalPasivoCentavos),
        totalPatrimonio: parDeImportes(actual.totalPatrimonioCentavos, anterior.totalPatrimonioCentavos),
      };
      return {
        ...encabezado,
        corte,
        corteAnterior,
        ...partes,
        renglones: renglonesDelBalance(partes),
        cuadra: actual.cuadra && anterior.cuadra,
        notas: notasDelBalance(actual),
      };
    });
  }
}
