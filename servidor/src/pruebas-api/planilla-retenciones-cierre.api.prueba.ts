/**
 * PL-EMB-1, paso 5a (§43.16 G): la resolución del cierre queda fija (M1), nombrar no es levantar (M2), a quién favorece
 * una resolución (R1) y la entrega que cambia después de liberar (C2, R8).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { registrarLevantamiento, resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { codigoDe, otraOrden } from './planilla-embargos-reintegro.soporte.js';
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
let base: Retencion;
let otraId: string;

beforeAll(async () => {
  base = await prepararRetencion(entorno, 'Cierre de retenciones');
  otraId = (await otraOrden(base)).id;
});

const terminar = (descuentoId: string, resolucionId?: string) =>
  base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${descuentoId}/terminar`, {
    motivo: 'El juzgado levantó la orden',
    ...(resolucionId ? { resolucionId } : {}),
  });

const nombrando = (favoreceAEsta: boolean, favorecida: boolean) => ({
  favoreceAEsta,
  otrasOrdenes: [{ descuentoId: otraId, favorecida }],
});

describe('a quién favorece una resolución (R1)', () => {
  it.each([
    [true, false, true],
    [false, true, false],
  ])('favorece a la ficha %s y a la nombrada %s', async (ficha, nombrada, libera) => {
    await limpiar(base);
    const resolucionId = await registrarLevantamiento(base.cuenta.propietario, base.embargoId, {
      tipo: 'reparto',
      destinoDeLoRetenido: null,
      firmeza: null,
      ...nombrando(ficha, nombrada),
    });
    const solicitud = solicitarLiberacion(base, resolucionId, '40.00');

    if (libera) await expect(solicitud).resolves.toBeTruthy();
    else await expect(solicitud).rejects.toThrow(/resolucion_no_favorece/);
  });

  it('decir a quién favorece va solo cuando nombra otras', async () => {
    const ruta = `${RUTA_DE_DESCUENTOS}/${base.embargoId}/resoluciones`;
    const respuesta = await base.cuenta.propietario.post(ruta, {
      tipo: 'reparto',
      numero: 'R-1',
      fecha: '2026-03-10',
      recibidaEl: '2026-03-12',
      recibidaPor: 'Ana Pérez, oficina',
      favoreceAEsta: true,
    });

    expect(codigoDe(respuesta)).toBe('resolucion_invalida');
  });
});

describe('la entrega que cambia después de liberar', () => {
  it('la liberación deja de servir y quien autorizó la entrega queda anotado, hasta que otro la fija', async () => {
    await limpiar(base);
    const solicitud = await solicitarLiberacion(base, await registrar(base), '40.00');
    await autorizar(base, solicitud);
    const pedido = await base.cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/entrega`, {
      entregaOrdenada: 'al_juzgado',
      receptorOrdenado: 'Tesorería del juzgado',
      resolucionId: await registrarLevantamiento(base.cuenta.propietario, base.embargoId, {
        tipo: 'entrega',
        destinoDeLoRetenido: null,
        firmeza: null,
      }),
      motivo: 'El juzgado manda entregarlo allí',
    });
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBeLessThan(300);
    const bandeja = await base.autorizador.get('/api/planilla/autorizaciones-de-embargos?estado=solicitada');
    const cambio = (bandeja.cuerpo as Array<{ id: string; tipo: string }>).find((s) => s.tipo === 'cambiar_entrega');
    expect((await resolverSolicitud(base.autorizador, cambio!.id)).estado).toBe(200);
    const orden = () =>
      comoPropietario<{ receptor_autorizado_por: string | null }>(
        'select receptor_autorizado_por from planilla.ordenes_de_embargo where descuento_id = $1',
        [base.embargoId],
      );
    expect((await orden())[0]!.receptor_autorizado_por).not.toBeNull();

    const renglon = { monto: '40.00', disputa: '40.00', autorizacionId: solicitud };
    await expect(pagar(base, { renglones: [renglon] })).rejects.toThrow(/liberacion_ya_no_sirve/);
  });
});

describe('terminar la orden', () => {
  it('pide la resolución de su propia ficha', async () => {
    await limpiar(base);
    const ajena = await registrarLevantamiento(base.cuenta.propietario, otraId, {
      favoreceAEsta: false,
      otrasOrdenes: [{ descuentoId: base.embargoId, favorecida: false }],
    });

    expect(codigoDe(await terminar(base.embargoId))).toBe('resolucion_requerida');
    expect(codigoDe(await terminar(base.embargoId, ajena))).toBe('resolucion_de_otra_orden');
    await expect(
      como(base, quien.una, (sql) =>
        sql(
          `insert into planilla.autorizaciones_de_embargos (empresa_id, descuento_id, localidad_id, grupo_de_pago_id,
              tipo, motivo, resolucion_id, cambio)
            values ($1, $2, $3, $4, 'terminar', 'El juzgado levantó la orden', $5,
              '{"anterior": {"estado": "vigente"}, "nuevo": {"estado": "terminado"}}')`,
          [base.cuenta.empresaId, base.embargoId, base.linea.localidad_id, base.linea.grupo_de_pago_id, ajena],
        ),
      ),
    ).rejects.toThrow(/resolucion_de_otra_orden/);
  });

  it('guarda la resolución del cierre y ya no cambia, ni sustenta una anulación (M1)', async () => {
    await limpiar(base);
    const resolucionId = await registrarLevantamiento(base.cuenta.propietario, base.embargoId);
    expect((await terminar(base.embargoId, resolucionId)).estado).toBe(200);
    const bandeja = await base.autorizador.get('/api/planilla/autorizaciones-de-embargos?estado=solicitada');
    const [pendiente] = bandeja.cuerpo as Array<{ id: string }>;
    expect((await resolverSolicitud(base.autorizador, pendiente!.id)).estado).toBe(200);

    const [fila] = await comoPropietario(
      'select resolucion_de_cierre_id as r from planilla.descuentos_programados where id = $1',
      [base.embargoId],
    );
    expect(fila).toEqual({ r: resolucionId });
    const quitar = como(base, quien.otra, (sql) =>
      sql('update planilla.descuentos_programados set resolucion_de_cierre_id = null where id = $1', [base.embargoId]),
    );
    await expect(quitar).rejects.toThrow(/causa_del_cierre_fija/);
    const anular = como(base, quien.otra, (sql) =>
      sql(
        `update planilla.resoluciones_de_embargos set anulada_en = now(), motivo_de_anulacion = 'Se anotó mal'
          where id = $1`,
        [resolucionId],
      ),
    );
    await expect(anular).rejects.toThrow(/resolucion_sustenta_un_cierre|resolucion_en_uso/);
  });
});
