/** PL-EMB-1 (§43.16 G, «5a, base»): el piso de lo disputado, lo pagado con liberación, los candados y la copia. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { comoPropietario, sinDisparador } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { insertar } from './soporte/transaccion-de-embargos.js';
import {
  autorizar,
  como,
  limpiar,
  pagar,
  prepararRetencion,
  quien,
  registrar,
  solicitarLiberacion,
  type Retencion,
} from './planilla-retenciones.soporte.js';

const entorno = usarEntornoApi();
const AUTORIZACIONES = 'planilla.autorizaciones_de_embargos';
let base: Retencion;

beforeAll(async () => {
  base = await prepararRetencion(entorno, 'Restos de la base');
});
beforeEach(() => limpiar(base));

const piso = async () => {
  const [fila] = await como(base, quien.una, (sql) =>
    sql('select planilla.piso_de_disputa($1)::text as piso', [base.linea.id]),
  );
  return fila!.piso;
};

const pedirCambio = (usuarioId = quien.una) =>
  como(base, usuarioId, async (sql) => {
    const fila = await insertar<{ id: string }>(sql, 'autorizaciones_de_embargos', {
      empresa_id: base.cuenta.empresaId,
      descuento_id: base.embargoId,
      localidad_id: base.linea.localidad_id,
      grupo_de_pago_id: base.linea.grupo_de_pago_id,
      tipo: 'corregir_lo_que_pide',
      motivo: 'La cuota se anotó mal',
      cambio: { anterior: { cuota: '100.00' }, nuevo: { cuota: '90.00' } },
    });
    return fila.id;
  });

const rechazar = (id: string) =>
  como(base, quien.otra, (sql) =>
    sql(
      `update ${AUTORIZACIONES} set estado = 'rechazada', motivo_de_resolucion = 'No procede el cambio' where id = $1`,
      [id],
    ),
  );

const medirEnDisputa = (monto: string | null) =>
  sinDisparador('planilla.lineas_de_recibo', 'proteger_planilla_cerrada', () =>
    comoPropietario('update planilla.lineas_de_recibo set monto_en_disputa = $2 where id = $1', [base.linea.id, monto]),
  );

describe('una duda aclarada por otra persona (R2)', () => {
  let original: string | null;

  beforeAll(async () => {
    const [fila] = await comoPropietario<{ monto_en_disputa: string | null }>(
      'select monto_en_disputa from planilla.lineas_de_recibo where id = $1',
      [base.linea.id],
    );
    original = fila!.monto_en_disputa;
    await medirEnDisputa(base.linea.monto);
  });
  afterAll(() => medirEnDisputa(original));

  it('pedir un cambio después de calcular para que lo rechacen no baja el piso', async () => {
    await rechazar(await pedirCambio());

    expect(await piso()).toBe('100.00');
  });

  it('el que ya estaba pedido al calcular y otra persona rechaza, sí', async () => {
    const solicitud = await pedirCambio();
    await sinDisparador(AUTORIZACIONES, 'proteger_autorizacion', () =>
      comoPropietario(`update ${AUTORIZACIONES} set creado_en = '2026-01-01' where id = $1`, [solicitud]),
    );
    await rechazar(solicitud);

    expect(await piso()).toBe('0.00');
  });
});

describe('lo pagado con liberación sigue siendo dinero de la orden (R6)', () => {
  it('pagado todo lo liberado, una sola persona todavía no la termina', async () => {
    const levantamiento = {
      tipo: 'levantamiento',
      destino_de_lo_retenido: 'entregar_al_acreedor',
      firmeza: 'consta',
      deja_de_retener_desde: '2026-03-30',
    };
    const resolucion = await registrar(base, levantamiento);
    const solicitud = await solicitarLiberacion(base, resolucion, '100.00');
    await autorizar(base, solicitud);
    await pagar(base, { renglones: [{ monto: '100.00', disputa: '100.00', autorizacionId: solicitud }] });

    const terminar = como(base, quien.otra, (sql) =>
      sql(
        `update planilla.descuentos_programados set estado = 'terminado', causa_del_cierre = 'manual',
            motivo = 'El juzgado levantó la orden', resolucion_de_cierre_id = $2 where id = $1`,
        [base.embargoId, resolucion],
      ),
    );

    await expect(terminar).rejects.toThrow(/cambio_sin_autorizar/);
  });
});

describe('la copia de lo que vio quien autorizó', () => {
  it('no la escribe la aplicación, ni al pedir ni después', async () => {
    const solicitud = await pedirCambio();
    const escribir = () =>
      como(base, quien.una, (sql) =>
        sql(`update ${AUTORIZACIONES} set receptor_visto = 'Otra persona' where id = $1`, [solicitud]),
      );
    const naceConCopia = () =>
      como(base, quien.una, (sql) =>
        insertar(sql, 'autorizaciones_de_embargos', {
          empresa_id: base.cuenta.empresaId,
          descuento_id: base.embargoId,
          localidad_id: base.linea.localidad_id,
          grupo_de_pago_id: base.linea.grupo_de_pago_id,
          tipo: 'cambiar_entrega',
          motivo: 'Con la copia puesta',
          cambio: { anterior: {}, nuevo: {} },
          receptor_visto: 'Otra persona',
        }),
      );

    await expect(escribir()).rejects.toThrow(/permission denied/);
    await expect(naceConCopia()).rejects.toThrow(/autorizacion_nace_solicitada/);
  });
});

describe('una orden de no pagar a la vez que el pago (R10)', () => {
  it('el pago espera su candado y, al verla, se rechaza', async () => {
    let pago: Promise<unknown> = Promise.resolve();
    let resuelto = false;
    await como(base, quien.una, async (sql) => {
      await sql('select planilla.bloquear_retenciones(array[$1::uuid], array[$2::uuid])', [
        base.embargoId,
        base.linea.id,
      ]);
      await insertar(sql, 'resoluciones_de_embargos', {
        empresa_id: base.cuenta.empresaId,
        descuento_id: base.embargoId,
        localidad_id: base.linea.localidad_id,
        grupo_de_pago_id: base.linea.grupo_de_pago_id,
        tipo: 'no_pagar',
        sin_numero: true,
        fecha: '2026-03-10',
        recibida_el: '2026-03-12',
        recibida_por: 'Ana Pérez, oficina',
      });
      pago = pagar(base).finally(() => (resuelto = true));
      pago.catch(() => undefined);
      await new Promise((listo) => setTimeout(listo, 500));
      expect(resuelto).toBe(false);
    });

    await expect(pago).rejects.toThrow(/orden_de_no_pagar/);
  });
});

describe('un tercero con nombre de más de 150 caracteres (R11)', () => {
  it('se autoriza y se paga con el nombre como se guarda', async () => {
    const nombre = 'Cooperativa '.repeat(18);
    const id = base.linea.beneficiario_acreditado_id;
    await comoPropietario('update terceros.terceros set nombre_mostrar = $2 where id = $1', [id, nombre]);
    await sinDisparador('planilla.ordenes_de_embargo', 'proteger_entrega_ordenada', () =>
      comoPropietario(
        'update planilla.ordenes_de_embargo set receptor_ordenado = left($2, 150) where descuento_id = $1',
        [base.embargoId, nombre],
      ),
    );
    const solicitud = await solicitarLiberacion(base, await registrar(base), '40.00');

    await expect(autorizar(base, solicitud)).resolves.toHaveLength(1);
    const renglones = [{ monto: '40.00', disputa: '40.00', autorizacionId: solicitud }];
    await expect(pagar(base, { renglones })).resolves.toBeTruthy();
  });
});
