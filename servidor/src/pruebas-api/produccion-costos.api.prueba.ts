/** PRO-5: quién ve y quién puede poner al día, el aviso del cierre y lo que pasa con Producción apagada. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { salida } from './soporte/escenario-de-kardex.js';
import { FECHA, anotar, lote, prepararLotes, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import { prepararMermelada, type Mermelada } from './soporte/escenario-de-mermelada.js';
import {
  articulo,
  comprar,
  prepararProduccion,
  type EscenarioDeProduccion,
} from './soporte/escenario-de-produccion.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { crearReferencias } from './inventarios.soporte.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';

const COSTOS = '/api/produccion/costos';

const entorno = usarEntornoApi();
let e: EscenarioDeProduccion;

beforeAll(async () => {
  ({ e } = await prepararLotes(entorno, 'accesocostos'));
});

const propietario = () => e.cuenta.propietario;

async function loteAnotado(m: Mermelada): Promise<string> {
  return (await anotar(propietario(), lote(e, m))).orden.id;
}

const encarecerLaFresa = (m: Mermelada) => comprar(e, { articuloId: m.fresa, cantidad: '200', costoTotal: '1800.00' });

const pendientesDe = async (ordenId: string) => {
  const { pendientes } = (await propietario().get(COSTOS)).cuerpo;
  return (pendientes as { ordenId: string; monto: string }[]).filter((uno) => uno.ordenId === ordenId);
};

const usuario = (nombres: string, permisos: string[], bodegaIds: string[]) =>
  usuarioConBodegas(entorno, e, { nombres, permisos, bodegaIds });

describe('quién registra y quién pone al día', () => {
  it('quien compra no ve la bodega del lote: la diferencia se anota igual y él no recibe montos', async () => {
    const m = await prepararMermelada(e);
    const ordenId = await loteAnotado(m);
    const otraBodega = await crearBodega(propietario());
    const comprador = await usuario('Carlos', ['inventarios.entradas.crear', 'produccion.costos.ver'], [otraBodega]);

    const renglones = [{ articuloId: m.fresa, cantidad: '200', costoTotal: '1800.00' }];
    const respuesta = await entrada(comprador, { bodegaId: otraBodega, fecha: '2026-03-01', renglones });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(JSON.stringify(respuesta.cuerpo)).not.toContain('37.50');
    expect(await pendientesDe(ordenId)).toMatchObject([{ monto: '37.50' }]);
    const vacio = { pendientes: [], actualizaciones: [] };
    expect((await comprador.get(COSTOS)).cuerpo).toEqual({ ...vacio, veTodasLasBodegas: false });
  });

  it('poner al día y deshacer exigen ver todas las bodegas y su permiso', async () => {
    const m = await prepararMermelada(e);
    await loteAnotado(m);
    await encarecerLaFresa(m);
    const sinBodegas = await usuario('Dora', ['produccion.costos.actualizar'], [e.bodegaId]);
    const soloVe = await usuario('Elena', ['produccion.costos.ver'], [e.bodegaId]);
    const ruta = `${COSTOS}/actualizaciones/00000000-0000-4000-8000-000000000000/deshacer`;

    const poner = await sinBodegas.post(`${COSTOS}/poner-al-dia`);
    const deshacer = await sinBodegas.post(ruta, { motivo: 'No' });

    expect(poner.cuerpo.error.codigo).toBe('hace_falta_ver_todas_las_bodegas');
    expect(deshacer.cuerpo.error.codigo).toBe('hace_falta_ver_todas_las_bodegas');
    // Nombra el permiso como está en el catálogo: asignar las bodegas una por una no basta.
    expect(poner.cuerpo.error.mensaje).toContain('«Ver y usar todas las bodegas de la empresa»');
    expect((await soloVe.post(`${COSTOS}/poner-al-dia`)).estado).toBe(403);
    expect((await sinBodegas.get(COSTOS)).estado).toBe(403);
  });

  it('dos a la vez no cuentan lo mismo dos veces, y otra empresa no ve ni deshace nada', async () => {
    const m = await prepararMermelada(e);
    const ordenId = await loteAnotado(m);
    await encarecerLaFresa(m);

    const ambas = await Promise.all([1, 2].map(() => propietario().post(`${COSTOS}/poner-al-dia`)));

    expect(ambas.map((r) => r.estado)).toEqual([200, 200]);
    const { actualizaciones } = (await propietario().get(COSTOS)).cuerpo;
    const delLote = actualizaciones.filter((a: { ordenId: string }) => a.ordenId === ordenId);
    expect(delLote).toMatchObject([{ monto: '37.50', estado: 'vigente' }]);
    expect(await pendientesDe(ordenId)).toEqual([]);
    // La ficha dice lo que costó al guardar y lo que cuesta ahora.
    const { costos } = (await propietario().get(`/api/produccion/ordenes/${ordenId}`)).cuerpo;
    expect(costos).toMatchObject({ cambiosPuestosAlDia: '37.50', porPonerAlDia: '0.00' });
    expect(Number(costos.costoActual)).toBeCloseTo(Number(costos.costoTotal) + 37.5, 2);
    const ajena = (await prepararLotes(entorno, 'ajenacostos')).e.cuenta.propietario;
    expect((await ajena.get(COSTOS)).cuerpo).toEqual({ pendientes: [], actualizaciones: [], veTodasLasBodegas: true });
    const ruta = `${COSTOS}/actualizaciones/${delLote[0].id}/deshacer`;
    expect((await ajena.post(ruta, { motivo: 'Ajena' })).estado).toBe(404);
  });
});

describe('el cierre y el apagado', () => {
  it('diciembre no cierra con costos por poner al día', async () => {
    const otra = await prepararProduccion(entorno, 'cierrecostos');
    const cliente = otra.cuenta.propietario;
    const m = await prepararMermelada(otra);
    await anotar(cliente, lote(otra, m));
    await comprar(otra, { articuloId: m.fresa, cantidad: '200', costoTotal: '1800.00' });
    for (const mes of ['03', '04', '05', '06', '07', '08', '09', '10', '11']) {
      const cerrado = await cliente.post(`/api/inventarios/cierres/2026-${mes}-01/cerrar`, {});
      expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBeLessThan(300);
    }

    const revision = await cliente.get('/api/inventarios/cierres/2026-12-01/revision');

    expect(revision.cuerpo.puedeCerrar).toBe(false);
    expect(JSON.stringify(revision.cuerpo)).toContain('antes de cerrar diciembre');
  });

  it('no se apaga con costos pendientes; apagado, comprar no da error ni se ofrece nada', async () => {
    const m = await prepararMermelada(e);
    const ordenId = await loteAnotado(m);
    await encarecerLaFresa(m);
    const modulo = `/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/produccion`;

    const impedido = await entorno.soporte.delete(modulo);
    expect((await propietario().post(`${COSTOS}/poner-al-dia`)).estado).toBe(200);
    const apagado = await entorno.soporte.delete(modulo);

    expect(impedido.cuerpo.error.mensaje).toContain('costos por poner al día');
    expect(apagado.estado, JSON.stringify(apagado.cuerpo)).toBe(200);
    await comprar(e, { articuloId: m.fresa, cantidad: '100', costoTotal: '1200.00' });
    expect((await propietario().get(COSTOS)).estado).toBe(403);
    const revision = await propietario().get('/api/inventarios/cierres/2026-12-01/revision');
    expect(revision.estado).toBe(200);
    expect(JSON.stringify(revision.cuerpo)).not.toContain('producción');
    expect(await comoPropietario('select 1 from produccion.ordenes where id = $1', [ordenId])).toHaveLength(1);
  });

  it('una empresa sin Producción recalcula como siempre: ni diferencias ni eventos suyos', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      ...{ nombre: 'sinproduccion', usuario: 'propietariosinproduccion' },
      modulos: ['terceros', 'libro-de-compras', 'inventarios'],
    });
    const referencias = await crearReferencias(cuenta.propietario);
    const bodegaId = await crearBodega(cuenta.propietario);
    const unidades = { libra: referencias.unidadBaseId, unidad: '', gramo: '' };
    const sin = { cuenta, referencias, bodegaId, unidades };
    const harina = await articulo(sin, unidades.libra);
    await comprar(sin, { articuloId: harina, cantidad: '100', costoTotal: '800.00' });
    const renglones = [{ articuloId: harina, cantidad: '50' }];
    expect((await salida(cuenta.propietario, sin, { bodegaId, fecha: FECHA, renglones })).estado).toBe(201);

    await comprar(sin, { articuloId: harina, cantidad: '100', costoTotal: '1000.00' });

    const suyos = await comoPropietario(
      `select 1 from produccion.diferencias_de_costo where empresa_id = $1
       union all select 1 from core.registro_de_eventos where empresa_id = $1 and nombre like 'produccion.%'`,
      [cuenta.empresaId],
    );
    expect(suyos).toEqual([]);
  });
});
