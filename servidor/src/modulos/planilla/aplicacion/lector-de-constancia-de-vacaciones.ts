import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { saldoDeVacaciones } from '../dominio/vacaciones/saldo-a-la-fecha.js';
import { regresoDelGoce } from '../dominio/vacaciones/dias-del-goce.js';
import { aTexto } from '../dominio/calculo/fraccion.js';
import { sumarDias } from '../dominio/periodos-de-planilla.js';
import type { ConstanciaDeVacaciones, GoceParaConstancia, ReciboDelGoce } from './dto/constancia-de-vacaciones.dto.js';
import { entradaDelGoce, type DatosParaLaEntradaDelGoce } from './entrada-del-goce.js';
import type { ConsultasDeConstanciasDeVacaciones } from './puertos/puertos-de-constancia-de-vacaciones.js';
import type { CalendarioDelGoce } from './puertos/puertos-de-vacaciones.js';
import type { ValoradorDelGoce } from './valorador-del-goce.js';

export interface DependenciasDelLectorDeConstancia {
  consultas: Pick<ConsultasDeConstanciasDeVacaciones, 'puesto'>;
  valorador: Pick<ValoradorDelGoce, 'condicion' | 'datos'>;
  calendario: CalendarioDelGoce;
}

export type ConstanciaLeida = Omit<ConstanciaDeVacaciones, 'reimpresionDe' | 'version'>;

/** Completa un goce registrado con su puesto, su día de regreso y lo que le queda pendiente. */
export class LectorDeConstanciaDeVacaciones {
  constructor(private readonly dependencias: DependenciasDelLectorDeConstancia) {}

  async leer(operador: Operador, goce: GoceParaConstancia, recibo: ReciboDelGoce | null): Promise<ConstanciaLeida> {
    const { valorador, consultas } = this.dependencias;
    const { condicionId } = await valorador.condicion(goce);
    const datos = await valorador.datos(operador, goce);
    const saldo = saldoDeVacaciones(entradaDelGoce(datos, goce.primerDia));
    return {
      trabajador: { nombre: goce.nombre, codigo: goce.codigo, puesto: await consultas.puesto(condicionId) },
      primerDia: goce.primerDia,
      ultimoDia: sumarDias(goce.primerDia, goce.diasCalendario - 1),
      regreso: await this.regreso(goce, datos),
      diasCalendario: goce.diasCalendario,
      diasHabiles: goce.diasHabiles,
      saldo: saldo && aTexto(saldo),
      pago: goce.pago,
      planilla: recibo?.planilla ?? null,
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
