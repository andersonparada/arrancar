/**
 * PL-EMB-1, 3a (`docs/modulos/diseno-planilla.md` §43.6): la entrega, la fecha de recepción y los datos del oficio de una
 * orden que una planilla aprobada ya aplicó.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { dejarComoRellenada, filaDeLaOrden } from './planilla-embargos-oficio.soporte.js';
import { codigoDe, prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';
import { autorizada, avisosDe, herramientasDe, oficioCompleto } from './planilla-embargos-correcciones.soporte.js';

const entorno = usarEntornoApi();
const AL_JUZGADO = { entregaOrdenada: 'al_juzgado', receptorOrdenado: 'Juzgado Primero de Familia' };
let base: EmbargoRetenido;
let uso: ReturnType<typeof herramientasDe>;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Orden aplicada');
  uso = herramientasDe(base);
});

const renombrar = (nombre: string) =>
  comoPropietario('update terceros.terceros set nombre_mostrar = $2 where id = $1', [base.escenario.terceroId, nombre]);

describe('cambiar la entrega de una orden aplicada', () => {
  it('queda por autorizar, la base no la deja sin eso y otra persona la aplica', async () => {
    const pedido = await uso.cambiar(base.embargoId, 'entrega', AL_JUZGADO);
    const antes = await uso.ficha(base.embargoId);
    await expect(uso.escribir('ordenes_de_embargo', base.embargoId, "entrega_ordenada = 'al_juzgado'")).rejects.toThrow(
      /entrega_sin_autorizar/,
    );
    const [solicitud] = await uso.pendientes(base.embargoId);

    autorizada(await uso.autorizar(solicitud!.id));

    expect(avisosDe(pedido)).toContain('queda_por_autorizar');
    expect(antes.orden.entregaOrdenada).toBe('al_beneficiario');
    expect(solicitud!.tipo).toBe('cambiar_entrega');
    expect((await uso.ficha(base.embargoId)).orden).toMatchObject(AL_JUZGADO);
  });

  it('pedir lo que ya dice se rechaza', async () => {
    const respuesta = await uso.cambiar(base.embargoId, 'entrega', AL_JUZGADO);

    expect(codigoDe(respuesta)).toBe('cambio_de_la_orden_invalido');
  });

  it('el nombre del beneficiario que cambió entre pedir y autorizar pide otra solicitud', async () => {
    await uso.cambiar(base.embargoId, 'entrega', { entregaOrdenada: 'al_beneficiario' });
    const [solicitud] = await uso.pendientes(base.embargoId);
    await renombrar('Beneficiario con otro nombre');

    const respuesta = await uso.autorizar(solicitud!.id);

    expect(codigoDe(respuesta)).toBe('autorizacion_desactualizada');
    autorizada(
      await base.autorizador.post(`/api/planilla/autorizaciones-de-embargos/${solicitud!.id}/resolver`, {
        decision: 'rechazar',
      }),
    );
  });
});

describe('corregir la recepción de una orden aplicada', () => {
  it('queda por autorizar y, autorizada, la fecha cambia', async () => {
    const pedido = await uso.cambiar(base.embargoId, 'recepcion', { fechaDeNotificacion: '2026-02-25' });
    const antes = await uso.ficha(base.embargoId);
    await expect(
      uso.escribir('descuentos_programados', base.embargoId, "fecha_de_notificacion = '2026-02-25'"),
    ).rejects.toThrow(/descuento_con_aplicaciones/);
    const [solicitud] = await uso.pendientes(base.embargoId);

    autorizada(await uso.autorizar(solicitud!.id));

    expect(avisosDe(pedido)).toContain('queda_por_autorizar');
    expect(antes.fechaDeNotificacion).toBe('2026-02-20');
    expect((await uso.ficha(base.embargoId)).fechaDeNotificacion).toBe('2026-02-25');
  });

  it('una fecha anterior a la del oficio se rechaza', async () => {
    const respuesta = await uso.cambiar(base.embargoId, 'recepcion', { fechaDeNotificacion: '2026-02-01' });

    expect(codigoDe(respuesta)).toBe('cambio_de_la_orden_invalido');
  });
});

describe('completar una orden rellenada que ya se aplicó', () => {
  it('guarda el oficio ya, y la entrega espera a otra persona', async () => {
    await dejarComoRellenada(base.embargoId);

    const pedido = await uso.cambiar(
      base.embargoId,
      'oficio',
      oficioCompleto({ fechaDeNotificacion: '2026-02-20', ...AL_JUZGADO }),
    );
    const antes = await filaDeLaOrden(base.embargoId);
    const [solicitud] = await uso.pendientes(base.embargoId);
    autorizada(await uso.autorizar(solicitud!.id));

    expect(avisosDe(pedido)).toContain('queda_por_autorizar');
    expect(antes).toMatchObject({ oficio_numero: 'O-2026-15', entrega_ordenada: null, por_completar: true });
    expect(await filaDeLaOrden(base.embargoId)).toMatchObject({
      entrega_ordenada: 'al_juzgado',
      por_completar: false,
    });
  });

  it('corregir solo quién la recibió es directo y queda en la auditoría', async () => {
    const respuesta = await uso.cambiar(
      base.embargoId,
      'oficio',
      oficioCompleto({ fechaDeNotificacion: '2026-02-20', ...AL_JUZGADO, recibidaPor: 'Luis Soto, gerencia' }),
    );
    const [entradas] = await comoPropietario<{ n: string }>(
      `select count(*)::text as n from core.auditoria
        where recurso = 'planilla.descuentos' and registro_id = $1 and accion = 'corregir'`,
      [base.embargoId],
    );

    expect(avisosDe(respuesta)).not.toContain('queda_por_autorizar');
    expect((await uso.ficha(base.embargoId)).orden.recibidaPor).toBe('Luis Soto, gerencia');
    expect(Number(entradas!.n)).toBeGreaterThan(0);
  });
});
