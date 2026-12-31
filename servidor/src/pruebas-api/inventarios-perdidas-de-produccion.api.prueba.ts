/** PRO-0b: lo perdido al producir aparta la cantidad mientras espera, frena el cierre y el conteo, y se deshace. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import '../modulos/core/contratos/inventarios-perdidas.contratos.js';
import '../modulos/core/contratos/inventarios-produccion.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { AlmacenDelKardexDrizzle } from '../modulos/inventarios/infraestructura/persistencia/almacen-del-kardex.drizzle.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import {
  AJUSTES,
  aprobarAjuste,
  fijarVariable,
  prepararAjustes,
  rechazarAjuste,
  registrarAjuste,
  type EscenarioDeAjustesApi,
} from './soporte/escenario-de-ajustes.js';
import { cerrarMes, revisarMes } from './soporte/escenario-de-cierres.js';
import { abrirConteo } from './soporte/escenario-de-conteos.js';
import { crearArticulo, entrada, salida } from './soporte/escenario-de-kardex.js';
import { crearImagenPng } from './soporte/imagenes.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

type Ajuste = { id: string; origen: string };

const entorno = usarEntornoApi();
let a: EscenarioDeAjustesApi;
let operador: Operador;

beforeAll(async () => {
  a = await prepararAjustes(entorno, 'perdidasproduccion');
  operador = await operadorDeLaCuenta(a.e.cuenta);
});

afterAll(async () => {
  expect(await cuadreDelKardex(a.e.cuenta.empresaId)).toEqual([]);
});

const propietario = () => a.e.cuenta.propietario;

async function articuloCon(cantidad: string, fecha = '2026-03-27'): Promise<string> {
  const articuloId = await crearArticulo(propietario(), a.e.referencias);
  await comprar(articuloId, cantidad, fecha);
  return articuloId;
}

const comprar = async (articuloId: string, cantidad: string, fecha: string) => {
  const renglones = [{ articuloId, cantidad, costoTotal: '40.00' }];
  expect((await entrada(propietario(), { bodegaId: a.e.bodegaId, fecha, renglones })).estado).toBe(201);
};

const perder = (articuloId: string, cantidad: string, cambios: { puedeAprobar?: boolean; causa?: string } = {}) =>
  mediador.enviar(operador, 'inventarios.registrar_perdida_de_produccion', {
    bodegaId: a.e.bodegaId,
    fecha: '2026-03-28',
    observaciones: 'Lote de producción n.º 1',
    lineas: [{ articuloId, cantidad, causa: (cambios.causa ?? 'sin_causa_exceptuada') as 'caso_fortuito' }],
    puedeAprobar: cambios.puedeAprobar ?? false,
  });

const sacar = (articuloId: string, cantidad: string, fecha: string) =>
  salida(propietario(), a.e, { bodegaId: a.e.bodegaId, fecha, renglones: [{ articuloId, cantidad }] });

const anularPerdida = (ajusteId: string, puedeAnular: boolean) =>
  mediador.enviar(operador, 'inventarios.anular_perdida_de_produccion', {
    ajusteId,
    motivo: 'Se anuló el lote n.º 1',
    puedeAnular,
  });

const ajuste = async (id: string) => (await propietario().get(`${AJUSTES}/${id}`)).cuerpo;

describe('mientras la pérdida espera', () => {
  it('lo apartado no se puede sacar ni con otra fecha, y las existencias lo dicen', async () => {
    const articuloId = await articuloCon('5');
    const perdida = await perder(articuloId, '5');
    await comprar(articuloId, '10', '2026-03-29');

    expect((await sacar(articuloId, '5', '2026-03-28')).cuerpo.error.codigo).toBe('cantidad_apartada_por_perdida');
    expect((await sacar(articuloId, '10', '2026-03-29')).estado).toBe(201);
    const { cuerpo } = await propietario().get(`/api/inventarios/existencias?articuloId=${articuloId}`);
    expect(cuerpo).toMatchObject([{ cantidad: '5.0000', apartadoPorPerdida: '5.0000' }]);
    expect((await aprobarAjuste(a.aprobador, perdida.ajusteId)).estado).toBe(200);
  });

  it('no se anota más de lo que hay ni lo ya apartado', async () => {
    const articuloId = await articuloCon('5');

    await expect(perder(articuloId, '6')).rejects.toMatchObject({ codigo: 'existencia_negativa' });
    await perder(articuloId, '3');
    await expect(perder(articuloId, '3')).rejects.toMatchObject({ codigo: 'cantidad_apartada_por_perdida' });
  });

  it('una salida y una pérdida a la vez no usan la misma existencia', async () => {
    const articuloId = await articuloCon('5');

    const [venta, perdida] = await Promise.allSettled([sacar(articuloId, '5', '2026-03-28'), perder(articuloId, '5')]);

    const salio = venta.status === 'fulfilled' && venta.value.estado === 201;
    expect([salio, perdida.status === 'fulfilled'].filter(Boolean)).toHaveLength(1);
  });

  it('rechazarla devuelve la cantidad y lo avisa; anular el lote la omite', async () => {
    const articuloId = await articuloCon('5');
    const { ajusteId } = await perder(articuloId, '5');

    const rechazo = await rechazarAjuste(a.aprobador, ajusteId);

    expect(rechazo.cuerpo.avisos).toEqual([expect.stringContaining('vuelve a contar como existente')]);
    expect((await sacar(articuloId, '5', '2026-03-28')).estado).toBe(201);
    expect(await anularPerdida(ajusteId, false)).toEqual({ estado: 'rechazado', avisos: [] });
  });

  it('se ve en todas las bodegas aunque quien mueve no las vea, y sin variables no hay nada', async () => {
    const articuloId = await articuloCon('5');
    const { ajusteId } = await perder(articuloId, '2');
    const { unidadDeTrabajo } = dependenciasCompartidas();
    const almacen = new AlmacenDelKardexDrizzle();
    const sinBodega = { ...operador, usuarioId: (await a.sinAcceso.get('/api/sesion')).cuerpo.usuario.id as string };

    const vistas = await unidadDeTrabajo.ejecutar(sinBodega, () => almacen.cantidadesApartadas([articuloId]));

    expect(vistas).toMatchObject([{ ajusteId, bodegaId: a.e.bodegaId, cantidad: 20_000n }]);
  });
});

describe('quién la aprueba y la deshace', () => {
  it('sin pedir aprobación se aprueba en el acto solo con el permiso', async () => {
    const articuloId = await articuloCon('5');
    await fijarVariable(entorno, a.e, { clave: 'inventarios.ajustes.requiere_aprobacion', valor: false });

    const sinPermiso = await perder(articuloId, '1');
    const conPermiso = await perder(articuloId, '1', { puedeAprobar: true });
    await fijarVariable(entorno, a.e, { clave: 'inventarios.ajustes.requiere_aprobacion', valor: null });

    expect([sinPermiso.estado, conPermiso.estado]).toEqual(['por_aprobar', 'aprobado']);
    expect((await aprobarAjuste(a.aprobador, sinPermiso.ajusteId)).estado).toBe(200);
  });

  it('la aprobada no se deshace al anular el lote sin permiso de anular ajustes', async () => {
    const articuloId = await articuloCon('5');
    const { ajusteId } = await perder(articuloId, '2');
    expect((await aprobarAjuste(propietario(), ajusteId)).cuerpo.error.codigo).toBe('motivo_para_aprobar_lo_propio');
    expect((await aprobarAjuste(a.aprobador, ajusteId)).estado).toBe(200);

    await expect(anularPerdida(ajusteId, false)).rejects.toMatchObject({ codigo: 'sin_permiso' });
    await expect(anularPerdida(ajusteId, true)).rejects.toMatchObject({ codigo: 'anular_lo_propio' });
    expect((await ajuste(ajusteId)).estado).toBe('aprobado');
  });

  it('quien tiene acceso total y la anotó la aprueba con motivo, y queda en la auditoría', async () => {
    const articuloId = await articuloCon('5');
    const { ajusteId } = await perder(articuloId, '2');
    const conMotivo = { motivo: 'Trabajo solo' };

    const aprobado = await propietario().post(`${AJUSTES}/${ajusteId}/aprobar`, conMotivo);

    expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
    expect(aprobado.cuerpo).toMatchObject({ estado: 'aprobado', autoaprobada: true });
    const auditado = await comoPropietario<{ motivo: string }>(
      "select motivo from core.auditoria where recurso = 'inventarios.ajustes' and accion = 'autorizar' and registro_id = $1",
      [ajusteId],
    );
    expect(auditado).toEqual([conMotivo]);
  });

  it('aprobada sin acta queda «Requiere factura»; completado el soporte, se indica que no se factura', async () => {
    const articuloId = await articuloCon('5');
    const registrado = await mediador.enviar(operador, 'inventarios.registrar_perdida_de_produccion', {
      bodegaId: a.e.bodegaId,
      fecha: '2026-03-28',
      observaciones: 'Lote de producción n.º 2',
      lineas: [{ articuloId, cantidad: '1', causa: 'caso_fortuito', soporteNumero: 'Acta 1' }],
      puedeAprobar: false,
    });
    const aprobado = (await aprobarAjuste(a.aprobador, registrado.ajusteId)).cuerpo;
    expect(aprobado.lineas[0].requiereFactura).toBe(true);
    const lineaId = aprobado.lineas[0].id as string;
    const archivo = await a.aprobador.subirImagen(
      'POST',
      `${AJUSTES}/${registrado.ajusteId}/soportes`,
      await crearImagenPng(80, 60),
    );

    const completado = await a.aprobador.put(`${AJUSTES}/${registrado.ajusteId}/lineas/${lineaId}/soporte-posterior`, {
      soporteNumero: 'Acta 1',
      soporteFecha: '2026-03-28',
      soporteArchivoId: archivo.cuerpo.archivoId,
    });
    const resuelto = await a.aprobador.put(`${AJUSTES}/${registrado.ajusteId}/sin-factura`, {
      lineas: [lineaId],
      motivo: 'Caso fortuito con acta',
    });

    expect(completado.estado, JSON.stringify(completado.cuerpo)).toBe(200);
    expect(resuelto.estado, JSON.stringify(resuelto.cuerpo)).toBe(200);
    expect(resuelto.cuerpo.facturasPendientes).toBe(0);
  });
});

describe('el conteo y el cierre', () => {
  it('no se abre un inventario físico ni se cierra el mes con pérdidas por aprobar; otro ajuste solo avisa', async () => {
    const articuloId = await articuloCon('5');
    const { ajusteId } = await perder(articuloId, '1');
    const otro = await registrarAjuste(propietario(), {
      bodegaId: a.e.bodegaId,
      fecha: '2026-03-28',
      lineas: [{ articuloId, cantidad: '-1' }],
    });

    const conteo = await abrirConteo(propietario(), a.e.bodegaId, { fecha: null });
    const antes = (await revisarMes(propietario(), '2026-03-01')).cuerpo;

    expect(conteo.cuerpo.error.codigo).toBe('conteo_con_perdidas_por_aprobar');
    expect(antes.puedeCerrar).toBe(false);
    expect((await aprobarAjuste(a.aprobador, ajusteId)).estado).toBe(200);
    // Las que dejaron las pruebas anteriores también bloquean.
    const porAprobar = (await propietario().get(`${AJUSTES}?estado=por_aprobar`)).cuerpo as Ajuste[];
    for (const pendiente of porAprobar.filter((otra) => otra.origen === 'produccion')) {
      expect((await aprobarAjuste(a.aprobador, pendiente.id)).estado).toBe(200);
    }
    const despues = (await revisarMes(propietario(), '2026-03-01')).cuerpo;
    expect(despues.hallazgos).toContainEqual(
      expect.objectContaining({ codigo: 'ajustes_por_aprobar', nivel: 'aviso' }),
    );
    expect((await cerrarMes(propietario(), '2026-03-01')).estado).toBe(200);
    await expect(perder(articuloId, '1')).rejects.toMatchObject({ codigo: 'mes_cerrado' });
    expect(otro.estado).toBe(201);
  });
});
