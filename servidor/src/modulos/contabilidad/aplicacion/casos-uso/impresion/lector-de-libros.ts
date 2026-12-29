import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MES_DE_CIERRE } from '../../../dominio/periodo.js';
import { fechasDeClave } from '../../../dominio/cierre/calendario-de-cierre.js';
import { ReporteDemasiadoGrande } from '../../../dominio/reportes/errores-de-reportes.js';
import type { LibroDeInventariosDto } from '../../dto/estados.dto.js';
import type { MayorDeCuentaDto, PartidaDelDiarioDto } from '../../dto/reporte.dto.js';
import type {
  ConfiguracionDeImpresionDeEstados,
  ConsultasDelDiarioPorMeses,
  LectorDeLibros,
} from '../../puertos/puertos-de-impresion.js';
import type { VerBalanceGeneral } from '../estados/ver-balance-general.js';
import type { VerCambiosEnElPatrimonio } from '../estados/ver-cambios-en-el-patrimonio.js';
import type { VerEstadoDeResultados } from '../estados/ver-estado-de-resultados.js';
import type { VerFlujoDeEfectivo } from '../estados/ver-flujo-de-efectivo.js';
import type { VerLibroDeInventarios } from '../estados/ver-libro-de-inventarios.js';
import type { VerMayor } from '../reportes/ver-mayor.js';
import type { EstadosParaImprimir } from './documento-de-estados.js';

/** Las cuentas del Mayor que se piden de una vez; cada tanda ya está acotada por el tope de líneas del reporte. */
const CUENTAS_POR_TANDA = 50;

/** Cuántas partidas admite un Diario impreso: más allá se imprime por tramos de meses. */
export const TOPE_DE_PARTIDAS_DEL_DIARIO = 20_000;

export interface CasosDeUsoDeLectura {
  diario: ConsultasDelDiarioPorMeses;
  mayor: VerMayor;
  inventarios: VerLibroDeInventarios;
  balance: VerBalanceGeneral;
  resultados: VerEstadoDeResultados;
  flujo: VerFlujoDeEfectivo;
  patrimonio: VerCambiosEnElPatrimonio;
  preferencias: ConfiguracionDeImpresionDeEstados;
}

interface RangoDeMeses {
  ejercicio: number;
  desdeMes: number;
  hastaMes: number;
}

/** Las fechas de un rango de meses: del primer día del primero al último del último (el 13 es el 31 de diciembre). */
export function fechasDelRango({ ejercicio, desdeMes, hastaMes }: RangoDeMeses): { desde: string; hasta: string } {
  return {
    desde: fechasDeClave({ ejercicio, mes: desdeMes }).desde,
    hasta: fechasDeClave({ ejercicio, mes: hastaMes }).hasta,
  };
}

/**
 * Lee lo que imprime cada libro con los mismos reportes y estados que ven las pantallas, sin tocar sus reglas. El Mayor
 * se pide por período (`porPeriodo`): el 13 no se mezcla con diciembre; el patrimonio se corta en el último mes.
 */
export class LectorDeLibrosDeLaContabilidad implements LectorDeLibros {
  constructor(private readonly casos: CasosDeUsoDeLectura) {}

  async diario(_operador: Operador, datos: RangoDeMeses): Promise<PartidaDelDiarioDto[]> {
    const partidas = await this.casos.diario.partidas({ ...datos, tope: TOPE_DE_PARTIDAS_DEL_DIARIO });
    if (partidas.length > TOPE_DE_PARTIDAS_DEL_DIARIO) throw new ReporteDemasiadoGrande(TOPE_DE_PARTIDAS_DEL_DIARIO);
    return partidas;
  }

  async mayor(operador: Operador, datos: RangoDeMeses): Promise<MayorDeCuentaDto[]> {
    const rango = {
      ...fechasDelRango(datos),
      porPeriodo: { desdeEsCierre: datos.desdeMes === MES_DE_CIERRE, hastaEsCierre: datos.hastaMes === MES_DE_CIERRE },
    };
    const cuentas: MayorDeCuentaDto[] = [];
    for (let pagina = 1; ; pagina++) {
      const tanda = await this.casos.mayor.ejecutar(operador, { ...rango, pagina, tamano: CUENTAS_POR_TANDA });
      cuentas.push(...tanda.cuentas);
      if (cuentas.length >= tanda.total || tanda.cuentas.length === 0) return cuentas;
    }
  }

  inventarios(operador: Operador, ejercicio: number): Promise<LibroDeInventariosDto> {
    return this.casos.inventarios.ejecutar(operador, { ejercicio });
  }

  async estados(operador: Operador, datos: RangoDeMeses): Promise<EstadosParaImprimir> {
    const rango = fechasDelRango(datos);
    return {
      balance: await this.casos.balance.ejecutar(operador, { corte: rango.hasta }),
      resultados: await this.casos.resultados.ejecutar(operador, rango),
      flujo: await this.casos.flujo.ejecutar(operador, rango),
      patrimonio: await this.casos.patrimonio.ejecutar(operador, { ejercicio: datos.ejercicio, hasta: rango.hasta }),
      omitirRubrosEnCero: await this.casos.preferencias.omitirRubrosEnCero(operador),
    };
  }
}
