/** CA-8 y CA-9a: los huecos que dejó CA-6b, cerrados en la base aunque el código falle. */
import { beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { insertarConstancia, partidaDelCierre, sinDisparadores } from './cierres-en-base.soporte.js';
import { armarBase, ejecutar, errorDePostgres, periodo, type EmpresaDePrueba } from './partidas-en-base.soporte.js';

let a: EmpresaDePrueba;

beforeAll(async () => {
  ({ a } = await armarBase('cierreshuecos'));
});

const mensajeDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.message;

const juntas = (...sentencias: string[]) =>
  enTransaccionSegura(a.contexto, async (tx) => {
    for (const texto of sentencias) await tx.execute(sql.raw(texto));
  });

const nuevoMes = (ejercicio: number, mes: number) =>
  `insert into contabilidad.periodos (empresa_id, ejercicio, mes, desde, hasta)
   values ('${a.contexto.empresaId}', ${ejercicio}, ${mes}, '${ejercicio}-12-01', '${ejercicio}-12-31')
   on conflict do nothing`;

const periodo13 = (ejercicio: number) =>
  ejecutar(
    a.contexto,
    `insert into contabilidad.periodos (empresa_id, ejercicio, mes, desde, hasta)
     values ('${a.contexto.empresaId}', ${ejercicio}, 13, '${ejercicio}-12-31', '${ejercicio}-12-31')
     on conflict do nothing`,
  );

/** Un año con diciembre y el período de cierre cerrados, y su constancia. */
async function anioCerrado(ejercicio: number): Promise<void> {
  await periodo(a, ejercicio, 12);
  await periodo13(ejercicio);
  await sinDisparadores(
    `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now()
      where empresa_id = '${a.contexto.empresaId}' and ejercicio = ${ejercicio} and mes = 12`,
  );
  await juntas(
    `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now()
      where ejercicio = ${ejercicio} and mes = 13`,
    insertarConstancia(a, { ejercicio }),
  );
}

describe('los meses de un año cerrado', () => {
  it('no se reabren ni aparecen nuevos; escribir en uno que ya existe no tropieza aquí', async () => {
    await anioCerrado(2030);

    const reabrir = await errorDePostgres(
      ejecutar(
        a.contexto,
        `update contabilidad.periodos set estado = 'abierto', cerrado_en = null where ejercicio = 2030 and mes = 12`,
      ),
    );
    const nuevo = await errorDePostgres(ejecutar(a.contexto, nuevoMes(2030, 3)));

    expect([reabrir?.message, reabrir?.constraint]).toEqual([
      'El año está cerrado: reábralo antes que sus meses',
      'mes_de_un_anio_cerrado',
    ]);
    expect(nuevo?.constraint).toBe('mes_de_un_anio_cerrado');
    await expect(ejecutar(a.contexto, nuevoMes(2030, 12))).resolves.toBeDefined();
  });

  it('un período no cambia de año ni de mes', async () => {
    await periodo(a, 2031, 4);

    const cambio = ejecutar(a.contexto, 'update contabilidad.periodos set mes = 5 where ejercicio = 2031 and mes = 4');

    expect(await mensajeDe(cambio)).toBe('Un período no cambia de empresa, de año ni de mes');
  });
});

describe('la constancia y el traslado', () => {
  it('la constancia nace vigente y no calla la partida de cierre del año', async () => {
    await partidaDelCierre(a, 'cierre', 2032);

    expect(await mensajeDe(ejecutar(a.contexto, insertarConstancia(a, { ejercicio: 2032 })))).toBe(
      'La constancia cita la partida de cierre de su año',
    );
    const anulada = ejecutar(
      a.contexto,
      `insert into contabilidad.cierres_de_ejercicio (empresa_id, ejercicio, destino, resultado,
         resultado_de_anteriores, resultado_neto_de_la_apertura, isr_registrado, retiros_trasladados, anulado_en,
         anulado_por, motivo_de_anulacion)
       values ('${a.contexto.empresaId}', 2033, 'resultados_acumulados', 0, 0, 0, 0, 0, now(),
         '${a.contexto.usuarioId}', 'Nace anulada')`,
    );
    expect(await mensajeDe(anulada)).toBe('La constancia de un cierre nace vigente');
  });

  it('un traslado no se anula fuera de la reapertura ni lo citan dos constancias', async () => {
    const traslado = await partidaDelCierre(a, 'traslado', 2034);
    const anular = ejecutar(
      a.contexto,
      `update contabilidad.partidas set estado = 'anulada', anulada_en = now(), anulada_por = creado_por,
         motivo_de_anulacion = 'A mano' where id = '${traslado}'`,
    );
    expect(await mensajeDe(anular)).toBe('Un traslado solo se anula al reabrir el año');

    await periodo13(2029);
    await juntas(
      `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now() where ejercicio = 2029 and mes = 13`,
      insertarConstancia(a, { ejercicio: 2029, traslado }),
    );
    const repetido = ejecutar(a.contexto, insertarConstancia(a, { ejercicio: 2028, traslado }));

    expect(await mensajeDe(repetido)).toBe('Ese traslado ya lo cita otra constancia');
  });
});
