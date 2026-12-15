import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { HembraParaIndicadores } from '../../dominio/indicadores-del-hato.js';

type FilaDeHembra = {
  hembra_id: string;
  especie: HembraParaIndicadores['especie'];
  categoria: string;
  fecha_de_nacimiento: string | null;
  localidad_ids: string[] | null;
  servicios: HembraParaIndicadores['servicios'];
  diagnosticos: HembraParaIndicadores['diagnosticos'];
  partos: HembraParaIndicadores['partos'];
  lactancias: HembraParaIndicadores['lactancias'];
};

/**
 * Las hembras que estuvieron en el hato en algún día del período (también las que ya se vendieron o murieron) con su
 * historia reproductiva hasta el fin del período. Sale de `ganaderia.historia_reproductiva`, una función de la empresa
 * activa: ni la finca ni el estado de hoy cambian el informe de un período pasado. Quien la usa deja las fincas que ve.
 */
export async function hembrasDelPeriodo(periodo: { desde: string; hasta: string }): Promise<HembraParaIndicadores[]> {
  const { rows } = await transaccionEnCurso().execute<FilaDeHembra>(
    sql`select * from ganaderia.historia_reproductiva(${periodo.desde}::date, ${periodo.hasta}::date)`,
  );
  return rows.map((fila) => ({
    id: fila.hembra_id,
    especie: fila.especie,
    categoria: fila.categoria,
    fechaDeNacimiento: fila.fecha_de_nacimiento,
    localidadIds: fila.localidad_ids ?? [],
    servicios: fila.servicios,
    diagnosticos: fila.diagnosticos,
    partos: fila.partos,
    lactancias: fila.lactancias,
  }));
}
