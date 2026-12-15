import { and, eq } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { parcelas } from '../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type { SuperficieUtilDeLaFinca } from '../aplicacion/puertos/repartos.js';
import { ParcelasEnMediador } from './parcelas-en-mediador.js';

const USOS_DE_CULTIVO: readonly string[] = ['cultivo_anual', 'cultivo_permanente'];

/**
 * La superficie útil cultivable de una localidad: lee sus parcelas activas y le pregunta a Parcelas, por el mediador,
 * cómo era cada una en la fecha (uso y superficie útil). Suma solo las que tenían un uso de cultivo (§5.12).
 */
export class SuperficieUtilDeLaFincaEnMediador implements SuperficieUtilDeLaFinca {
  private readonly parcelas = new ParcelasEnMediador();

  async centesimas(operador: Operador, entrada: { localidadId: string; fecha: string }): Promise<number> {
    const { localidadId, fecha } = entrada;
    const filas = await transaccionEnCurso()
      .select({ id: parcelas.id })
      .from(parcelas)
      .where(and(eq(parcelas.localidadId, localidadId), eq(parcelas.activo, true)));
    let total = 0;
    for (const { id } of filas) {
      const parcela = await this.parcelas.enFecha(operador, id, fecha);
      if (parcela.uso !== null && USOS_DE_CULTIVO.includes(parcela.uso)) total += parcela.superficieUtilCentesimas ?? 0;
    }
    return total;
  }
}
