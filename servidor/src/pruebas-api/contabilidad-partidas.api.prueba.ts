import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  MODULOS_DE_PARTIDAS,
  RUTA_DE_PARTIDAS as RUTA,
  cuerpoDePartida,
  empresaConCuentas,
  type EmpresaConCuentas,
} from './soporte/escenario-de-partidas-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let propia: EmpresaConCuentas;
let ajena: EmpresaConCuentas;

beforeAll(async () => {
  propia = await empresaConCuentas(entorno, 'propietariopartidas');
  ajena = await empresaConCuentas(entorno, 'propietarioajenopartidas');
});

const crear = (cambios: Record<string, unknown> = {}) =>
  propia.cuenta.propietario.post(RUTA, cuerpoDePartida(propia, cambios));

describe('partidas manuales por API', () => {
  it('se escribe en borrador, se lista, se abre con sus líneas y se contabiliza con número', async () => {
    const creada = await crear();
    expect(creada.estado).toBe(201);
    expect(creada.cuerpo).toMatchObject({ estado: 'borrador', numero: null, mes: 2, total: '100.00' });
    expect(creada.cuerpo.lineas.map((l: { cuentaCodigo: string }) => l.cuentaCodigo)).toEqual(['1.2', '1.1']);

    const contabilizada = await propia.cuenta.propietario.post(`${RUTA}/${creada.cuerpo.id}/contabilizar`, {});
    const otra = await crear({ fecha: '2026-03-01' });
    const segunda = await propia.cuenta.propietario.post(`${RUTA}/${otra.cuerpo.id}/contabilizar`, {});

    expect(contabilizada.cuerpo).toMatchObject({ estado: 'contabilizada', numero: 1, anioDeNumero: 2026 });
    expect(segunda.cuerpo.numero).toBe(2);
    const lista = await propia.cuenta.propietario.get(`${RUTA}?estado=contabilizada&desde=2026-02-01&limite=10`);
    expect(lista.cuerpo.total).toBe(2);
    expect(lista.cuerpo.elementos.map((p: { numero: number }) => p.numero)).toEqual([2, 1]);
    const porTexto = await propia.cuenta.propietario.get(`${RUTA}?texto=depósito&cuentaId=${propia.banco}`);
    expect(porTexto.cuerpo.total).toBeGreaterThanOrEqual(2);
  });

  it('el borrador se cambia y se elimina; lo contabilizado no', async () => {
    const creada = await crear();
    const cambiada = await propia.cuenta.propietario.put(
      `${RUTA}/${creada.cuerpo.id}`,
      cuerpoDePartida(propia, { glosa: 'Otra' }),
    );
    expect(cambiada.cuerpo.glosa).toBe('Otra');

    const eliminada = await propia.cuenta.propietario.delete(`${RUTA}/${creada.cuerpo.id}`);
    expect(eliminada.estado).toBe(204);
    expect((await propia.cuenta.propietario.get(`${RUTA}/${creada.cuerpo.id}`)).estado).toBe(404);

    const hecha = await crear();
    await propia.cuenta.propietario.post(`${RUTA}/${hecha.cuerpo.id}/contabilizar`, {});
    const intento = await propia.cuenta.propietario.delete(`${RUTA}/${hecha.cuerpo.id}`);
    expect(intento.cuerpo.error.codigo).toBe('estado_de_partida_invalido');
    expect((await propia.cuenta.propietario.put(`${RUTA}/${hecha.cuerpo.id}`, cuerpoDePartida(propia))).estado).toBe(
      422,
    );
  });

  it('rechaza lo que no cuadra, la fecha futura y las cuentas que no reciben movimientos', async () => {
    const mal = await crear({ lineas: [{ cuentaId: propia.banco, debe: '100.00', haber: '0' }] });
    const sinCuadrar = await propia.cuenta.propietario.post(`${RUTA}/${mal.cuerpo.id}/contabilizar`, {});
    const futura = await crear({ fecha: '2099-01-01' });
    const [raiz] = (await propia.cuenta.propietario.get('/api/contabilidad/cuentas')).cuerpo;
    const deMayor = await crear({ lineas: [{ cuentaId: raiz.id, debe: '5.00', haber: '0' }] });

    expect(sinCuadrar.cuerpo.error.codigo).toBe('partida_descuadrada');
    expect([futura.estado, futura.cuerpo.error.codigo]).toEqual([400, 'fecha_futura']);
    expect(deMayor.cuerpo.error.codigo).toBe('cuenta_no_es_de_detalle');
    expect((await crear({ lineas: [{ cuentaId: propia.caja, debe: '1.005', haber: '0' }] })).estado).toBe(400);
  });

  it('sin el inicio de la contabilidad no se escribe', async () => {
    const sinInicio = await darDeAltaCuenta(entorno, {
      nombre: 'Sin inicio',
      usuario: 'propietariosininicio',
      modulos: MODULOS_DE_PARTIDAS,
    });

    const respuesta = await sinInicio.propietario.post(RUTA, cuerpoDePartida(propia));

    expect(respuesta.cuerpo.error.codigo).toBe('contabilidad_sin_iniciar');
  });
});

describe('partidas: aislamiento y permisos', () => {
  it('otra empresa no ve ni toca las partidas', async () => {
    const creada = await crear();
    const deLaAjena = ajena.cuenta.propietario;

    expect((await deLaAjena.get(`${RUTA}/${creada.cuerpo.id}`)).estado).toBe(404);
    expect((await deLaAjena.post(`${RUTA}/${creada.cuerpo.id}/contabilizar`, {})).estado).toBe(404);
    expect((await deLaAjena.get(RUTA)).cuerpo.elementos.map((p: { id: string }) => p.id)).not.toContain(
      creada.cuerpo.id,
    );
  });

  it('cada acción pide su permiso y las cuentas de control, el suyo', async () => {
    const soloVer = await crearUsuarioConPermisos(entorno, propia.cuenta, {
      nombres: 'Lector',
      apellidos: 'Partidas',
      permisos: ['contabilidad.partidas.ver'],
    });
    const escritor = await crearUsuarioConPermisos(entorno, propia.cuenta, {
      nombres: 'Escritor',
      apellidos: 'Partidas',
      permisos: ['contabilidad.partidas.ver', 'contabilidad.partidas.crear'],
    });
    const creada = await escritor.post(RUTA, cuerpoDePartida(propia));

    expect((await soloVer.get(RUTA)).estado).toBe(200);
    expect((await soloVer.post(RUTA, cuerpoDePartida(propia))).estado).toBe(403);
    expect(creada.estado).toBe(201);
    for (const accion of ['contabilizar', 'aprobar', 'devolver']) {
      expect((await escritor.post(`${RUTA}/${creada.cuerpo.id}/${accion}`, {})).estado).toBe(403);
    }
    for (const accion of ['anular', 'reversar']) {
      expect((await escritor.post(`${RUTA}/${creada.cuerpo.id}/${accion}`, { motivo: 'x' })).estado).toBe(403);
    }
  });
});
