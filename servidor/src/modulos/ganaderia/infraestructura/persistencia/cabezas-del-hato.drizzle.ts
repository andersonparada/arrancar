import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FaltanteDelConteoDto } from '../../aplicacion/dto/conteo.dto.js';
import type { CabezasDelHato } from '../../aplicacion/puertos/cabezas-del-hato.js';
import type { FilaDeCabezas } from '../../dominio/diferencias-de-conteo.js';
import { animales } from './animales.tablas.js';
import { bajas } from './bajas.tablas.js';
import { categoriasDeAnimales, propiedadesDeAnimales, ubicaciones } from './historiales-de-animales.tablas.js';

/**
 * Los animales que estaban en la finca al final de `fecha`, con la categoría, la propiedad y el potrero de ese día. Cada
 * historial cubre el día (`hasta` nulo es vigente y `hasta` incluye su último día); el animal ya tenía alta y su baja
 * vigente, si la tiene, es posterior.
 */
const animalesDeLaFinca = (localidadId: string, fecha: string): SQL => sql`
  from ${animales}
  join ${categoriasDeAnimales} on ${categoriasDeAnimales.animalId} = ${animales.id}
    and ${categoriasDeAnimales.desde} <= ${fecha}::date
    and (${categoriasDeAnimales.hasta} is null or ${categoriasDeAnimales.hasta} >= ${fecha}::date)
  join ${ubicaciones} on ${ubicaciones.animalId} = ${animales.id}
    and ${ubicaciones.localidadId} = ${localidadId}::uuid
    and ${ubicaciones.desde} <= ${fecha}::date
    and (${ubicaciones.hasta} is null or ${ubicaciones.hasta} >= ${fecha}::date)
  join ${propiedadesDeAnimales} on ${propiedadesDeAnimales.animalId} = ${animales.id}
    and ${propiedadesDeAnimales.desde} <= ${fecha}::date
    and (${propiedadesDeAnimales.hasta} is null or ${propiedadesDeAnimales.hasta} >= ${fecha}::date)
  left join ${bajas} on ${bajas.animalId} = ${animales.id} and ${bajas.estado} = 'vigente'
  where ${animales.fechaDeAlta} <= ${fecha}::date and (${bajas.id} is null or ${bajas.fecha} > ${fecha}::date)`;

type FilaAgrupada = {
  especie: FilaDeCabezas['especie'];
  categoria: string;
  propiedad: FilaDeCabezas['propiedad'];
  parcela_id: string | null;
  cabezas: number;
};

type FilaDeAnimal = {
  animal_id: string;
  arete: string | null;
  diio: string | null;
  nombre: string | null;
  especie: FaltanteDelConteoDto['especie'];
  categoria: string;
  propiedad: FaltanteDelConteoDto['propiedad'];
  parcela_id: string | null;
};

/**
 * Las cabezas del hato en una finca al final de un día, leídas de `animales` y sus historiales. La seguridad por empresa
 * y por finca (RLS) limita lo que se ve; en GAN-E1 se le suma la fuente de los lotes sin tocar a quien lo usa.
 */
export class CabezasDelHatoDrizzle implements CabezasDelHato {
  async deLaFinca(localidadId: string, fecha: string): Promise<FilaDeCabezas[]> {
    const { rows } = await transaccionEnCurso().execute<FilaAgrupada>(sql`
      select ${animales.especie} as especie, ${categoriasDeAnimales.categoria} as categoria,
        ${propiedadesDeAnimales.propiedad} as propiedad, ${ubicaciones.parcelaId} as parcela_id,
        count(*)::int as cabezas
      ${animalesDeLaFinca(localidadId, fecha)}
      group by 1, 2, 3, 4`);
    return rows.map((fila) => ({
      especie: fila.especie,
      categoria: fila.categoria,
      propiedad: fila.propiedad,
      parcelaId: fila.parcela_id,
      loteId: null,
      cabezas: fila.cabezas,
    }));
  }

  async animalesDeLaFinca(localidadId: string, fecha: string): Promise<FaltanteDelConteoDto[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeAnimal>(sql`
      select ${animales.id} as animal_id, ${animales.arete} as arete, ${animales.diio} as diio,
        ${animales.nombre} as nombre, ${animales.especie} as especie, ${categoriasDeAnimales.categoria} as categoria,
        ${propiedadesDeAnimales.propiedad} as propiedad, ${ubicaciones.parcelaId} as parcela_id
      ${animalesDeLaFinca(localidadId, fecha)}
      order by ${animales.arete}, ${animales.id}`);
    return rows.map((fila) => ({
      animalId: fila.animal_id,
      arete: fila.arete,
      diio: fila.diio,
      nombre: fila.nombre,
      especie: fila.especie,
      categoria: fila.categoria,
      propiedad: fila.propiedad,
      parcelaId: fila.parcela_id,
    }));
  }
}
