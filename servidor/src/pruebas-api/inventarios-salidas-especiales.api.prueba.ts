/**
 * Salidas especiales (INV-9, §6.6): retiro del dueño, donación y muestra con su soporte, la marca de factura según el
 * régimen de IVA, los avisos de V-7, la FEL que se anota después y la anulación.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { fijarRegimenDeIva, salidaEspecial } from './soporte/escenario-de-ajustes.js';
import { entrada, prepararKardex, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { existenciasPorBodega } from './soporte/escenario-de-traslados.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const AUTORIZACION = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const publicados: Array<Record<string, any>> = [];
let e: EscenarioDeKardex;
let soloConsumo: ClienteApi;

const propietario = () => e.cuenta.propietario;
const codigo = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;
const existencia = async () => (await existenciasPorBodega(propietario(), e.articuloId))[e.bodegaId];

const retiro = (cantidad = '10', causa?: string, cambios?: Record<string, unknown>) =>
  salidaEspecial(propietario(), {
    bodegaId: e.bodegaId,
    fecha: '2026-03-05',
    articuloId: e.articuloId,
    cantidad,
    causa,
    cambios,
  });

const auditoria = (accion: string, registroId: string) =>
  comoPropietario<{ anterior: { numeroFel: string | null } }>(
    "select anterior from core.auditoria where recurso = 'inventarios.salidas-especiales' and accion = $1 and registro_id = $2 order by creado_en",
    [accion, registroId],
  );

beforeAll(async () => {
  busEventos.suscribir('inventarios.salida_especial', (datos) => {
    publicados.push(datos);
  });
  e = await prepararKardex(entorno, 'salidasesp');
  await entrada(propietario(), {
    bodegaId: e.bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: e.articuloId, cantidad: '100', costoTotal: '200.00' }],
  });
  soloConsumo = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Solo consumo',
    apellidos: 'Especiales',
    permisos: ['inventarios.salidas.crear', 'inventarios.bodegas.ver-todas'],
  });
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('registrar una salida especial', () => {
  it('saca la mercadería al costo del método, marca que requiere factura (sin datos fiscales, asume el general) y publica el evento', async () => {
    const respuesta = await retiro('10');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      clase: 'salida_especial',
      numero: 1,
      causa: 'retiro_del_dueno',
      destino: null,
      requiereFactura: true,
      costoTotal: '20.00',
      soporte: 'Autorización del gerente',
    });
    expect(respuesta.cuerpo.avisos.join(' ')).toContain('Q 20.00');
    expect(respuesta.cuerpo.avisos[0]).toContain('no tiene datos fiscales');
    expect(await existencia()).toBe('90.0000');
    expect(publicados.find((d) => d.documentoId === respuesta.cuerpo.id)).toMatchObject({
      causa: 'retiro_del_dueno',
      requiereFactura: true,
      numeroFel: null,
      renglones: [{ costoCentavos: 2000 }],
    });
  });

  it('la donación avisa de la posible exención y la muestra también requiere factura (V-7)', async () => {
    const donacion = (await retiro('1', 'donacion')).cuerpo;
    const muestra = (await retiro('1', 'muestra')).cuerpo;

    expect(donacion.avisos.join(' ')).toContain('pueden estar exentas del IVA');
    expect(muestra).toMatchObject({ causa: 'muestra', requiereFactura: true });
    expect(muestra.avisos.join(' ')).toContain('se entrega gratis');
  });

  it('con un régimen sin débito no requiere factura ni avisa del IVA (V-3)', async () => {
    await fijarRegimenDeIva(e, 'pequeno_contribuyente');

    const respuesta = await retiro('1');

    expect(respuesta.cuerpo).toMatchObject({ requiereFactura: false, avisos: [] });
    await fijarRegimenDeIva(e, 'general');
  });

  it('puede traer la FEL ya emitida', async () => {
    const respuesta = await retiro('1', 'retiro_del_dueno', {
      serieFel: 'A',
      numeroFel: '555',
      autorizacionFel: AUTORIZACION,
    });

    expect(respuesta.cuerpo).toMatchObject({ serieFel: 'A', numeroFel: '555', autorizacionFel: AUTORIZACION });
    expect(publicados.find((d) => d.documentoId === respuesta.cuerpo.id)).toMatchObject({ numeroFel: '555' });
  });

  it('rechaza la causa que no existe, el soporte vacío, la FEL a medias y lo que deja la existencia negativa', async () => {
    expect((await retiro('1', 'venta')).estado).toBe(400);
    expect((await retiro('1', 'donacion', { soporte: ' ' })).estado).toBe(400);
    const aMedias = await retiro('1', 'donacion', { numeroFel: '9' });
    expect(aMedias.estado).toBe(400);
    expect(codigo(aMedias)).toBe('documento_invalido');
    const demasiado = await retiro('5000');
    expect(demasiado.estado).toBe(422);
    expect(codigo(demasiado)).toBe('existencia_negativa');
  });

  it('exige salidas-especiales.crear: el permiso de las salidas por consumo no alcanza', async () => {
    const respuesta = await salidaEspecial(soloConsumo, {
      bodegaId: e.bodegaId,
      fecha: '2026-03-05',
      articuloId: e.articuloId,
      cantidad: '1',
    });

    expect(respuesta.estado).toBe(403);
  });
});

describe('anotar la FEL y anular', () => {
  it('la FEL se anota después, se corrige y deja la auditoría con cómo estaba', async () => {
    const creada = (await retiro('1')).cuerpo;
    const ruta = `/api/inventarios/salidas-especiales/${creada.id}/fel`;

    const anotada = await propietario().put(ruta, { serieFel: null, numeroFel: '777', autorizacionFel: AUTORIZACION });
    const corregida = await propietario().put(ruta, { serieFel: 'B', numeroFel: '778', autorizacionFel: AUTORIZACION });

    expect(anotada.cuerpo).toMatchObject({ numeroFel: '777', autorizacionFel: AUTORIZACION });
    expect(corregida.cuerpo).toMatchObject({ serieFel: 'B', numeroFel: '778' });
    expect((await auditoria('corregir', creada.id)).map((fila) => fila.anterior.numeroFel)).toEqual([null, '777']);
  });

  it('rechaza la FEL incompleta o con una autorización que no es un UUID, y la de otra clase de documento', async () => {
    const creada = (await retiro('1')).cuerpo;
    const ruta = `/api/inventarios/salidas-especiales/${creada.id}/fel`;

    expect((await propietario().put(ruta, { serieFel: null, numeroFel: '1', autorizacionFel: null })).estado).toBe(400);
    expect((await propietario().put(ruta, { serieFel: null, numeroFel: '1', autorizacionFel: 'xyz' })).estado).toBe(
      400,
    );
    const [entradaManual] = await comoPropietario<{ id: string }>(
      "select id from inventarios.documentos where empresa_id = $1 and clase = 'entrada_manual'",
      [e.cuenta.empresaId],
    );
    const ajena = await propietario().put(`/api/inventarios/salidas-especiales/${entradaManual!.id}/fel`, {
      serieFel: null,
      numeroFel: '1',
      autorizacionFel: AUTORIZACION,
    });
    expect(ajena.estado).toBe(404);
  });

  it('se anula con motivo: devuelve la existencia y deja la auditoría; la FEL de una anulada no se toca', async () => {
    const antes = await existencia();
    const creada = (await retiro('4')).cuerpo;

    const anulada = await propietario().post(`/api/inventarios/salidas-especiales/${creada.id}/anular`, {
      motivo: 'Se registró mal',
    });

    expect(anulada.cuerpo).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Se registró mal' });
    expect(await existencia()).toBe(antes);
    expect((await auditoria('anular', creada.id)).length).toBe(1);
    const fel = await propietario().put(`/api/inventarios/salidas-especiales/${creada.id}/fel`, {
      serieFel: null,
      numeroFel: '1',
      autorizacionFel: AUTORIZACION,
    });
    expect(codigo(fel)).toBe('documento_ya_anulado');
  });

  it('anular y anotar la FEL exigen sus permisos', async () => {
    const creada = (await retiro('1')).cuerpo;

    expect(
      (await soloConsumo.post(`/api/inventarios/salidas-especiales/${creada.id}/anular`, { motivo: 'x' })).estado,
    ).toBe(403);
    expect((await soloConsumo.put(`/api/inventarios/salidas-especiales/${creada.id}/fel`, {})).estado).toBe(403);
  });

  it('las salidas especiales salen en la lista de documentos con su clase', async () => {
    const lista = (await propietario().get('/api/inventarios/documentos?clase=salida_especial')).cuerpo as Array<{
      clase: string;
    }>;

    expect(lista.length).toBeGreaterThan(3);
    expect(lista.every((documento) => documento.clase === 'salida_especial')).toBe(true);
  });
});
