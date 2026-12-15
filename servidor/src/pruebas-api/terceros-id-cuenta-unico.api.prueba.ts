import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

usarEntornoApi();

describe('Terceros: llave única (id, cuenta_id)', () => {
  it('existe como destino de las llaves compuestas de otros módulos', async () => {
    const filas = await comoPropietario<{ columnas: string[] }>(
      `select array_agg(a.attname::text order by a.attname::text) as columnas
         from pg_constraint c
         join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
        where c.conrelid = 'terceros.terceros'::regclass
          and c.conname = 'terceros_id_cuenta_unico'
          and c.contype = 'u'
        group by c.oid`,
      [],
    );
    expect(filas).toHaveLength(1);
    expect(filas[0]!.columnas).toEqual(['cuenta_id', 'id']);
  });
});
