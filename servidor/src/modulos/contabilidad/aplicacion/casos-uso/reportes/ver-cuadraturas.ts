import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  cuadrarConElMayor,
  type DiferenciaDeCuadratura,
  type ResultadoDeCuadratura,
} from '../../../dominio/cierre/cuadratura.js';
import type { CuadraturasDto, DiferenciaDeCuadraturaDto } from '../../dto/reporte.dto.js';
import type { SaldosDeUnModulo } from '../../puertos/puertos-de-apertura.js';
import { EnlazadorDeSaldos } from '../cierre/enlazador-de-saldos.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

function diferenciaDto(d: DiferenciaDeCuadratura, etiquetas: ReadonlyMap<string, string>): DiferenciaDeCuadraturaDto {
  return {
    cuentaId: d.cuentaId,
    cuenta: etiquetas.get(d.cuentaId) ?? d.cuentaId,
    modulos: d.modulos,
    roles: d.roles,
    auxiliares: deCentavos(d.auxiliaresCentavos),
    mayor: deCentavos(d.mayorCentavos),
    diferencia: deCentavos(d.diferenciaCentavos),
  };
}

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
    const resultado = cuadrarConElMayor(enlazados, await saldos.saldoAFecha(corte, ids));
    const etiquetas = new Map(
      (await saldos.cuentas()).map((cuenta) => [cuenta.id, `${cuenta.codigo} ${cuenta.nombre}`]),
    );
    return aDto({ corte, resultado, etiquetas, respuestas });
  }
}
