import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { saldoDeVacaciones } from '../dominio/vacaciones/saldo-a-la-fecha.js';
import { regresoDelGoce } from '../dominio/vacaciones/dias-del-goce.js';
import { aTexto } from '../dominio/calculo/fraccion.js';
import { sumarDias } from '../dominio/periodos-de-planilla.js';
import type {
  ConstanciaDeVacaciones,
  GoceParaConstancia,
  HojaDelGoce,
  ReciboDelGoce,
} from './dto/constancia-de-vacaciones.dto.js';
import { entradaDelGoce, type DatosParaLaEntradaDelGoce } from './entrada-del-goce.js';
import type { ConsultasDeConstanciasDeVacaciones } from './puertos/puertos-de-constancia-de-vacaciones.js';
import type { CalendarioDelGoce } from './puertos/puertos-de-vacaciones.js';
import type { ValoradorDelGoce } from './valorador-del-goce.js';

export interface DependenciasDelLectorDeConstancia {
  consultas: Pick<ConsultasDeConstanciasDeVacaciones, 'goce' | 'puesto' | 'guardarHoja'>;
  valorador: Pick<ValoradorDelGoce, 'condicion' | 'datos'>;
  calendario: CalendarioDelGoce;
}

export type ConstanciaLeida = Omit<ConstanciaDeVacaciones, 'reimpresionDe' | 'version'>;

/** Completa un goce registrado con su puesto, su día de regreso y lo que le queda pendiente. */
export class LectorDeConstanciaDeVacaciones {
  constructor(private readonly dependencias: DependenciasDelLectorDeConstancia) {}

  async leer(operador: Operador, goce: GoceParaConstancia, recibo: ReciboDelGoce | null): Promise<ConstanciaLeida> {
    const hoja = goce.hoja ?? (await this.calcular(operador, goce));
    return {
      trabajador: { nombre: goce.nombre, codigo: goce.codigo, puesto: hoja.puesto },
      primerDia: goce.primerDia,
      ultimoDia: sumarDias(goce.primerDia, goce.diasCalendario - 1),
      regreso: hoja.regreso,
      diasCalendario: goce.diasCalendario,
      diasHabiles: goce.diasHabiles,
      saldo: hoja.saldo,
      pago: goce.pago,
      planilla: recibo?.planilla ?? null,
    };
  }

  /**
   * Guarda lo que la constancia del goce recién registrado dirá siempre. El regreso es el que se mostró al registrarlo,
   * que ya cuenta si la persona no trabaja los sábados.
   */
  async congelar(operador: Operador, { novedadId, regreso }: { novedadId: string; regreso: string }): Promise<void> {
    const { consultas } = this.dependencias;
    const goce = await consultas.goce(novedadId);
    if (!goce) throw new Error('El goce recién registrado no se pudo leer.');
    await consultas.guardarHoja(novedadId, { ...(await this.calcular(operador, goce)), regreso });
  }

  private async calcular(operador: Operador, goce: GoceParaConstancia): Promise<HojaDelGoce> {
    const { valorador, consultas } = this.dependencias;
    const { condicionId } = await valorador.condicion(goce);
    const datos = await valorador.datos(operador, goce);
    const saldo = saldoDeVacaciones(entradaDelGoce(datos, goce.primerDia));
    return {
      puesto: await consultas.puesto(condicionId),
      regreso: await this.regreso(goce, datos),
      saldo: saldo && aTexto(saldo),
    };
  }

  private async regreso(goce: GoceParaConstancia, { politica }: DatosParaLaEntradaDelGoce): Promise<string> {
    const { trabajadorId, primerDia, diasCalendario } = goce;
    const rango = { desde: primerDia, hasta: sumarDias(primerDia, diasCalendario + DIAS_PARA_REGRESAR) };
    const suyo = await this.dependencias.calendario.de(trabajadorId, rango);
    const ultimoDia = sumarDias(primerDia, diasCalendario - 1);
    if (!suyo) return sumarDias(ultimoDia, 1);
    return regresoDelGoce(
      {
        primerDia,
        diasHabiles: Number(goce.diasHabiles),
        fechaAncla: suyo.fechaAncla,
        diasDeLaSemana: politica.divisorDelSeptimo ?? 6,
        asuetos: suyo.asuetos,
      },
      diasCalendario,
    );
  }
}

/** Margen de calendario para hallar el primer día de trabajo (fin de año tiene varios asuetos seguidos). */
const DIAS_PARA_REGRESAR = 15;
