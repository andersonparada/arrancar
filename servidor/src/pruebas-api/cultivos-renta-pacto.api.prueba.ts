/**
 * CU-5de: la renta guarda lo pactado al devengarla; la base exige el ciclo cuando depende de la cosecha y no admite dos
 * rentas únicas en un ciclo; el artículo se compara con el del contrato; relleno y guardia de la migración 0062.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearTerceroDePrueba, RUTA_DE_CONTRATOS } from './soporte/escenario-de-contratos.js';
import { cicloConContratoDe, cuerpoDeRentaDe } from './soporte/escenario-de-renta-en-especie.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let referencias: Awaited<ReturnType<typeof crearReferencias>>;
let maiz = '';
let silo = '';
let contraparteId = '';

const propietario = () => propietarioDe(e);
const EN_PORCENTAJE = {
  formaDeRenta: 'especie_porcentaje',
  periodicidad: 'por_cosecha',
  cantidadPorPeriodo: null,
  unidadDeEspecie: null,
  porcentajeDeCosecha: '20',
};

const devengar = (contratoId: string, cicloId: string, cambios: Record<string, unknown> = {}) =>
  propietario().post(
    `${RUTA}/renta-en-especie`,
    cuerpoDeRentaDe(e, { contratoId, cicloId, articuloId: maiz }, cambios),
  );

const cambiar = (asignacionId: string, asignacion: string) =>
  comoPropietario(`update cultivos.asignaciones set ${asignacion} where id = $1`, [asignacionId]);

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'rentapacto');
  referencias = await crearReferencias(propietario());
  const producto = { tipoDeInventario: 'producto_terminado' };
  maiz = await crearArticuloDe(e.siembras.cuenta, referencias, producto);
  silo = await crearArticuloDe(e.siembras.cuenta, referencias, { ...producto, codigo: 'SILO', nombre: 'Silo' });
  contraparteId = await crearTerceroDePrueba(propietario(), 'Dueño del terreno, S. A.');
});

describe('lo pactado en la renta devengada', () => {
  it('se copia al devengar, editar el contrato no lo cambia y la auditoría de la anulación lo lleva', async () => {
    const { cicloId, contratoId, parcelaIds } = await cicloConContratoDe(e, contraparteId, EN_PORCENTAJE);
    const creada = await devengar(contratoId, cicloId);

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo).toMatchObject({
      formaDeRenta: 'especie_porcentaje',
      periodicidad: 'por_cosecha',
      porcentajeDeCosecha: '20.00',
      unidad: expect.any(String),
    });
    const ficha = (await propietario().get(`${RUTA_DE_CONTRATOS}/${contratoId}`)).cuerpo;
    const editado = await propietario().put(`${RUTA_DE_CONTRATOS}/${contratoId}`, {
      ...ficha,
      porcentajeDeCosecha: '25',
      parcelas: parcelaIds.map((parcelaId: string) => ({ parcelaId })),
    });
    expect(editado.estado, JSON.stringify(editado.cuerpo)).toBe(200);
    await propietario().post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'Error' });
    const [anulacion] = await comoPropietario<{ anterior: unknown }>(
      "select anterior from core.auditoria where registro_id = $1 and accion = 'anular'",
      [creada.cuerpo.id],
    );
    expect(anulacion?.anterior).toMatchObject({ porcentajeDeCosecha: '20.00', unidad: creada.cuerpo.unidad });
  });

  it('dos devengos a la vez del mismo ciclo y meses distintos: entra uno solo', async () => {
    const { cicloId, contratoId } = await cicloConContratoDe(e, contraparteId, EN_PORCENTAJE);

    const respuestas = await Promise.all([
      devengar(contratoId, cicloId),
      devengar(contratoId, cicloId, { mes: '2026-06-01' }),
    ]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
    expect(respuestas.find((r) => r.estado === 422)?.cuerpo.error.codigo).toBe('porcentaje_ya_devengado_en_el_ciclo');
  });

  it('la base repite las reglas', async () => {
    const { cicloId, contratoId } = await cicloConContratoDe(e, contraparteId, EN_PORCENTAJE);
    const { cuerpo } = await devengar(contratoId, cicloId);

    await expect(cambiar(cuerpo.id, 'ciclo_id = null, una_vez_por_ciclo = false')).rejects.toThrow(
      'asignaciones_ciclo_de_la_renta',
    );
    await expect(cambiar(cuerpo.id, 'cantidad = null')).rejects.toThrow('asignaciones_datos_de_renta');
    await expect(cambiar(cuerpo.id, 'valor_unitario = null')).rejects.toThrow('asignaciones_datos_de_renta');
    await expect(cambiar(cuerpo.id, 'unidad = null')).rejects.toThrow('asignaciones_datos_de_renta');
    await expect(cambiar(cuerpo.id, "forma_de_renta = 'especie_cantidad'")).rejects.toThrow(/asignaciones_/);
    await expect(cambiar(cuerpo.id, 'porcentaje_de_cosecha = null')).rejects.toThrow(
      'asignaciones_porcentaje_de_la_renta',
    );
  });
});

describe('lo pactado queda fijo', () => {
  it('la aplicación no puede actualizar ninguna de sus columnas', async () => {
    const filas = await comoPropietario<{ puede: boolean }>(
      `select has_column_privilege('arrancar_app', 'cultivos.asignaciones', columna, 'UPDATE') as puede
         from unnest($1::text[]) as columna`,
      [['forma_de_renta', 'periodicidad', 'porcentaje_de_cosecha', 'unidad', 'una_vez_por_ciclo']],
    );

    expect(filas.map(({ puede }) => puede)).toEqual([false, false, false, false, false]);
  });
});

describe('el artículo del contrato', () => {
  it('uno distinto pide confirmar, confirmado queda y el mes siguiente ya no lo vuelve a pedir', async () => {
    const { cicloId, contratoId } = await cicloConContratoDe(e, contraparteId, { articuloId: maiz });

    const sin = await devengar(contratoId, cicloId, { articuloId: silo });
    const con = await devengar(contratoId, cicloId, { articuloId: silo, confirmarArticuloDistinto: true });
    const siguiente = await devengar(contratoId, cicloId, { articuloId: silo, mes: '2026-06-01' });

    expect(sin.cuerpo.error.codigo).toBe('articulo_de_renta_por_confirmar');
    expect(con.estado, JSON.stringify(con.cuerpo)).toBe(201);
    expect(siguiente.estado, JSON.stringify(siguiente.cuerpo)).toBe(201);
    expect(siguiente.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('articulo_de_renta_distinto');
  });
});

describe('relleno y guardia de la migración 0062', () => {
  const sentencias = readFileSync(
    new URL('../modulos/cultivos/migraciones/0062_cu5de_pacto_de_la_renta.sql', import.meta.url),
    'utf8',
  ).split('--> statement-breakpoint');
  const relleno = sentencias.find((s) => s.includes('UPDATE "cultivos"."asignaciones"'))!;
  const guardia = sentencias.find((s) => s.includes('RAISE EXCEPTION'))!;
  const sinPacto = `forma_de_renta = null, periodicidad = null, porcentaje_de_cosecha = null, unidad = null,
    una_vez_por_ciclo = false`;
  const QUITAR = [
    'asignaciones_datos_de_renta',
    'asignaciones_porcentaje_de_la_renta',
    'asignaciones_ciclo_de_la_renta',
  ].map((nombre) => `alter table cultivos.asignaciones drop constraint ${nombre};`);

  /** Todo en una transacción que se deshace: se quitan los check, se borra lo copiado y se corre el bloque. */
  const enUnaTransaccion = (pasos: string[]) =>
    comoPropietario(`begin; ${QUITAR.join(' ')} ${pasos.join(' ')} rollback;`, []);

  it('rellena lo pactado desde el contrato y la guardia frena una renta de porcentaje en la bolsa', async () => {
    const { cicloId, contratoId } = await cicloConContratoDe(e, contraparteId, EN_PORCENTAJE);
    const { cuerpo } = await devengar(contratoId, cicloId);
    const borrar = `update cultivos.asignaciones set ${sinPacto} where id = '${cuerpo.id}';`;
    const comprobar = `do $c$ begin
      if not exists (select 1 from cultivos.asignaciones where id = '${cuerpo.id}'
        and forma_de_renta = 'especie_porcentaje' and porcentaje_de_cosecha = 20 and unidad is not null)
      then raise exception 'sin rellenar'; end if; end $c$;`;

    // Si el relleno o la guardia fallaran, la consulta rechazaría.
    await enUnaTransaccion([borrar, `${relleno};`, comprobar, `${guardia};`]);
    const enLaBolsa = `update cultivos.asignaciones set ciclo_id = null, una_vez_por_ciclo = false where id = '${cuerpo.id}';`;
    await expect(enUnaTransaccion([enLaBolsa, `${guardia};`])).rejects.toThrow('No se puede aplicar la migración');
  });
});

