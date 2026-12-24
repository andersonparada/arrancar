import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { corteDeConciliatorias } from '../../../dominio/cierre/conciliatorias.js';
import { cuadrarConElMayor, type ResultadoDeCuadratura } from '../../../dominio/cierre/cuadratura.js';
import type { CuadraturasDto } from '../../dto/reporte.dto.js';
import type { SaldosDeUnModulo } from '../../puertos/puertos-de-apertura.js';
import { conciliado, diferenciaDto } from './cuadraturas-dto.js';
import { EnlazadorDeSaldos } from '../cierre/enlazador-de-saldos.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

function aDto(datos: {
  corte: string;
  resultado: ResultadoDeCuadratura;
  etiquetas: ReadonlyMap<string, string>;
  respuestas: readonly SaldosDeUnModulo[];
}): CuadraturasDto {
  const { corte, resultado, etiquetas, respuestas } = datos;
  return {
    corte,
    cuadra: resultado.diferencias.length === 0,
    comparadas: resultado.comparadas
      .map((comparada) => diferenciaDto(comparada, etiquetas))
      .sort((a, b) => a.cuenta.localeCompare(b.cuenta, 'es', { numeric: true })),
    diferencias: resultado.diferencias.map((diferencia) => diferenciaDto(diferencia, etiquetas)),
    sinEnlace: resultado.sinEnlace.map(({ montoCentavos, ...saldo }) => ({
      ...saldo,
      monto: deCentavos(montoCentavos),
    })),
    conciliado: conciliado(resultado),
    pendientes: respuestas.flatMap(({ modulo, saldos: respuesta }) =>
      respuesta.pendientes.map((mensaje) => ({ modulo: respuesta.nombreDelModulo || modulo, mensaje })),
    ),
  };
}

type Dependencias = Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'saldos' | 'modulos' | 'enlaces'>;

/**
 * Las cuadraturas al vuelo a una fecha de corte: lo que dicen los auxiliares de los módulos contra el mayor acumulado
 * de las cuentas enlazadas, con las diferencias, los saldos sin cuenta enlazada y lo que cada módulo dejó pendiente
 * (`reportes.ver`). Es la misma comparación del cierre mensual (§3.7).
 */
export class VerCuadraturas {
  private readonly enlazador: EnlazadorDeSaldos;

  constructor(private readonly dependencias: Dependencias) {
    this.enlazador = new EnlazadorDeSaldos(dependencias.enlaces);
  }

  ejecutar(operador: Operador, filtro: { corte: string }): Promise<CuadraturasDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.armar(operador, filtro.corte));
  }

  private async armar(operador: Operador, corte: string): Promise<CuadraturasDto> {
    const { saldos, modulos } = this.dependencias;
    const respuestas = await modulos.preguntar(operador, { fecha: corte, proposito: 'cuadratura' });
    const enlazados = await this.enlazador.enlazar(respuestas);
    const ids = [...new Set(enlazados.flatMap(({ cuentaId }) => (cuentaId === null ? [] : [cuentaId])))];
    const mayor = await saldos.saldoAFecha(corte, ids);
    const conciliatorias = await saldos.conciliatorias(corteDeConciliatorias(corte, enlazados));
    const resultado = cuadrarConElMayor(enlazados, mayor, conciliatorias);
    const etiquetas = new Map(
      (await saldos.cuentas()).map((cuenta) => [cuenta.id, `${cuenta.codigo} ${cuenta.nombre}`]),
    );
    return aDto({ corte, resultado, etiquetas, respuestas });
  }
}
