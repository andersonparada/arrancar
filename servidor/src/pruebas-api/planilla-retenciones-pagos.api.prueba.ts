/** PL-EMB-1, paso 5a (§43.16 G, «5a, base»): lo que la base cuida de los pagos de las retenciones. */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { insertar } from './soporte/transaccion-de-embargos.js';
import { reintegrarEmbargo } from './planilla-embargos-reintegro.soporte.js';
import { pedirDevolucion, registrarLevantamiento, resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import {
  anularPago,
  como,
  filaDelPago,
  filasDeRenglones,
  insertarRenglones,
  limpiar,
  pagar,
  prepararRetencion,
  quien,
  registrar,
  type Retencion,
} from './planilla-retenciones.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
let base: Retencion;

beforeAll(async () => {
  base = await prepararRetencion(entorno, 'Pagos de retenciones');
});
beforeEach(() => limpiar(base));

describe('el pago nace vigente y no se reescribe', () => {
  it('no nace anulado ni sin renglones', async () => {
    const anulado = {
      estado: 'anulado',
      fecha_de_anulacion: '2026-03-20',
      motivo_de_anulacion: 'Se anotó por error',
      anulado_por: quien.una,
      anulado_en: new Date(),
    };

    await expect(pagar(base, { cambios: anulado })).rejects.toThrow(/pago_nace_vigente/);
    const fila = await filaDelPago(base, '100.00');
    await expect(como(base, quien.tercera, (sql) => insertar(sql, 'pagos_de_retenciones', fila))).rejects.toThrow(
      /renglones_no_concuerdan/,
    );
  });

  it('no se le agregan renglones en otra instrucción ni en otra transacción', async () => {
    const fila = await filaDelPago(base, '100.00');
    const enDos = como(base, quien.tercera, async (sql) => {
      const { id } = await insertar<{ id: string }>(sql, 'pagos_de_retenciones', fila);
      await insertarRenglones(sql, filasDeRenglones(base, id, [{ monto: '100.00' }]));
      await sql('set constraints all immediate');
      await insertarRenglones(sql, filasDeRenglones(base, id, [{ monto: '1.00' }]));
    });
    await expect(enDos).rejects.toThrow(/renglones_no_concuerdan|renglones_de_retencion_linea_unico/);

    const pagoId = await pagar(base, { renglones: [{ monto: '10.00' }] });
    const despues = como(base, quien.tercera, (sql) =>
      insertarRenglones(sql, filasDeRenglones(base, pagoId, [{ monto: '1.00' }])),
    );
    await expect(despues).rejects.toThrow(/pago_ya_registrado/);
  });

  it('quién anuló lo pone la base y uno anulado no revive', async () => {
    const pagoId = await pagar(base);
    const escribir = (cambio: string) =>
      como(base, quien.una, (sql) => sql(`update planilla.pagos_de_retenciones set ${cambio} where id = $1`, [pagoId]));

    await expect(escribir(`anulado_por = '${quien.una}'`)).rejects.toThrow(/permission denied/);
    await expect(anularPago(base, pagoId)).resolves.toEqual([{ anulado_por: quien.tercera }]);
    await expect(escribir("estado = 'vigente'")).rejects.toThrow(/pago_no_se_reescribe/);
  });

  it('la aplicación no escribe quién autorizó la entrega', async () => {
    await como(base, quien.una, (sql) =>
      sql(`update planilla.ordenes_de_embargo set receptor_autorizado_por = $2 where descuento_id = $1`, [
        base.embargoId,
        quien.una,
      ]),
    ).catch(() => undefined);

    const [orden] = await comoPropietario(
      'select receptor_autorizado_por from planilla.ordenes_de_embargo where descuento_id = $1',
      [base.embargoId],
    );
    expect(orden).toEqual({ receptor_autorizado_por: null });
  });
});

describe('cuánto y cuándo', () => {
  it('dos pagos a la vez: solo pasa uno, sin el candado del caso de uso', async () => {
    const resultados = await Promise.allSettled([pagar(base), pagar(base)]);

    expect(resultados.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
  });

  it('con pagos vigentes la planilla no se anula', async () => {
    await pagar(base);

    const anulada = await base.aprobador.post(`${RUTA_DE_PLANILLAS}/${base.planillaId}/anular`, {
      motivo: 'Se calculó mal',
    });

    expect(JSON.stringify(anulada.cuerpo)).toContain('planilla_con_descuentos_por_revisar');
  });

  it('ni futuro ni anterior al devengo, ni a quien no dice la orden', async () => {
    await expect(pagar(base, { cambios: { fecha: '2026-03-01' } })).rejects.toThrow(/pago_con_fecha_invalida/);
    await expect(pagar(base, { cambios: { fecha: '2030-01-01' } })).rejects.toThrow(/pago_con_fecha_invalida/);
    await expect(pagar(base, { cambios: { receptor: 'Otra persona' } })).rejects.toThrow(
      /entrega_distinta_de_la_orden/,
    );
  });
});

describe('lo que detiene a toda la orden', () => {
  it.each([
    [{ tipo: 'no_pagar' }, /orden_de_no_pagar/],
    [{ tipo: 'no_pagar', monto_alcanzado: '50.00' }, /orden_de_no_pagar/],
    [{ tipo: 'sobre_lo_retenido', destino_de_lo_retenido: 'devolver_al_trabajador', firmeza: 'consta' }, /destino_no/],
    [{ tipo: 'sobre_lo_retenido', destino_de_lo_retenido: 'entregar_al_juzgado' }, /destino_no_deja_pagar/],
  ])('%j', async (resolucion, rechazo) => {
    await registrar(base, resolucion);

    await expect(pagar(base)).rejects.toThrow(rechazo);
  });

  it('con una cifra de no pagar sale lo que queda por encima', async () => {
    await registrar(base, { tipo: 'no_pagar', monto_alcanzado: '40.00' });

    await expect(pagar(base, { renglones: [{ monto: '60.00' }] })).resolves.toBeTruthy();
  });

  it('quien registró un destino no la anula habiendo dinero, y reemplazarla no le deja pagar (R3)', async () => {
    const devolver = { tipo: 'sobre_lo_retenido', destino_de_lo_retenido: 'devolver_al_trabajador' };
    const id = await registrar(base, { ...devolver, firmeza: 'consta' });
    const anular = como(base, quien.una, (sql) =>
      sql(
        `update planilla.resoluciones_de_embargos set anulada_en = now(), motivo_de_anulacion = 'Se anotó mal'
          where id = $1`,
        [id],
      ),
    );
    await expect(anular).rejects.toThrow(/resolucion_la_anula_otra_persona/);

    const entregar = { tipo: 'sobre_lo_retenido', destino_de_lo_retenido: 'entregar_al_acreedor' };
    await registrar(base, { ...entregar, recibida_el: '2026-03-13' });
    const cambios = { coincidencias: ['registro_el_destino'] };

    await expect(pagar(base, { usuarioId: quien.una, cambios })).rejects.toThrow(/paga_otra_persona/);
  });
});

describe('devolver y pagar lo mismo', () => {
  it('devuelto primero, el pago se rechaza aunque después se mande entregar', async () => {
    const ayer = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(Date.now() - 86_400_000);
    const resolucionId = await registrarLevantamiento(base.cuenta.propietario, base.embargoId, {
      fecha: ayer,
      recibidaEl: ayer,
    });
    const pedida = await pedirDevolucion(base.cuenta.propietario, base.embargoId, { resolucionId, monto: '100.00' });
    expect((await resolverSolicitud(base.autorizador, pedida.cuerpo.id)).estado).toBe(200);
    expect((await reintegrarEmbargo(base, { monto: '100.00' })).estado).toBe(201);
    const entregar = { tipo: 'sobre_lo_retenido', destino_de_lo_retenido: 'entregar_al_acreedor' };
    await registrar(base, { ...entregar, fecha: ayer, recibida_el: new Date() });

    await expect(pagar(base)).rejects.toThrow(/pago_excede_lo_retenido|pago_de_lo_devuelto/);
  });
});
