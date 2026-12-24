/** PL-EMB-1, paso 5b (§43.16 G): dos usuarios, el destino registrado y lo que no es embargo. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { aprobarSemana, codigoDe } from './planilla-embargos-reintegro.soporte.js';
import {
  PERMISOS_DE_CAJERO,
  lineasPorPagar,
  pagarPorApi,
  porTransferencia,
  prepararPagoDeRetencion,
  usuarioDeRetenciones,
  RUTA_DE_PAGOS_DE_RETENCIONES as PAGOS,
} from './planilla-retenciones-pago.soporte.js';

const entorno = usarEntornoApi();
let base: Awaited<ReturnType<typeof prepararPagoDeRetencion>>;

beforeAll(async () => {
  base = await prepararPagoDeRetencion(entorno, 'Dos personas al pagar');
});

const DESTINO = {
  tipo: 'sobre_lo_retenido',
  numero: 'R-7',
  fecha: '2026-03-10',
  recibidaEl: '2026-03-12',
  recibidaPor: 'Ana Pérez, oficina',
  destinoDeLoRetenido: 'entregar_al_acreedor',
};

describe('quien registró el destino no paga', () => {
  it('otra persona la registra de nuevo y la primera queda libre', async () => {
    const quien = await usuarioDeRetenciones(entorno, {
      base,
      nombres: 'Destino',
      permisos: [...PERMISOS_DE_CAJERO, 'planilla.descuentos.ver', 'planilla.descuentos.editar'],
    });
    const resoluciones = `${RUTA_DE_DESCUENTOS}/${base.embargoId}/resoluciones`;
    const primera = await quien.post(resoluciones, DESTINO);
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);

    const frenado = await quien.post(PAGOS, porTransferencia(base, [base.linea.id]));
    expect(codigoDe(frenado)).toBe('paga_otra_persona');

    expect((await base.cuenta.propietario.post(resoluciones, DESTINO)).estado).toBe(201);
    const pago = await pagarPorApi(quien, porTransferencia(base, [base.linea.id]));
    expect(pago.separacion).toBe('cumplida');
  });

  it('quien además aprobó la planilla paga solo con «avisar» y su motivo', async () => {
    await aprobarSemana(base, 1);
    const aprobador = await usuarioDeRetenciones(entorno, {
      base,
      nombres: 'Quienaprueba',
      permisos: [...PERMISOS_DE_CAJERO, 'planilla.planillas.aprobar'],
    });
    await aprobarSemana({ ...base, aprobador }, 2);
    const lineas = await lineasPorPagar(base.cajero);
    const suya = lineas.at(-1)!.lineaId;
    const cuerpo = porTransferencia(base, [suya], { motivoDeSeparacion: 'No hay otra persona hoy' });

    expect(codigoDe(await aprobador.post(PAGOS, cuerpo))).toBe('paga_otra_persona');
    await base.separacion('avisar');
    const pago = await pagarPorApi(aprobador, cuerpo);

    expect(pago).toMatchObject({ separacion: 'excepcion', coincidencias: ['aprobo_la_planilla'] });
    await base.separacion('bloquear');
  });
});

describe('lo que no es embargo', () => {
  it('se entrega al beneficiario a su nombre, sin separación de funciones de embargos', async () => {
    const sindicato = await crearTerceroDePrueba(base.cuenta.propietario, 'Sindicato de prueba');
    await crearDescuento(
      base.cuenta.propietario,
      prestamoDe(base.escenario, { clase: 'cuota_sindical', beneficiarioTerceroId: sindicato, cuota: '15.00' }),
    );
    await aprobarSemana(base, 3);
    const cuota = (await lineasPorPagar(base.cuenta.propietario)).find(({ clase }) => clase === 'cuota_sindical')!;
    const embargo = (await lineasPorPagar(base.cuenta.propietario)).find(({ clase }) => clase !== 'cuota_sindical')!;

    const mezclado = await base.cajero.post(PAGOS, porTransferencia(base, [cuota.lineaId, embargo.lineaId]));
    expect(codigoDe(mezclado)).toBe('pago_de_retencion_invalido');

    const pago = await pagarPorApi(base.cuenta.propietario, porTransferencia(base, [cuota.lineaId]));
    expect(pago).toMatchObject({
      deEmbargo: false,
      monto: '15.00',
      entrega: 'al_beneficiario',
      receptor: 'Sindicato de prueba',
      coincidencias: [],
    });
  });

  it('dos pedidos a la vez sobre la misma línea: solo uno paga', async () => {
    const [linea] = await lineasPorPagar(base.cajero);
    const cuerpo = porTransferencia(base, [linea!.lineaId]);

    const respuestas = await Promise.all([base.cajero.post(PAGOS, cuerpo), base.cajero.post(PAGOS, cuerpo)]);

    expect(respuestas.map(({ estado }) => estado).sort()).toEqual([201, 422]);
  });
});

describe('con Bancos apagado', () => {
  it('no hay transferencia; en efectivo o con cheque se paga y se avisa de la caja', async () => {
    const [linea] = await lineasPorPagar(base.cajero);
    const apagado = await entorno.soporte.delete(`/api/plataforma/cuentas/${base.cuenta.cuentaId}/modulos/bancos`);
    expect(apagado.estado, JSON.stringify(apagado.cuerpo)).toBeLessThan(300);

    const transferencia = await base.cajero.post(PAGOS, porTransferencia(base, [linea!.lineaId]));
    expect(codigoDe(transferencia)).toBe('requiere_bancos');

    const pago = await pagarPorApi(base.cajero, {
      lineaIds: [linea!.lineaId],
      forma: 'sin_banco',
      medioReal: 'cheque',
      pagador: 'La administración',
    });
    expect(pago).toMatchObject({ forma: 'sin_banco', movimientoId: null, medioReal: 'cheque' });
    expect(pago.avisos.map(({ codigo }: { codigo: string }) => codigo)).toContain('salida_de_caja_por_pasar_al_banco');

    const anulador = await usuarioDeRetenciones(entorno, {
      base,
      nombres: 'Anulador',
      permisos: [...PERMISOS_DE_CAJERO, 'planilla.retenciones.anular'],
    });
    const anulado = await anulador.post(`${PAGOS}/${pago.id}/anular`, { motivo: 'Se anotó por equivocación' });
    expect(JSON.stringify(anulado.cuerpo.avisos)).toContain('deshacer también esa partida');
  });
});
