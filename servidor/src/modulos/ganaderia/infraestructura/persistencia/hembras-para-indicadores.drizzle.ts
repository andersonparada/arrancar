import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { HembraParaIndicadores } from '../../dominio/indicadores-del-hato.js';

type FilaDeHembra = {
  hembra_id: string;
  especie: HembraParaIndicadores['especie'];
  categoria: string;
  proposito: HembraParaIndicadores['proposito'];
  propiedad: HembraParaIndicadores['propiedad'];
  fecha_de_nacimiento: string | null;
  tramos: HembraParaIndicadores['tramos'];
  localidad_al_cierre: string | null;
  servicios: HembraParaIndicadores['servicios'];
  diagnosticos: HembraParaIndicadores['diagnosticos'];
  partos: HembraParaIndicadores['partos'];
  lactancias: HembraParaIndicadores['lactancias'];
};

/**
 * Las hembras que estuvieron en el hato en algún día del período (también las que ya se vendieron o murieron) con toda su
 * historia reproductiva hasta el fin del período (sin las de engorde, descarte, trabajo ni pastaje). Sale de `ganaderia.historia_reproductiva`, una función de la empresa
 * activa: ni la finca ni el estado de hoy cambian el informe de un período pasado. Cada dato trae su finca (los días por tramo, los eventos por la finca de ese día); quien la usa deja las fincas que ve.
 */
export async function hembrasDelPeriodo(periodo: { desde: string; hasta: string }): Promise<HembraParaIndicadores[]> {
  const { rows } = await transaccionEnCurso().execute<FilaDeHembra>(
    sql`select * from ganaderia.historia_reproductiva(${periodo.desde}::date, ${periodo.hasta}::date)`,
  );
  return rows.map((fila) => ({
    id: fila.hembra_id,
    especie: fila.especie,
    categoria: fila.categoria,
    proposito: fila.proposito,
    propiedad: fila.propiedad,
    fechaDeNacimiento: fila.fecha_de_nacimiento,
    tramos: fila.tramos,
    localidadAlCierre: fila.localidad_al_cierre,
    servicios: fila.servicios,
    diagnosticos: fila.diagnosticos,
    partos: fila.partos,
    lactancias: fila.lactancias,
  }));
}