describe('cambiar la unidad de un contrato con renta devengada', () => {
  const unidad = async (nombre: string, simbolo: string): Promise<string> => {
    const creada = await propietario().post('/api/inventarios/unidades', { nombre, simbolo, magnitud: 'empaque' });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    return creada.cuerpo.id as string;
  };

  it('pasar del texto a una unidad se permite; pasar a otra unidad de Inventarios, no', async () => {
    const [primera, segunda] = [await unidad('Quintal pactado', 'qp'), await unidad('Libra pactada', 'lp')];
    const { cicloId, contratoId, parcelaIds } = await cicloConContratoDe(e, contraparteId);
    expect((await devengar(contratoId, cicloId)).estado).toBe(201);
    const ficha = (await propietario().get(`${RUTA_DE_CONTRATOS}/${contratoId}`)).cuerpo;
    const conUnidad = (unidadDeEspecieId: string) =>
      propietario().put(`${RUTA_DE_CONTRATOS}/${contratoId}`, {
        ...ficha,
        unidadDeEspecieId,
        parcelas: parcelaIds.map((parcelaId: string) => ({ parcelaId })),
      });

    const delTexto = await conUnidad(primera);
    const aOtra = await conUnidad(segunda);

    expect(delTexto.estado, JSON.stringify(delTexto.cuerpo)).toBe(200);
    expect(aOtra.cuerpo.error?.codigo).toBe('contrato_con_renta_devengada');
  });
});
