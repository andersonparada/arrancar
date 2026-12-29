import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import {
  problemasDeLosEnlaces,
  type CuentaEnlazada,
  type EnlacesDelCierre,
} from '../../../dominio/cierre/enlaces-del-cierre.js';
import type { SaldosDelEjercicio } from '../../../dominio/cierre/calculo-del-cierre.js';
import { faltantesDelEjercicio } from '../../../dominio/cierre/faltantes-del-ejercicio.js';
import type { CuentaDeEstado } from '../../../dominio/estados/estado.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import type { DependenciasDeEjercicios } from './dependencias-de-ejercicios.js';

export interface EnlacesLeidos {
  cuentas: CuentaDeEstado[];
  enlaces: EnlacesDelCierre;
  isrSobreIntereses: string | null;
}

/** Reúne de la base lo que dice si el año se puede cerrar y los saldos con que se cierra. */
export class LectorDelEjercicio {
  constructor(private readonly dependencias: DependenciasDeEjercicios) {}

  async enlaces(): Promise<EnlacesLeidos> {
    const cuentas = await this.dependencias.estados.cuentas();
    const porId = new Map(cuentas.map((cuenta) => [cuenta.id, cuenta]));
    const de = async (rol: RolDeCuenta): Promise<CuentaEnlazada | null> => {
      const id = await this.dependencias.enlaces.cuentaDe(rol, null);
      return (id && porId.get(id)) || null;
    };
    const enlaces: EnlacesDelCierre = {
      resultadoDelEjercicio: await de('resultado_del_ejercicio'),
      resultadosAcumulados: await de('resultados_acumulados'),
      ajustes: await de('ajustes_de_ejercicios_anteriores'),
      capital: await de('capital_del_propietario'),
      retiros: await de('retiros_del_propietario'),
    };
    return {
      cuentas,
      enlaces,
      isrSobreIntereses: await this.dependencias.enlaces.cuentaDe('isr_sobre_intereses', null),
    };
  }

  async faltantes(
    operador: Operador,
    datos: { ejercicio: number; inicio: InicioContable; enlaces: EnlacesDelCierre },
  ): Promise<ErrorEsperado[]> {
    const { reloj, periodos, delEjercicio } = this.dependencias;
    const { ejercicio, inicio, enlaces } = datos;
    return faltantesDelEjercicio({
      ejercicio,
      fechaDeInicio: inicio.fecha,
      hoy: await reloj.hoy(operador),
      periodos: await periodos.listar(),
      aperturaArmada: inicio.tieneLaAperturaArmada,
      partidasDelCierreSinContabilizar: await delEjercicio.partidasDelCierreSinContabilizar(ejercicio),
      problemasDeEnlaces: problemasDeLosEnlaces(enlaces),
    });
  }

  /** Sin contar una partida de cierre que ya hubiera sin constancia: el cierre la reemplaza. */
  async saldos(ejercicio: number): Promise<SaldosDelEjercicio> {
    const { estados, delEjercicio } = this.dependencias;
    const rango = { desde: `${ejercicio}-01-01`, hasta: `${ejercicio}-12-31` };
    const al31 = await estados.saldosAFecha(rango.hasta);
    for (const [id, valor] of await delEjercicio.saldosDeLosCierres(ejercicio)) al31.set(id, al31.get(id)! - valor);
    return {
      al31,
      delAnio: await estados.movimientosDelRango(rango, { incluirCierre: false, incluirApertura: true }),
      trasladosPosteriores: await delEjercicio.trasladosPosterioresA(rango.hasta),
      aperturaDelAnio: await estados.saldosLlevadosAlResultado(rango, { conCierre: false }),
    };
  }
}
