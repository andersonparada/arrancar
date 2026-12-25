import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeLaCuotaMinima } from '../../aplicacion/puertos/puertos-de-la-cuota-minima.js';
import type {
  DatosDelMesParaLaCuotaMinima,
  PeriodoAprobado,
  PersonaDelMes,
} from '../../dominio/declaraciones/datos-de-la-cuota-minima.js';

interface PersonaDeLaBase extends Omit<PersonaDelMes, 'salarioCentavos' | 'cuotasCentavos'> {
  salario: string;
  cuotas: string;
}

interface Respuesta {
  personas: PersonaDeLaBase[];
  periodos: PeriodoAprobado[];
}

/** Lee, de la empresa entera, lo que dicen las planillas de un mes (función `security definer` de PL-IGSS-MIN). */
export class ConsultasDeLaCuotaMinimaDrizzle implements ConsultasDeLaCuotaMinima {
  async delMes(mes: string): Promise<DatosDelMesParaLaCuotaMinima> {
    const respuesta = await transaccionEnCurso().execute<{ datos: Respuesta }>(
      sql`select planilla.cuota_minima_del_mes(${mes}::date) as datos`,
    );
    const { personas, periodos } = respuesta.rows[0]!.datos;
    return {
      periodos,
      personas: personas.map(({ salario, cuotas, ...persona }) => ({
        ...persona,
        salarioCentavos: aCentavos(salario),
        cuotasCentavos: aCentavos(cuotas),
      })),
    };
  }
}
