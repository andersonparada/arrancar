import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FaltanteDelConteoDto } from '../../aplicacion/dto/conteo.dto.js';
import type { CabezasDelHato } from '../../aplicacion/puertos/cabezas-del-hato.js';
import type { FilaDeCabezas } from '../../dominio/diferencias-de-conteo.js';

/**
 * Los animales que estaban en la finca al final de `fecha`, con la categoría, la propiedad y el potrero de ese día. Sale
 * de la función `ganaderia.animales_del_hato` (`security definer`, limitada a la empresa activa): la foto no cambia según
 * las fincas que vea quien cierra el conteo, aunque el animal ya esté hoy en otra finca. Quien llama debe haber visto la
 * finca con su propia seguridad (el conteo que la trae).
 */
const animalesDeLaFinca = (localidadId: string, fecha: string): SQL =>
  sql`from ganaderia.animales_del_hato(${localidadId}::uuid, ${fecha}::date) as h`;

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
 * Las cabezas del hato en una finca al final de un día, leídas de `animales` y sus historiales por una función de la
 * empresa activa (no por la RLS de la finca de hoy); en GAN-E1 se le suma la fuente de los lotes sin tocar a quien lo usa.
 */
export class CabezasDelHatoDrizzle implements CabezasDelHato {
  async deLaFinca(localidadId: string, fecha: string): Promise<FilaDeCabezas[]> {
    const { rows } = await transaccionEnCurso().execute<FilaAgrupada>(sql`
      select h.especie, h.categoria, h.propiedad, h.parcela_id, count(*)::int as cabezas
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
      select h.animal_id, h.arete, h.diio, h.nombre, h.especie, h.categoria, h.propiedad, h.parcela_id
      ${animalesDeLaFinca(localidadId, fecha)}
      order by h.arete, h.animal_id`);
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
