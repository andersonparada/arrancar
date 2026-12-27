import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FaltanteDelConteoDto } from '../../aplicacion/dto/conteo.dto.js';
import type { CabezasDelHato } from '../../aplicacion/puertos/cabezas-del-hato.js';
import type { CabezasDeLotes } from '../../aplicacion/puertos/cabezas-de-lotes.js';
import { CabezasDeLotesDrizzle } from './cabezas-de-lotes.drizzle.js';
import { corteDeLote, filaDeLote, movimientoDeLote } from './lotes-en-el-hato.js';
import type { CabezasDePotrero, CorteDeCabezas, MovimientoDeCabezas } from '../../dominio/cabezas-del-hato.js';
import type { FilaDeCabezas } from '../../dominio/diferencias-de-conteo.js';
import type { CorteDeExistencias } from '../../dominio/existencias-del-hato.js';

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

type FilaDeExistenciasSql = {
  localidad_id: string;
  especie: string;
  categoria: string;
  proposito: string;
  propiedad: string;
  porcentaje_propio: string | null;
  cabezas: number;
};

type FilaDeMovimientoSql = Omit<FilaDeExistenciasSql, 'proposito' | 'porcentaje_propio'> & {
  tipo: string;
  fecha: string;
  causa: string | null;
};

type FilaDePotreroSql = {
  localidad_id: string;
  parcela_id: string;
  especie: string;
  categoria: string;
  cabezas: number;
  peso_kg: string | null;
};

/**
 * Las cabezas del hato en una finca al final de un día: los animales, leídos de `animales` y sus historiales por una
 * función de la empresa activa (no por la RLS de la finca de hoy), más las cabezas de los lotes por cabezas (solo de las
 * fincas que el operador ve). La carga por potrero no suma lotes: no tienen potrero.
 */
export class CabezasDelHatoDrizzle implements CabezasDelHato {
  constructor(private readonly lotes: CabezasDeLotes = new CabezasDeLotesDrizzle()) {}

  async deLaFinca(localidadId: string, fecha: string): Promise<FilaDeCabezas[]> {
    const { rows } = await transaccionEnCurso().execute<FilaAgrupada>(sql`
      select h.especie, h.categoria, h.propiedad, h.parcela_id, count(*)::int as cabezas
      ${animalesDeLaFinca(localidadId, fecha)}
      group by 1, 2, 3, 4`);
    const deAnimales = rows.map((fila) => ({
      especie: fila.especie,
      categoria: fila.categoria,
      propiedad: fila.propiedad,
      parcelaId: fila.parcela_id,
      loteId: null,
      cabezas: fila.cabezas,
    }));
    const deLotes = (await this.lotes.existenciasEn(fecha)).filter((fila) => fila.localidadId === localidadId);
    return [...deAnimales, ...deLotes.map(filaDeLote)];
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

  async existenciasEn(fecha: string): Promise<CorteDeExistencias[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeExistenciasSql>(sql`
      select localidad_id, especie, categoria, proposito, propiedad, porcentaje_propio, sum(cabezas)::int as cabezas
        from ganaderia.hato_en_fecha(${fecha}::date)
       group by 1, 2, 3, 4, 5, 6`);
    const deAnimales = rows.map((fila) => ({
      localidadId: fila.localidad_id,
      especie: fila.especie as CorteDeExistencias['especie'],
      categoria: fila.categoria,
      proposito: fila.proposito as CorteDeExistencias['proposito'],
      propiedad: fila.propiedad as CorteDeExistencias['propiedad'],
      porcentajePropio: fila.porcentaje_propio,
      cabezas: fila.cabezas,
    }));
    return [...deAnimales, ...(await this.lotes.existenciasEn(fecha)).map(corteDeLote)];
  }

  async cortesEn(fecha: string): Promise<CorteDeCabezas[]> {
    const cortes = await this.existenciasEn(fecha);
    const unidos = new Map<string, CorteDeCabezas>();
    for (const { localidadId, especie, categoria, propiedad, cabezas } of cortes) {
      const llave = [localidadId, especie, categoria, propiedad].join('|');
      const antes = unidos.get(llave);
      unidos.set(llave, { localidadId, especie, categoria, propiedad, cabezas: (antes?.cabezas ?? 0) + cabezas });
    }
    return [...unidos.values()];
  }

  async movimientosEntre(desde: string, hasta: string): Promise<MovimientoDeCabezas[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeMovimientoSql>(sql`
      select tipo, fecha::text as fecha, localidad_id, especie, categoria, propiedad, causa, cabezas
        from ganaderia.movimientos_del_hato(${desde}::date, ${hasta}::date)`);
    const deAnimales = rows.map((fila) => ({
      tipo: fila.tipo as MovimientoDeCabezas['tipo'],
      fecha: fila.fecha,
      localidadId: fila.localidad_id,
      especie: fila.especie as MovimientoDeCabezas['especie'],
      categoria: fila.categoria,
      propiedad: fila.propiedad as MovimientoDeCabezas['propiedad'],
      causa: fila.causa,
      loteId: null,
      cabezas: fila.cabezas,
    }));
    return [...deAnimales, ...(await this.lotes.movimientosEntre(desde, hasta)).map(movimientoDeLote)];
  }

  async cabezasPorPotreroEn(fecha: string): Promise<CabezasDePotrero[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDePotreroSql>(
      sql`select * from ganaderia.hato_por_potrero_en_fecha(${fecha}::date)`,
    );
    return rows.map((fila) => ({
      localidadId: fila.localidad_id,
      parcelaId: fila.parcela_id,
      especie: fila.especie as CabezasDePotrero['especie'],
      categoria: fila.categoria,
      cabezas: fila.cabezas,
      pesoKg: fila.peso_kg === null ? null : Number(fila.peso_kg),
    }));
  }
}
