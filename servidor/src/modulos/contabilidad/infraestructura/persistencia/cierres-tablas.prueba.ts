/** CA-6a: lo que la tabla de constancias y los tipos nuevos garantizan (§3.1 y §3.2 del diseño del cierre anual). */
import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { insertarConstancia, partidaDelCierre, sinDisparadores } from './cierres-en-base.soporte.js';
import { armarBase, ejecutar, errorDePostgres, type EmpresaDePrueba } from './partidas-en-base.soporte.js';
import { RepositorioDeMarcosDrizzle } from './repositorio-de-marcos.drizzle.js';

let a: EmpresaDePrueba;
let b: EmpresaDePrueba;

beforeAll(async () => {
  ({ a, b } = await armarBase('cierrestablas'));
});

const restriccionDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.constraint;

describe('la constancia del cierre', () => {
  it('es una sola vigente por ejercicio, y cada empresa ve solo las suyas', async () => {
    await sinDisparadores(insertarConstancia(a, { ejercicio: 2020 }));

    expect(await restriccionDe(sinDisparadores(insertarConstancia(a, { ejercicio: 2020 })))).toBe(
      'cierres_de_ejercicio_vigente_unico',
    );
    expect(await ejecutar(a.contexto, 'select id from contabilidad.cierres_de_ejercicio')).toHaveLength(1);
    expect(await ejecutar(b.contexto, 'select id from contabilidad.cierres_de_ejercicio')).toEqual([]);
    await expect(ejecutar(b.contexto, insertarConstancia(a, { ejercicio: 2019 }))).rejects.toThrow();
  });

  it('se anula con sus tres datos o ninguno', async () => {
    await sinDisparadores(insertarConstancia(a, { ejercicio: 2021 }));
    const aMedias = sinDisparadores(
      `update contabilidad.cierres_de_ejercicio set anulado_en = now() where ejercicio = 2021`,
    );

    expect(await restriccionDe(aMedias)).toBe('cierres_de_ejercicio_anulacion_completa');
  });
});

describe('las partidas del cierre', () => {
  it('hay una sola de cierre contabilizada por ejercicio', async () => {
    await partidaDelCierre(a, 'cierre', 2023);

    expect(await restriccionDe(partidaDelCierre(a, 'cierre', 2023))).toBe('partidas_cierre_unico');
  });

  it('el traslado no impide elegir el marco del año en que cae', async () => {
    const hayDesde = (ejercicio: number) =>
      enTransaccionSegura(b.contexto, () => new RepositorioDeMarcosDrizzle().hayPartidasDesde(ejercicio));

    await partidaDelCierre(b, 'traslado', 2027);

    expect(await hayDesde(2028)).toBe(false);
  });
});
