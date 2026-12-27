/**
 * PL-EMB-1, paso 1 (`docs/modulos/diseno-planilla.md` §43.4): lo que la base cuida de las tablas nuevas de los embargos
 * (autoría, segunda persona, cambios permitidos, resoluciones, órdenes que cuentan, alcance y privilegios).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { comoUsuario, insertar, usuarios, type Sql } from './soporte/transaccion-de-embargos.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  DEVOLVER_LO_RETENIDO,
  LEVANTAMIENTO,
  columnasDe,
  resolucionEnLaBase,
  solicitudEnLaBase,
  type Orden,
} from './planilla-embargos-base.soporte.js';

const entorno = usarEntornoApi();
const quien = usuarios();
let propia: CuentaDePrueba;
let ajena: CuentaDePrueba;
let escenario: EscenarioDePlanilla;

let comun: Orden;
let alimentos: Orden;

const nueva = async (cambios: Record<string, unknown> = {}) =>
  (await crearDescuento(propia.propietario, embargoDe(escenario, cambios))) as unknown as Orden;

const columnas = (orden: Orden) => columnasDe(propia.empresaId, orden);
const resolucion = (orden: Orden, cambios: Record<string, unknown> = {}) =>
  resolucionEnLaBase(columnas(orden), cambios);
const solicitud = (orden: Orden, cambios: Record<string, unknown> = {}) => solicitudEnLaBase(columnas(orden), cambios);

const como = <T>(usuarioId: string | null, operacion: (sql: Sql) => Promise<T>) =>
  comoUsuario({ cuenta: propia, usuarioId }, operacion);

const solicitar = (usuarioId: string, orden: Orden, cambios: Record<string, unknown> = {}) =>
  como(usuarioId, (sql) => insertar<{ id: string }>(sql, 'autorizaciones_de_embargos', solicitud(orden, cambios)));

const resolver = (usuarioId: string, id: string, estado = 'autorizada') =>
  como(usuarioId, (sql) =>
    sql<{ estado: string; resuelta_por: string | null }>(
      'update planilla.autorizaciones_de_embargos set estado = $2 where id = $1 returning estado, resuelta_por',
      [id, estado],
    ),
  );

const cuenta = async (orden: Orden, desde: string) =>
  como(quien.una, async (sql) => {
    const [fila] = await sql<{ r: boolean }>('select planilla.orden_que_cuenta($1, $2) as r', [orden.id, desde]);
    return fila!.r;
  });

beforeAll(async () => {
  propia = await darDeAltaCuenta(entorno, {
    nombre: 'Embargos base',
    usuario: 'propietarioembbase',
    modulos: ['terceros', 'planilla'],
  });
  ajena = await darDeAltaCuenta(entorno, {
    nombre: 'Embargos ajena',
    usuario: 'propietarioembajena',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(propia);
  comun = await nueva();
  alimentos = await nueva({ clase: 'embargo_alimentos', expediente: '01234-2026-00002' });
});

describe('la autoría la pone la base', () => {
  it.each([quien.otra, null])('ignora el creado_por escrito (%s)', async (escrito) => {
    const fila = await como(quien.una, (sql) =>
      insertar(sql, 'resoluciones_de_embargos', { ...resolucion(comun), creado_por: escrito }),
    );

    expect(fila.creado_por).toBe(quien.una);
  });

  it('sin usuario en la transacción no entra', async () => {
    await expect(como(null, (sql) => insertar(sql, 'resoluciones_de_embargos', resolucion(comun)))).rejects.toThrow(
      /embargo_sin_usuario/,
    );
  });
});

describe('la segunda persona', () => {
  it('una autorización no nace autorizada', async () => {
    await expect(
      solicitar(quien.una, comun, { estado: 'autorizada', resuelta_por: quien.otra, resuelta_en: new Date() }),
    ).rejects.toThrow(/autorizacion_nace_solicitada/);
  });

  it('quien pidió no autoriza; otra persona sí, una sola vez, y la base anota quién', async () => {
    const orden = await nueva({ expediente: '01234-2026-00003' });
    const { id } = await solicitar(quien.una, orden, { tipo: 'corregir_recepcion', cambio: cambioDeFecha });

    await expect(resolver(quien.una, id)).rejects.toThrow(/autoriza_otra_persona/);
    await expect(resolver(quien.una, id, 'rechazada')).rejects.toThrow(/autoriza_otra_persona/);
    await expect(resolver(quien.otra, id, 'retirada')).rejects.toThrow(/solo_retira_quien_solicito/);
    await expect(resolver(quien.otra, id)).resolves.toEqual([{ estado: 'autorizada', resuelta_por: quien.otra }]);
    await expect(resolver(quien.tercera, id, 'rechazada')).rejects.toThrow(/autorizacion_ya_resuelta/);
  });

  it('quien registró la orden no la confirma como anterior', async () => {
    const orden = await nueva({ expediente: '01234-2026-00004' });
    const [registro] = await comoPropietario<{ creado_por: string }>(
      'select creado_por from planilla.descuentos_programados where id = $1',
      [orden.id],
    );
    const { id } = await solicitar(quien.una, orden);

    await expect(resolver(registro!.creado_por, id)).rejects.toThrow(/autoriza_otra_persona/);
    await expect(resolver(quien.otra, id)).resolves.toHaveLength(1);
  });

  it('quien anuló la orden no confirma su anulación', async () => {
    const orden = await nueva({ expediente: '01234-2026-00005' });
    // Una anulación directa de antes: hoy, habiendo otras órdenes, quedaría solicitada.
    await comoPropietario(
      `update planilla.descuentos_programados set estado = 'anulado', causa_del_cierre = 'anulacion',
          motivo = 'Se registró mal', fecha_de_anulacion = current_date, anulado_por = creado_por where id = $1`,
      [orden.id],
    );
    const sql = 'select anulado_por from planilla.descuentos_programados where id = $1';
    const [anulada] = await comoPropietario<{ anulado_por: string }>(sql, [orden.id]);
    const { id } = await solicitar(quien.una, orden, { tipo: 'anular' });

    await expect(resolver(anulada!.anulado_por, id)).rejects.toThrow(/autoriza_otra_persona/);
    await expect(resolver(quien.otra, id)).resolves.toHaveLength(1);
    await expect(cuenta(orden, '2026-03-02')).resolves.toBe(false);
  });

  it('no admite columnas de otro tipo, ni un cambio sin anterior y nuevo iguales', async () => {
    const orden = await nueva({ expediente: '01234-2026-00006' });
    const ajenas = { anterior: { cuota: 100 }, nuevo: { cuota: 50 } };
    const disparejo = { anterior: {}, nuevo: { fecha_de_notificacion: '2026-02-01' } };

    for (const cambio of [ajenas, disparejo]) {
      await expect(solicitar(quien.una, orden, { tipo: 'corregir_recepcion', cambio })).rejects.toThrow(
        /cambio_no_corresponde/,
      );
    }
  });

  it('una sola solicitud pendiente por orden y tipo; tras retirarla se puede volver a pedir', async () => {
    const orden = await nueva({ expediente: '01234-2026-00007' });
    const { id } = await solicitar(quien.una, orden);

    await expect(solicitar(quien.una, orden)).rejects.toThrow(/autorizaciones_pendiente_unica/);
    await resolver(quien.una, id, 'retirada');
    await expect(solicitar(quien.una, orden)).resolves.toHaveProperty('id');
  });
});

const cambioDeFecha = {
  anterior: { fecha_de_notificacion: '2026-02-20' },
  nuevo: { fecha_de_notificacion: '2026-02-10' },
};

describe('las resoluciones', () => {
  it('las órdenes que nombra van en la misma transacción, y no después', async () => {
    const id = await como(quien.una, async (sql) => {
      const fila = await insertar<{ id: string }>(sql, 'resoluciones_de_embargos', resolucion(comun));
      await insertar(sql, 'ordenes_de_la_resolucion', {
        ...columnas(alimentos),
        resolucion_id: fila.id,
        favorecida: true,
      });
      return fila.id;
    });

    await expect(
      como(quien.una, (sql) =>
        insertar(sql, 'ordenes_de_la_resolucion', {
          ...columnas(comun),
          resolucion_id: id,
          favorecida: false,
        }),
      ),
    ).rejects.toThrow(/resolucion_ya_registrada/);
  });

  it('una orden de no pagar la anula otra persona, y una resolución en uso no se anula', async () => {
    const anular = (usuarioId: string, id: string) =>
      como(usuarioId, (sql) =>
        sql(
          `update planilla.resoluciones_de_embargos set anulada_en = now(), motivo_de_anulacion = 'Se registró por error'
            where id = $1 returning id`,
          [id],
        ),
      );
    const registrar = (tipo: string) =>
      como(quien.una, (sql) => insertar<{ id: string }>(sql, 'resoluciones_de_embargos', resolucion(comun, { tipo })));
    const noPagar = await registrar('no_pagar');

    await expect(anular(quien.una, noPagar.id)).rejects.toThrow(/resolucion_la_anula_otra_persona/);
    await expect(anular(quien.otra, noPagar.id)).resolves.toHaveLength(1);

    const reparto = await como(quien.una, (sql) =>
      insertar<{ id: string }>(sql, 'resoluciones_de_embargos', resolucion(comun, DEVOLVER_LO_RETENIDO)),
    );
    const orden = await nueva({ expediente: '01234-2026-00008' });
    await expect(
      solicitar(quien.una, orden, { tipo: 'devolver', resolucion_id: reparto.id, monto: '10.00' }),
    ).rejects.toThrow(/resolucion_de_otra_orden/);
    // Una devolución sin las líneas de las que sale no entra.
    await expect(
      solicitar(quien.una, comun, { tipo: 'devolver', resolucion_id: reparto.id, monto: '10.00' }),
    ).rejects.toThrow(/devolucion_sin_sus_lineas/);
    await solicitar(quien.una, comun, { resolucion_id: reparto.id });
    await expect(anular(quien.una, reparto.id)).rejects.toThrow(/resolucion_en_uso/);
  });
});

describe('las órdenes que todavía cuentan', () => {
  it('la vigente, y la terminada solo si estuvo vigente desde el inicio de la nueva', async () => {
    const orden = await nueva({ expediente: '01234-2026-00009' });
    await expect(cuenta(orden, '2026-03-02')).resolves.toBe(true);

    const { id } = await como(quien.una, (sql) =>
      insertar<{ id: string }>(sql, 'resoluciones_de_embargos', resolucion(orden, LEVANTAMIENTO)),
    );
    await comoPropietario(
      `update planilla.descuentos_programados
          set estado = 'terminado', causa_del_cierre = 'manual', motivo = 'Terminó la orden',
              resolucion_de_cierre_id = $2, actualizado_en = '2026-03-15T12:00:00-06:00' where id = $1`,
      [orden.id, id],
    );

    await expect(cuenta(orden, '2026-03-02')).resolves.toBe(true);
    await expect(cuenta(orden, '2026-04-01')).resolves.toBe(false);
  });

  it('la anulada sin confirmar sigue contando', async () => {
    const orden = await nueva({ expediente: '01234-2026-00010' });
    await propia.propietario.post(`${RUTA_DE_DESCUENTOS}/${orden.id}/anular`, { motivo: 'Se registró mal' });

    await expect(cuenta(orden, '2027-01-01')).resolves.toBe(true);
  });

  it('otra empresa no la ve', async () => {
    const respuesta = await comoUsuario({ cuenta: ajena, usuarioId: quien.una }, (sql) =>
      sql<{ r: boolean; compite: boolean }>(
        `select planilla.orden_que_cuenta($1, '2026-03-02') as r, planilla.embargo_compite($1, 'terminar') as compite`,
        [comun.id],
      ),
    );

    expect(respuesta).toEqual([{ r: false, compite: false }]);
  });

  it('compite cualquier otro embargo para terminar, y solo uno de su clase para corregir la recepción', async () => {
    const compite = (tipo: string) =>
      como(quien.una, async (sql) => {
        const [fila] = await sql<{ r: boolean }>('select planilla.embargo_compite($1, $2) as r', [alimentos.id, tipo]);
        return fila!.r;
      });

    await expect(compite('terminar')).resolves.toBe(true);
    await expect(compite('corregir_recepcion')).resolves.toBe(false);
  });
});

describe('el alcance y los privilegios', () => {
  it('sin la localidad ni el grupo asignados no se ve nada', async () => {
    await como(quien.una, (sql) => insertar(sql, 'resoluciones_de_embargos', resolucion(comun)));

    const filas = await comoUsuario({ cuenta: propia, usuarioId: quien.una, alcanceTotal: '' }, (sql) =>
      sql('select id from planilla.resoluciones_de_embargos'),
    );

    expect(filas).toEqual([]);
  });

  it.each([
    'delete from planilla.resoluciones_de_embargos',
    `update planilla.resoluciones_de_embargos set tipo = 'entrega'`,
    `update planilla.autorizaciones_de_embargos set motivo = 'Otro motivo distinto'`,
    'delete from planilla.autorizaciones_de_embargos',
    'update planilla.ordenes_de_la_resolucion set favorecida = true',
    `update planilla.ordenes_de_embargo set referencia = 'EMB-1'`,
    'update planilla.ordenes_de_embargo set receptor_fijado_por = null',
    'delete from planilla.informes_al_juzgado',
  ])('la aplicación no puede: %s', async (sentencia) => {
    await expect(como(quien.una, (sql) => sql(sentencia))).rejects.toThrow(/permission denied/);
  });
});
