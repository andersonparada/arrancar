/**
 * CU-CT-d: la anulación de una aplicación de un ciclo que después se dividió, y la de una cosecha cuyo producto ya salió
 * de la bodega.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { salida } from './soporte/escenario-de-kardex.js';
import { armarRecalculosContables } from './soporte/escenario-de-recalculos-contables.js';

const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarRecalculosContables>>;

beforeAll(async () => {
  e = await armarRecalculosContables(entorno, 'anulacionescultivos');
});

const filasDe = (cicloIds: string[]) =>
  comoPropietario<{ fecha: string; monto: string }>(
    `select fecha::text, sum(monto)::numeric(14,2)::text as monto from cultivos.costos_del_ciclo
      where ciclo_id = any($1::uuid[]) group by fecha order by fecha`,
    [cicloIds],
  );

describe('anular lo que movió la bodega', () => {
  it.each(['con el ciclo abierto', 'reabierto después de cerrar con su cosecha'])(
    'aplicación con flete de otra fecha, %s: cada reversa con la suya y cuadra en todos los cortes',
    async (caso) => {
      const { cicloId } = await e.nuevoCiclo();
      const insumo = await e.insumo();
      const aplicacionId = await e.aplicar(cicloId, insumo.articuloId);
      const cosechaId = caso === 'con el ciclo abierto' ? null : await e.cerrar(cicloId);
      await e.flete([insumo.entradaId]);
      if (cosechaId) {
        await e.reabrir(cicloId);
        await e.anularCosecha(cosechaId);
      }

      await e.anularAplicacion(aplicacionId);

      expect((await filasDe([cicloId])).filter(({ monto }) => monto !== '0.00')).toEqual([]);
      await e.exigirCuadres();
    },
  );

  it('con una división posterior, la reversa va con la aplicación y el traslado con la división', async () => {
    const { cicloId, parcelaId } = await e.nuevoCiclo();
    const insumo = await e.insumo();
    const aplicacionId = await e.aplicar(cicloId, insumo.articuloId);
    const nuevoId = await e.dividir(cicloId, parcelaId);

    await e.anularAplicacion(aplicacionId);

    expect([await e.auxiliar(cicloId), await e.auxiliar(nuevoId)]).toEqual([0, 0]);
    expect(await filasDe([cicloId, nuevoId])).toEqual([
      { fecha: e.haceDias(10), monto: '0.00' },
      { fecha: e.haceDias(8), monto: '0.00' },
    ]);
    await e.exigirCuadres();
    expect(await e.h.hechosConError()).toEqual([]);
  });

  it('una cosecha cuyo producto ya salió se rechaza y no cambia kardex, auxiliar ni partidas', async () => {
    const { cicloId } = await e.nuevoCiclo();
    const insumo = await e.insumo();
    await e.aplicar(cicloId, insumo.articuloId);
    const productoId = await e.producto();
    const cosechaId = await e.cosechar(cicloId, productoId);
    const vendida = await salida(e.propietario, e.h.e, {
      ...{ bodegaId: e.bodegaId, fecha: e.haceDias(4) },
      renglones: [{ articuloId: productoId, cantidad: '100', loteId: (await e.loteDe(productoId)) ?? undefined }],
    });
    expect(vendida.estado, JSON.stringify(vendida.cuerpo)).toBe(201);
    const libros = () =>
      comoPropietario(
        `select (select count(*) from inventarios.movimientos where empresa_id = $1 and vigente)::int as kardex,
                (select count(*) from cultivos.costos_del_ciclo where empresa_id = $1)::int as auxiliar,
                (select count(*) from contabilidad.partidas where empresa_id = $1)::int as partidas`,
        [e.h.e.cuenta.empresaId],
      );
    const antes = await libros();

    const rechazo = await e.propietario.post(`/api/cultivos/cosechas/${cosechaId}/anular`, { motivo: 'No fue' });

    expect(rechazo.cuerpo.error).toMatchObject({ codigo: 'existencia_negativa' });
    expect(await libros()).toEqual(antes);
  });
});
