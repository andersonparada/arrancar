import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { diaAnterior, ejercicioDe, ultimoDiaDelEjercicio } from '../../../dominio/estados/fechas-de-estados.js';
import { armarInventario } from '../../../dominio/estados/inventario.js';
import type { LibroDeInventariosDto } from '../../dto/estados.dto.js';
import { ArmadorDeEstados } from './armador-de-estados.js';
import { encabezadoDeEstado, type DependenciasDeEstados } from './dependencias-de-estados.js';
import { inventarioADto } from './formato-de-estados.js';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** «1-ene al 30-jun»: del inicio del ejercicio al día anterior a la apertura. */
function rangoDelResultado(fecha: string): string {
  const fin = diaAnterior(fecha);
  return `1-ene al ${Number(fin.slice(8, 10))}-${MESES[Number(fin.slice(5, 7)) - 1]}`;
}

export interface FiltroDelLibroDeInventarios {
  ejercicio: number;
}

export class VerLibroDeInventarios {
  private readonly armador: ArmadorDeEstados;

  constructor(private readonly dependencias: DependenciasDeEstados) {
    this.armador = new ArmadorDeEstados(dependencias.consultas);
  }

  /**
   * El Libro de Inventarios de un ejercicio (C. Com. art. 373): el inventario inicial, cuenta por cuenta, si el
   * ejercicio es el del inicio de la contabilidad (lo que dicen las partidas de apertura), y el balance detallado por
   * cuenta al cierre del ejercicio, con el rótulo del marco y los espacios de firma del representante y del contador.
   */
  ejecutar(operador: Operador, filtro: FiltroDelLibroDeInventarios): Promise<LibroDeInventariosDto> {
    const corte = ultimoDiaDelEjercicio(filtro.ejercicio);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const cuentas = await this.dependencias.consultas.cuentas();
      const saldos = await this.dependencias.consultas.saldosAFecha(corte);
      const separado = await this.armador.separarDelEjercicio({ cuentas, saldos, corte });
      const resultados = {
        ...(await this.armador.resultadosSinCerrar({ cuentas, saldos, corte })),
        sinTrasladarCentavos: separado.sinTrasladarCentavos,
      };
      const inicio = (await this.dependencias.inicios.obtener())?.instantanea();
      const esElDelInicio = inicio !== undefined && ejercicioDe(inicio.fecha) === filtro.ejercicio;
      return {
        ...(await encabezadoDeEstado(this.dependencias, { operador, ejercicio: filtro.ejercicio })),
        fechaDeInicio: inicio?.fecha ?? null,
        inventarioInicial: esElDelInicio ? await this.inventarioInicial(inicio.fecha) : null,
        balanceDetallado: inventarioADto(corte, armarInventario({ cuentas, saldos: separado.saldos, resultados })),
      };
    });
  }

  private async inventarioInicial(fecha: string) {
    const { consultas } = this.dependencias;
    const cuentas = await consultas.cuentas();
    const saldos = await consultas.saldosDeLaApertura();
    const neto = -cuentas
      .filter((c) => c.tipo === 'resultados')
      .reduce((total, c) => total + (saldos.get(c.id) ?? 0), 0);
    // Con la apertura dentro del ejercicio, lo que traen los resultados es del ejercicio en curso; al 1 de enero
    // son del ejercicio anterior (NIIF Pymes 6.3 c).
    const dentroDelEjercicio = !fecha.endsWith('-01-01');
    const resultados = dentroDelEjercicio
      ? { delEjercicioCentavos: neto, deEjerciciosAnterioresCentavos: 0 }
      : { delEjercicioCentavos: 0, deEjerciciosAnterioresCentavos: neto };
    const rotuloDelResultado = `Resultado del ejercicio ${ejercicioDe(fecha)} (${rangoDelResultado(fecha)})`;
    return inventarioADto(fecha, armarInventario({ cuentas, saldos, resultados, rotuloDelResultado }));
  }
}
