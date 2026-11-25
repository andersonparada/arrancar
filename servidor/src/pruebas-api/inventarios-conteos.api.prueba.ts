/**
 * El inventario físico (INV-10): abrir, contar por id y por código de barras, cerrar con su ajuste por aprobar,
 * anular, el bloqueo de la bodega mientras se cuenta y la configuración que lo apaga.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { aprobarAjuste, fijarVariable } from './soporte/escenario-de-ajustes.js';
import {
  abrirConteo,
  anularConteo,
  cerrarConteo,
  CONTEOS,
  contar,
  corregirLinea,
  prepararConteos,
} from './soporte/escenario-de-conteos.js';
import { crearArticulo, entrada, salida, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { existenciasPorBodega } from './soporte/escenario-de-traslados.js';

const entorno = usarEntornoApi();
let e: EscenarioDeKardex;
let aprobador: ClienteApi;

const propietario = () => e.cuenta.propietario;
const codigo = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;
const existencia = async (articuloId = e.articuloId) =>
  (await existenciasPorBodega(propietario(), articuloId))[e.bodegaId];
const unaEntrada = (articuloId = e.articuloId) =>
  entrada(propietario(), {
    bodegaId: e.bodegaId,
    fecha: '2026-03-02',
    renglones: [{ articuloId, cantidad: '1', costoTotal: '2.00' }],
  });
const lineaDe = (cuerpo: { lineas: Array<{ id: string; articuloId: string }> }, articuloId: string) =>
  cuerpo.lineas.find((linea) => linea.articuloId === articuloId);

beforeAll(async () => {
  const escenario = await prepararConteos(entorno, 'conteos');
  e = escenario.e;
  aprobador = escenario.aprobador;
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('abrir y bloquear la bodega', () => {
  let conteoId: string;

  it('copia las existencias como la teórica, numera el conteo y bloquea la bodega', async () => {
    const abierto = await abrirConteo(propietario(), e.bodegaId, { participantes: 'Ana y Luis' });

    expect(abierto.estado, JSON.stringify(abierto.cuerpo)).toBe(201);
    expect(abierto.cuerpo).toMatchObject({ numero: 1, estado: 'en_curso', bloqueaLaBodega: true, ajusteId: null });
    expect(abierto.cuerpo.lineas[0]).toMatchObject({ articuloId: e.articuloId, existenciaTeorica: '100.0000' });
    expect(abierto.cuerpo.resumen).toEqual({ esperados: 1, contados: 0, pendientes: 1, conDiferencia: 0 });
    conteoId = abierto.cuerpo.id;
  });

  it('una bodega lleva un solo conteo en curso', async () => {
    const otro = await abrirConteo(propietario(), e.bodegaId);

    expect([otro.estado, codigo(otro)]).toEqual([422, 'conteo_en_curso_en_la_bodega']);
  });

  it('no admite entradas ni salidas mientras se cuenta', async () => {
    const intento = await unaEntrada();
    const salir = await salida(propietario(), e, {
      bodegaId: e.bodegaId,
      fecha: '2026-03-02',
      renglones: [{ articuloId: e.articuloId, cantidad: '1' }],
    });

    expect([intento.estado, codigo(intento)]).toEqual([422, 'bodega_en_conteo']);
    expect([salir.estado, codigo(salir)]).toEqual([422, 'bodega_en_conteo']);
    expect(await existencia()).toBe('100.0000');
  });

  it('anular el conteo suelta la bodega y deja la auditoría con lo contado', async () => {
    await contar(propietario(), conteoId, { articuloId: e.articuloId, contado: '90' });

    const anulado = await anularConteo(propietario(), conteoId, 'Se abrió por error');

    expect(anulado.cuerpo).toMatchObject({
      estado: 'anulado',
      motivoDeAnulacion: 'Se abrió por error',
      ajusteId: null,
    });
    expect((await unaEntrada()).estado).toBe(201);
    const [auditado] = await comoPropietario<{ anterior: { resumen: { contados: number } }; motivo: string }>(
      "select anterior, motivo from core.auditoria where recurso = 'inventarios.conteos' and accion = 'anular' and registro_id = $1",
      [conteoId],
    );
    expect(auditado).toMatchObject({ motivo: 'Se abrió por error', anterior: { resumen: { contados: 1 } } });
    expect(codigo(await anularConteo(propietario(), conteoId))).toBe('conteo_no_en_curso');
  });
});

describe('contar y cerrar', () => {
  let conteoId: string;
  let otroArticulo: string;

  it('cuenta por id y por código de barras; la última lectura gana y lo negativo se rechaza', async () => {
    otroArticulo = await crearArticulo(propietario(), e.referencias, { codigoDeBarras: '7401' });
    expect((await unaEntrada(otroArticulo)).estado).toBe(201);
    conteoId = (await abrirConteo(propietario(), e.bodegaId)).cuerpo.id;

    await contar(propietario(), conteoId, { articuloId: e.articuloId, contado: '95' });
    const primera = await contar(propietario(), conteoId, { codigo: '7401', contado: '0' });
    const segunda = await contar(propietario(), conteoId, { codigo: '7401', contado: '0.5' });
    const negativa = await contar(propietario(), conteoId, { articuloId: e.articuloId, contado: '-1' });

    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(200);
    expect(segunda.cuerpo.linea).toMatchObject({ contado: '0.5000', diferencia: '-0.5000', leidoPorCodigo: true });
    expect(segunda.cuerpo.resumen).toEqual({ esperados: 2, contados: 2, pendientes: 0, conDiferencia: 2 });
    expect([negativa.estado, codigo(negativa)]).toEqual([400, 'conteo_invalido']);
    expect((await contar(propietario(), conteoId, { codigo: 'NO-EXISTE', contado: '1' })).estado).toBe(404);
    expect((await contar(propietario(), conteoId, { contado: '1' })).estado).toBe(400);
  });

  it('al cerrar, las diferencias quedan en un ajuste por aprobar y la bodega se libera', async () => {
    const cerrado = await cerrarConteo(propietario(), conteoId, { participantes: 'Ana y Luis' });

    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
    expect(cerrado.cuerpo).toMatchObject({ estado: 'cerrado', participantes: 'Ana y Luis', ajusteNumero: 1 });
    expect(lineaDe(cerrado.cuerpo, e.articuloId)).toMatchObject({ contado: '95.0000', existenciaAlCerrar: '101.0000' });
    const ajuste = (await propietario().get(`/api/inventarios/ajustes/${cerrado.cuerpo.ajusteId}`)).cuerpo;
    expect(ajuste).toMatchObject({ estado: 'por_aprobar', origen: 'conteo', conteoId, fecha: '2026-03-10' });
    expect(lineaDe(ajuste, e.articuloId)).toMatchObject({ cantidad: '-6.0000', causa: 'sin_causa_exceptuada' });
    expect(lineaDe(ajuste, otroArticulo)).toMatchObject({ cantidad: '-0.5000' });
    expect(await existencia()).toBe('101.0000');
    expect((await unaEntrada()).estado).toBe(201);
    expect(codigo(await cerrarConteo(propietario(), conteoId))).toBe('conteo_no_en_curso');
  });

  it('quien aprueba reclasifica el faltante y el ajuste aprobado deja lo contado más lo que entró después', async () => {
    const [conteo] = (await propietario().get(`${CONTEOS}?estado=cerrado`)).cuerpo as Array<{ ajusteId: string }>;
    const ajuste = (await propietario().get(`/api/inventarios/ajustes/${conteo!.ajusteId}`)).cuerpo;
    const ids = { ajusteId: ajuste.id, lineaId: lineaDe(ajuste, e.articuloId)!.id };

    expect((await corregirLinea(propietario(), ids, { causa: 'sobrante' })).estado).toBe(400);
    const cambiado = await corregirLinea(aprobador, ids, { causa: 'robo_o_hurto', soporteNumero: 'Denuncia 45' });
    const aprobado = await aprobarAjuste(aprobador, ajuste.id);

    expect(lineaDe(cambiado.cuerpo, e.articuloId)).toMatchObject({
      causa: 'robo_o_hurto',
      soporteNumero: 'Denuncia 45',
    });
    expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
    expect(await existencia()).toBe('96.0000');
    expect(await existencia(otroArticulo)).toBe('0.5000');
    expect(codigo(await corregirLinea(aprobador, ids, { causa: 'caso_fortuito' }))).toBe('ajuste_no_por_aprobar');
  });
});

describe('cerrar con lo no contado y sin diferencias', () => {
  it('lo no contado exige confirmar; sin diferencias no nace ajuste', async () => {
    const conteo = (await abrirConteo(propietario(), e.bodegaId)).cuerpo;

    const sinConfirmar = await cerrarConteo(propietario(), conteo.id);
    for (const linea of conteo.lineas) {
      await contar(propietario(), conteo.id, { articuloId: linea.articuloId, contado: linea.existenciaTeorica });
    }
    const cerrado = await cerrarConteo(propietario(), conteo.id);

    expect([sinConfirmar.estado, codigo(sinConfirmar)]).toEqual([422, 'conteo_con_pendientes']);
    expect(sinConfirmar.cuerpo.error.detalles).toEqual({ pendientes: 2 });
    expect(cerrado.cuerpo).toMatchObject({ estado: 'cerrado', ajusteId: null });
  });
});

describe('con el bloqueo apagado', () => {
  it('la bodega admite movimientos y lo movido durante el conteo no es diferencia', async () => {
    await fijarVariable(entorno, e, { clave: 'inventarios.conteos.bloquear_bodega', valor: false });
    const conteo = (await abrirConteo(propietario(), e.bodegaId)).cuerpo;
    expect(conteo.bloqueaLaBodega).toBe(false);

    expect((await unaEntrada()).estado).toBe(201);
    for (const linea of conteo.lineas) {
      const contado = linea.articuloId === e.articuloId ? await existencia() : linea.existenciaTeorica;
      await contar(propietario(), conteo.id, { articuloId: linea.articuloId, contado });
    }
    const cerrado = await cerrarConteo(propietario(), conteo.id);

    expect(cerrado.cuerpo.ajusteId).toBeNull();
    expect(lineaDe(cerrado.cuerpo, e.articuloId)).toMatchObject({ existenciaAlCerrar: await existencia() });
    const acta = (await propietario().get(`${CONTEOS}/${conteo.id}/acta`)).cuerpo;
    expect(acta.notaDeLaBodega).toContain('siguió en movimiento');
    await fijarVariable(entorno, e, { clave: 'inventarios.conteos.bloquear_bodega', valor: null });
  });

  it('lo que entra después de contar una línea no es sobrante ni cambia lo contado', async () => {
    await fijarVariable(entorno, e, { clave: 'inventarios.conteos.bloquear_bodega', valor: false });
    const conteo = (await abrirConteo(propietario(), e.bodegaId)).cuerpo;
    const antes = await existencia();
    for (const linea of conteo.lineas) {
      await contar(propietario(), conteo.id, { articuloId: linea.articuloId, contado: linea.existenciaTeorica });
    }

    expect((await unaEntrada()).estado).toBe(201);
    const cerrado = await cerrarConteo(propietario(), conteo.id);

    expect(cerrado.cuerpo.ajusteId).toBeNull();
    expect(lineaDe(cerrado.cuerpo, e.articuloId)).toMatchObject({ existenciaAlCerrar: antes });
    await fijarVariable(entorno, e, { clave: 'inventarios.conteos.bloquear_bodega', valor: null });
  });
});

describe('con el bloqueo apagado: horas de la base', () => {
  it('anular durante el conteo un documento ya incluido en la teórica no deja un faltante falso', async () => {
    const llegada = await unaEntrada();
    await fijarVariable(entorno, e, { clave: 'inventarios.conteos.bloquear_bodega', valor: false });
    const conteo = (await abrirConteo(propietario(), e.bodegaId)).cuerpo;

    const anulada = await propietario().post(`/api/inventarios/entradas/${llegada.cuerpo.id}/anular`, {
      motivo: 'La mercadería nunca llegó',
    });
    expect(anulada.estado).toBe(200);
    for (const linea of conteo.lineas) {
      const contado = linea.articuloId === e.articuloId ? await existencia() : linea.existenciaTeorica;
      await contar(propietario(), conteo.id, { articuloId: linea.articuloId, contado });
    }
    const cerrado = await cerrarConteo(propietario(), conteo.id);

    expect(cerrado.cuerpo.ajusteId).toBeNull();
    expect(lineaDe(cerrado.cuerpo, e.articuloId)).toMatchObject({ existenciaAlCerrar: await existencia() });
    await fijarVariable(entorno, e, { clave: 'inventarios.conteos.bloquear_bodega', valor: null });
  });

  it('los movimientos y el congelado toman la hora real de la base, no la de inicio de la transacción', async () => {
    const [defecto] = await comoPropietario<{ valor: string }>(
      `select pg_get_expr(d.adbin, d.adrelid) as valor from pg_attrdef d
         join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
        where d.adrelid = 'inventarios.movimientos'::regclass and a.attname = 'creado_en'`,
      [],
    );
    expect(defecto?.valor).toContain('clock_timestamp');
    await fijarVariable(entorno, e, { clave: 'inventarios.conteos.bloquear_bodega', valor: false });
    const antes = new Date();
    const conteo = (await abrirConteo(propietario(), e.bodegaId)).cuerpo;
    const [fila] = await comoPropietario<{ congelado_en: Date }>(
      'select congelado_en from inventarios.conteos where id = $1',
      [conteo.id],
    );
    expect(fila!.congelado_en.getTime()).toBeGreaterThanOrEqual(antes.getTime() - 1000);
    await anularConteo(propietario(), conteo.id);
    await fijarVariable(entorno, e, { clave: 'inventarios.conteos.bloquear_bodega', valor: null });
  });
});
