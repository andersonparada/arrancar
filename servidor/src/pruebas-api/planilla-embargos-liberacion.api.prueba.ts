/** PL-EMB-1, paso 6a (§43.16 G): pedir, autorizar, retirar y quitar la liberación de lo frenado. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario, sinDisparador } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { PERMISOS_PARA_AUTORIZAR, registrarLevantamiento } from './soporte/devolucion-de-embargo.js';
import { crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { codigoDe } from './planilla-embargos-reintegro.soporte.js';
import {
  autorizacionesDe,
  autorizarLiberacion,
  BANDEJA,
  huellaDe,
  liberacionesDe,
  lineaEnLaLista,
  pedirLiberacion,
  prepararLineaFrenada,
  registrarSobreLoRetenido,
  resolucionSobreLoRetenido,
  retirar,
  type LineaFrenada,
} from './planilla-embargos-liberacion.soporte.js';

const entorno = usarEntornoApi();
let base: LineaFrenada;
let x: ClienteApi;
let y: ClienteApi;

beforeAll(async () => {
  base = await prepararLineaFrenada(entorno, 'Liberar lo frenado');
  x = base.cuenta.propietario;
  y = await crearUsuarioConPermisos(entorno, base.cuenta, {
    nombres: 'Segunda',
    apellidos: 'Persona',
    permisos: [
      ...PERMISOS_PARA_AUTORIZAR,
      'planilla.descuentos.editar',
      'planilla.retenciones.ver',
      'planilla.retenciones.solicitar_liberacion',
    ],
  });
});

describe('pedir la liberación', () => {
  it('lo de una orden que la resolución no nombra sigue frenado', async () => {
    expect((await lineaEnLaLista(x, base.linea.id)).enDisputa).toBe(base.linea.monto);
    const sinNombrar = await registrarLevantamiento(x, base.embargoId, {
      tipo: 'sobre_lo_retenido',
      destinoDeLoRetenido: 'entregar_al_acreedor',
      firmeza: null,
    });

    const pedida = await pedirLiberacion(x, base, { resolucionId: sinNombrar });

    expect(codigoDe(pedida)).toBe('liberacion_excede_la_linea');
    expect(await autorizacionesDe(base)).toEqual([]);
  });

  it('con una que favorece a la otra orden se rechaza', async () => {
    const resolucionId = await registrarSobreLoRetenido(x, base, false);

    const pedida = await pedirLiberacion(x, base, { resolucionId });

    expect(codigoDe(pedida)).toBe('resolucion_no_favorece');
  });
});

describe('dos personas: quien puso el receptor y quien registra la resolución', () => {
  let solicitudId: string;

  it('ninguna puede autorizar, y a quien pide se le avisa', async () => {
    const resolucionId = await registrarSobreLoRetenido(y, base);

    const pedida = await pedirLiberacion(y, base, { resolucionId });

    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    expect(pedida.cuerpo).toMatchObject({
      tipo: 'liberar',
      enDisputaMedido: base.linea.monto,
      avisos: [{ codigo: 'aviso_quien_fijo_el_receptor' }],
    });
    solicitudId = pedida.cuerpo.id;
    expect(codigoDe(await autorizarLiberacion(x, solicitudId))).toBe('fijo_el_receptor');
    expect(codigoDe(await autorizarLiberacion(y, solicitudId))).toBe('autoriza_otra_persona');
  });

  it('con una pendiente no se pide otra: primero se retira', async () => {
    const resolucionId = await registrarSobreLoRetenido(x, base);
    expect(codigoDe(await pedirLiberacion(x, base, { resolucionId }))).toBe('solicitud_ya_pendiente');

    expect((await retirar(y, solicitudId)).estado).toBe(200);
  });

  it('quien puso el receptor registra otra vez con el mismo número, pide, y la otra autoriza', async () => {
    const resolucionId = await registrarSobreLoRetenido(x, base);
    const pedida = await pedirLiberacion(x, base, { resolucionId });
    expect(pedida.cuerpo.avisos).toEqual([]);
    solicitudId = pedida.cuerpo.id;

    const autorizada = await autorizarLiberacion(y, solicitudId);

    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
    const liberada = await lineaEnLaLista(y, base.linea.id);
    expect(liberada.liberada.monto).toBe(base.linea.monto);
    // Autorizado y sin pagar ya no está frenado, aunque siga contando como disputado.
    expect(liberada).toMatchObject({ enDisputa: base.linea.monto, frenado: '0.00', frenos: [] });
  });

  it('de cada liberación se lee cuánto y qué órdenes nombraba su resolución', async () => {
    expect(await liberacionesDe(base, x)).toEqual([
      { monto: base.linea.monto, nombradas: [base.embargoId, base.delanteId].sort() },
    ]);
  });

  it('lo autorizado que sirve ya no se puede pedir otra vez (R9)', async () => {
    const resolucionId = await registrarSobreLoRetenido(x, base);

    const pedida = await pedirLiberacion(x, base, { resolucionId, monto: '0.01' });

    expect(codigoDe(pedida)).toBe('liberacion_excede_la_linea');
  });

  it('si cambia a quién se entrega, la bandeja dice que ya no sirve y se puede quitar entre dos', async () => {
    await sinDisparador('planilla.ordenes_de_embargo', 'all', () =>
      comoPropietario(
        `update planilla.ordenes_de_embargo set receptor_ordenado = 'Otro Receptor 99' where descuento_id = $1`,
        [base.embargoId],
      ),
    );
    const autorizadas = await y.get(`${BANDEJA}?estado=autorizada`);
    expect(autorizadas.cuerpo).toMatchObject([{ id: solicitudId, yaNoSirve: true, sePuedeQuitar: true }]);

    const quitar = await x.post(`${BANDEJA}/${solicitudId}/quitar`, { motivo: 'Cambió a quién se entrega' });
    expect(quitar.estado, JSON.stringify(quitar.cuerpo)).toBe(201);
    expect((await y.post(`${BANDEJA}/${quitar.cuerpo.id}/resolver`, { decision: 'autorizar' })).estado).toBe(200);

    expect((await autorizacionesDe(base)).map(({ tipo, estado }) => [tipo, estado])).toContainEqual([
      'liberar',
      'sin_efecto',
    ]);
  });
});

describe('la huella de lo revisado', () => {
  let solicitudId: string;

  beforeAll(async () => {
    const resolucionId = await registrarLevantamiento(x, base.embargoId, resolucionSobreLoRetenido(base));
    solicitudId = (await pedirLiberacion(x, base, { resolucionId })).cuerpo.id;
  });

  it('quien autoriza ve receptor, cuenta, quién lo puso y las demás órdenes', async () => {
    const detalle = await y.get(`${BANDEJA}/${solicitudId}`);

    expect(detalle.cuerpo.loRevisado).toMatchObject({
      receptorOrdenado: 'Otro Receptor 99',
      trasElCese: false,
      periodoDesde: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      periodoHasta: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      otrasOrdenes: [{ descuentoId: base.delanteId }],
    });
    expect(detalle.cuerpo.loRevisado.fijadoPorNombre).toBeTruthy();
    expect(detalle.cuerpo.loRevisado.otrasOrdenes[0].registradaPorNombre).toBeTruthy();
  });

  it('cambia con el receptor: hay que ver los datos otra vez', async () => {
    const vista = await huellaDe(y, solicitudId);
    await sinDisparador('planilla.ordenes_de_embargo', 'all', () =>
      comoPropietario(
        `update planilla.ordenes_de_embargo set receptor_ordenado = 'Otro Receptor 100' where descuento_id = $1`,
        [base.embargoId],
      ),
    );

    const autorizada = await autorizarLiberacion(y, solicitudId, vista);

    expect(codigoDe(autorizada)).toBe('datos_cambiados_al_autorizar');
  });

  it('cambia con una orden nueva', async () => {
    const vista = await huellaDe(y, solicitudId);
    await crearDescuento(
      x,
      embargoDe(base.escenario, { expediente: '01234-2026-00088', fechaDeNotificacion: '2026-03-20' }),
    );

    expect(codigoDe(await autorizarLiberacion(y, solicitudId, vista))).toBe('datos_cambiados_al_autorizar');
  });

  it('sin la casilla no autoriza', async () => {
    const autorizada = await y.post(`${BANDEJA}/${solicitudId}/resolver`, {
      decision: 'autorizar',
      huellaDeLoRevisado: await huellaDe(y, solicitudId),
    });

    expect(codigoDe(autorizada)).toBe('falta_revisar_el_documento');
  });
});
