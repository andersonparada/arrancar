import { comoPropietario } from './consultas-de-propietario.js';

/** Lo que de estos ciclos sigue en variación de producción según el auxiliar, en centavos. */
export async function variacionDelAuxiliar(cicloIds: string[]): Promise<number> {
  const [fila] = await comoPropietario<{ total: string }>(
    `select (coalesce((select sum(case r.tratamiento when 'a_variacion' then r.diferencia else -r.diferencia end)
                         from cultivos.recalculos_de_insumos r
                         join cultivos.aplicaciones a on a.id = r.aplicacion_id
                        where r.tratamiento <> 'al_ciclo' and a.ciclo_id = any($1::uuid[])), 0)
           + coalesce((select sum(case aj.tratamiento when 'a_variacion' then aj.monto else -aj.monto end)
                         from cultivos.ajustes_de_division aj
                         join cultivos.divisiones_de_ciclo d on d.id = aj.division_id
                        where aj.tratamiento <> 'al_ciclo' and d.ciclo_de_origen_id = any($1::uuid[])), 0)) * 100 as total`,
    [cicloIds],
  );
  return Math.round(Number(fila!.total));
}
