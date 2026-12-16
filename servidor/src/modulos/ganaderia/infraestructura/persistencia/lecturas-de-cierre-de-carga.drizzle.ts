import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LecturasDeCierreDeCarga } from '../../aplicacion/puertos/lecturas-de-cierre-de-carga.js';
import type { AnimalParaRevisarCategoria } from '../../dominio/categoria-contra-la-edad.js';

type FilaDelCorte = {
  arete: string | null;
  localidad_id: string;
  nacimiento_estimado: boolean;
  especie: AnimalParaRevisarCategoria['especie'];
  sexo: AnimalParaRevisarCategoria['sexo'];
  castrado: boolean;
  proposito: AnimalParaRevisarCategoria['proposito'];
  fecha_de_nacimiento: string;
  categoria: string;
  partos: number;
};

/** Lee por funciones de la empresa activa (`cabezas_sin_peso_al_alta`, `animales_del_corte`): cuentan todas las fincas. */
export class LecturasDeCierreDeCargaDrizzle implements LecturasDeCierreDeCarga {
  async sinPesoAlAlta(corte: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ cuantas: number }>(
      sql`select ganaderia.cabezas_sin_peso_al_alta(${corte}::date) as cuantas`,
    );
    return rows[0]?.cuantas ?? 0;
  }

  async animalesDelCorte(corte: string): Promise<AnimalParaRevisarCategoria[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDelCorte>(
      sql`select * from ganaderia.animales_del_corte(${corte}::date)`,
    );
    return rows.map(({ fecha_de_nacimiento: fechaDeNacimiento, localidad_id: localidadId, ...fila }) => ({
      ...{ ...fila, fechaDeNacimiento, localidadId },
      nacimientoEstimado: fila.nacimiento_estimado,
    }));
  }
}
