/** PRO-2: quién ve y anota los lotes, y anularlos. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { aprobarAjuste, rechazarAjuste, salidaEspecial } from './soporte/escenario-de-ajustes.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import {
  FECHA,
  ORDENES,
  anotar,
  anular,
  lote,
  loteA2,
  prepararLotes,
  saldoDe,
  usuarioConBodegas,
} from './soporte/escenario-de-lotes.js';
import { prepararMermelada } from './soporte/escenario-de-mermelada.js';
import { prepararProduccion, RECETAS, type EscenarioDeProduccion } from './soporte/escenario-de-produccion.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeProduccion;
let aprobador: ClienteApi;

beforeAll(async () => {
  ({ e, aprobador } = await prepararLotes(entorno, 'anulacion'));
});

const propietario = () => e.cuenta.propietario;

const usuarioConNombre = (nombres: string, permisos: string[], bodegaIds: string[]) =>
  usuarioConBodegas(entorno, e, { nombres, permisos, bodegaIds });

describe('quién ve y quién anota', () => {
  it('sin una de las dos bodegas no se anota ni se ve', async () => {
    const m = await prepararMermelada(e);
    const otraBodega = await crearBodega(propietario());
    const { orden } = await anotar(propietario(), lote(e, m));
    const ajeno = await usuarioConNombre(
      'Carlos',
      ['produccion.ordenes.ver', 'produccion.ordenes.crear'],
      [otraBodega],
    );

    const intento = await ajeno.post(ORDENES, lote(e, m, { bodegaDeProductoId: otraBodega }));

    expect(intento.estado).toBe(404);
    expect((await ajeno.get(`${ORDENES}/${orden.id}`)).estado).toBe(404);
    expect((await ajeno.get(ORDENES)).cuerpo).toEqual([]);
  });

  it('otra empresa no lo ve ni lo anula', async () => {
    const otra = await prepararProduccion(entorno, 'lotesajenos');
    const m = await prepararMermelada(e);
    const { orden } = await anotar(propietario(), lote(e, m));

    expect((await otra.cuenta.propietario.get(`${ORDENES}/${orden.id}`)).estado).toBe(404);
    expect((await anular(otra.cuenta.propietario, orden.id)).estado).toBe(404);
  });

  it('quien no ve costos anota y no recibe un solo monto, tampoco en la auditoría', async () => {
    const m = await prepararMermelada(e);
    const permisos = ['produccion.ordenes.ver', 'produccion.ordenes.crear', 'produccion.ordenes.anular'];
    const cocinera = await usuarioConNombre('Dora', permisos, [e.bodegaId]);

    const conGas = await cocinera.post(ORDENES, lote(e, m, { gastosIndirectos: '1.00' }));
    const { orden } = await anotar(cocinera, lote(e, m));
    const anulado = await anular(cocinera, orden.id);

    expect(conGas.estado).toBe(403);
    expect(JSON.stringify([orden, anulado.cuerpo])).not.toMatch(/costo|manoDeObra|1300/);
    const [rastro] = await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where recurso = 'produccion.ordenes' and registro_id = $1`,
      [orden.id],
    );
    expect(rastro?.accion).toBe('anular');
  });
});

describe('anular un lote', () => {
  it('devuelve los ingredientes y rechaza la pérdida por aprobar', async () => {
    const m = await prepararMermelada(e);
    const { orden } = await anotar(propietario(), loteA2(e, m));

    const respuesta = await anular(propietario(), orden.id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.orden).toMatchObject({ estado: 'anulada', perdidas: [{ estado: 'rechazado' }] });
    expect(await saldoDe(m.fresa)).toMatchObject({ cantidad: '200.0000' });
    expect(await saldoDe(m.producto)).toMatchObject({ cantidad: '0.0000' });
    expect((await anular(propietario(), orden.id)).cuerpo.error.codigo).toBe('lote_ya_anulado');
  });

  it('con la pérdida aprobada exige poder anular ajustes, y sin eso no se anula nada', async () => {
    const m = await prepararMermelada(e);
    const { orden } = await anotar(propietario(), loteA2(e, m));
    await aprobarAjuste(aprobador, orden.perdidas[0].ajusteId);
    const permisos = ['produccion.ordenes.ver', 'produccion.ordenes.anular'];
    const sinAjustes = await usuarioConNombre('Elsa', permisos, [e.bodegaId]);

    expect((await anular(sinAjustes, orden.id)).estado).toBe(403);
    expect((await propietario().get(`${ORDENES}/${orden.id}`)).cuerpo.estado).toBe('terminada');
    // Quien lo anotó no anula su propia pérdida aprobada: lo hace otra persona.
    expect((await anular(propietario(), orden.id)).estado).toBe(422);
    const otraPersona = await usuarioConNombre('Fidel', [...permisos, 'inventarios.ajustes.anular'], [e.bodegaId]);
    expect((await anular(otraPersona, orden.id)).estado).toBe(200);
    expect(await saldoDe(m.fresa)).toMatchObject({ cantidad: '200.0000' });
  });

  it('no se anula si el producto ya salió de la bodega', async () => {
    const m = await prepararMermelada(e);
    const { orden } = await anotar(propietario(), lote(e, m));
    const renglon = { articuloId: m.producto, loteId: orden.loteId, unidadId: null, costoTotal: null, cantidad: '10' };
    const salida = await salidaEspecial(propietario(), {
      ...{ bodegaId: e.bodegaId, articuloId: m.producto, cantidad: '10', fecha: FECHA },
      cambios: { renglones: [renglon] },
    });
    expect(salida.estado, JSON.stringify(salida.cuerpo)).toBe(201);

    const respuesta = await anular(propietario(), orden.id);

    expect(respuesta.cuerpo.error.codigo).toBe('producto_ya_usado');
    expect(await saldoDe(m.fresa)).toMatchObject({ cantidad: '125.0000' });
  });

  it('dos anulaciones a la vez dejan una sola', async () => {
    const m = await prepararMermelada(e);
    const { orden } = await anotar(propietario(), lote(e, m));

    const respuestas = await Promise.all([anular(propietario(), orden.id), anular(propietario(), orden.id)]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([200, 422]);
    expect(await saldoDe(m.fresa)).toMatchObject({ cantidad: '200.0000' });
  });

  it('la pérdida rechazada se ve en el lote; y la receta con lotes no se elimina', async () => {
    const m = await prepararMermelada(e);
    const { orden } = await anotar(propietario(), loteA2(e, m));
    await rechazarAjuste(aprobador, orden.perdidas[0].ajusteId);

    const ficha = await propietario().get(`${ORDENES}/${orden.id}`);
    const borrado = await propietario().delete(`${RECETAS}/${m.recetaId}`);

    expect(ficha.cuerpo.perdidaRechazada).toBe(true);
    expect(borrado.cuerpo.error).toMatchObject({ codigo: 'en_uso' });
  });
});
