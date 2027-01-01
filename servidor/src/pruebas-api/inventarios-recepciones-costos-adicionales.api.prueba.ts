/**
 * Costos adicionales (INV-11): un flete o un DAI se reparte entre las recepciones elegidas (V-2): lo absorbido sube el
 * valor del artículo y lo ya vendido va a resultados; una salida anterior, registrada o anulada después, vuelve a
 * repartir con su rastro y su evento. Nacen de una línea del libro o de un soporte escrito.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DOCUMENTOS, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { crearArticulo, kardexDe } from './soporte/escenario-de-kardex.js';
import { comprar, costoAdicional, factura, sacar } from './soporte/escenario-de-notas.js';
import {
  prepararRecepciones,
  recibir,
  renglonDeRecepcion,
  RUTA_COSTOS_ADICIONALES,
  RUTA_RECEPCIONES,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
const eventos: Array<{ nombre: string; datos: Record<string, any> }> = [];

const propietario = () => e.cuenta.propietario;
const nuevoArticulo = () => crearArticulo(propietario(), e.referencias);

const repartosDe = (documentoId: string) =>
  comoPropietario<{ monto: string; absorbido: string; a_resultados: string; base_del_reparto: string }>(
    'select monto::text, absorbido::text, a_resultados::text, base_del_reparto from inventarios.repartos_de_costo where documento_id = $1 order by repartos_de_costo.monto',
    [documentoId],
  );

beforeAll(async () => {
  instalarDestinoFalso();
  for (const nombre of ['costo_ajustado', 'costo_recalculado'] as const) {
    busEventos.suscribir(`inventarios.${nombre}`, (datos) => {
      eventos.push({ nombre, datos: datos as Record<string, any> });
    });
  }
  e = await prepararRecepciones(entorno, 'recepcionescostos');
});

afterAll(async () => {
  vi.restoreAllMocks();
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('costos adicionales', () => {
  it('con un soporte escrito reparten el monto: lo absorbido sube el valor y lo ya vendido va a resultados', async () => {
    const articulo = await nuevoArticulo();
    const compra = await comprar(e, articulo, { cantidad: '100', costo: 200 });
    await sacar(e, articulo, { cantidad: '40', dias: 8 });

    const respuesta = await costoAdicional(e, { entradaIds: [compra.entradaId], monto: '30.00' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      clase: 'costo_adicional',
      bodegaId: null,
      documentoDeCompraId: null,
      soporte: 'DUCA 26-0000123',
      costoTotal: '18.00',
    });
    const kardex = await kardexDe(propietario(), articulo);
    expect(kardex.renglones.at(-1)).toMatchObject({
      clase: 'costo_adicional',
      tipo: 'valor',
      saldoCantidad: '60.0000',
      saldoValor: '138.00',
    });
    expect(await repartosDe(respuesta.cuerpo.id)).toEqual([
      { monto: '30.00', absorbido: '18.00', a_resultados: '12.00', base_del_reparto: 'valor' },
    ]);
    expect(eventos.find((ev) => ev.datos.documentoId === respuesta.cuerpo.id)).toMatchObject({
      nombre: 'costo_ajustado',
      datos: {
        clase: 'costo_adicional',
        documentoDeCompraId: null,
        soporte: 'DUCA 26-0000123',
        repartos: [{ movimientoDeEntradaId: compra.entradaId, absorbidoCentavos: 1_800, aResultadosCentavos: 1_200 }],
      },
    });
  });

  it('con otra compra de por medio absorbe con el factor exacto (V-2): Q15.00 y no Q30.00', async () => {
    const articulo = await nuevoArticulo();
    const a = await comprar(e, articulo, { cantidad: '100', costo: 200 });
    await comprar(e, articulo, { cantidad: '900', costo: 1800 });
    await sacar(e, articulo, { cantidad: '500', dias: 8 });

    const respuesta = await costoAdicional(e, { entradaIds: [a.entradaId], monto: '30.00' });

    expect(await repartosDe(respuesta.cuerpo.id)).toEqual([
      { monto: '30.00', absorbido: '15.00', a_resultados: '15.00', base_del_reparto: 'valor' },
    ]);
  });

  it('una salida anterior registrada después vuelve a repartir y deja su rastro; anularla lo restituye', async () => {
    const articulo = await nuevoArticulo();
    const compra = await comprar(e, articulo, { cantidad: '100', costo: 200 });
    const costo = await costoAdicional(e, { entradaIds: [compra.entradaId], monto: '30.00' });
    expect(await repartosDe(costo.cuerpo.id)).toMatchObject([{ absorbido: '30.00', a_resultados: '0.00' }]);
    eventos.length = 0;

    const salida = await sacar(e, articulo, { cantidad: '40', dias: 6 });

    expect(await repartosDe(costo.cuerpo.id)).toMatchObject([{ absorbido: '18.00', a_resultados: '12.00' }]);
    expect(eventos.find((ev) => ev.nombre === 'costo_recalculado')!.datos).toMatchObject({
      repartos: [
        { documentoId: costo.cuerpo.id, diferenciaAbsorbidoCentavos: -1_200, diferenciaAResultadosCentavos: 1_200 },
      ],
    });
    const rastro = await comoPropietario<{ repartos_afectados: number; diferencia_a_resultados: string }>(
      'select repartos_afectados, diferencia_a_resultados::text from inventarios.recalculos where articulo_id = $1 and repartos_afectados > 0',
      [articulo],
    );
    expect(rastro).toEqual([{ repartos_afectados: 1, diferencia_a_resultados: '12.00' }]);

    const anulada = await propietario().post(`/api/inventarios/salidas/${salida.cuerpo.id}/anular`, {
      motivo: 'Error',
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await repartosDe(costo.cuerpo.id)).toMatchObject([{ absorbido: '30.00', a_resultados: '0.00' }]);
  });

  it('nacen de una línea del libro, que queda aplicada por el monto y no se pasa de su costo', async () => {
    const articulo = await nuevoArticulo();
    const compra = await comprar(e, articulo, { cantidad: '100', costo: 200 });
    const flete = await factura(e, 30);
    const lineaId = flete.lineaIds[0]!;

    const primera = await costoAdicional(e, { entradaIds: [compra.entradaId], monto: '20.00', lineaId });
    const demasiado = await costoAdicional(e, { entradaIds: [compra.entradaId], monto: '10.01', lineaId });
    const recibirla = await recibir(e, [
      renglonDeRecepcion(e, lineaId, { cantidad: '1', monto: '10.01', articuloId: articulo }),
    ]);

    expect(primera.cuerpo).toMatchObject({ documentoDeCompraId: flete.documentoId, soporte: null });
    expect(demasiado.cuerpo.error.codigo).toBe('linea_sobrerrecibida');
    expect(recibirla.cuerpo.error.codigo).toBe('linea_sobrerrecibida');
    const libro = await propietario().post(`${RUTA_DOCUMENTOS}/${flete.documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Error',
    });
    expect(libro.cuerpo.error?.codigo).toBe('documento_con_recepciones');
  });

  it('la lista de recepciones dice de qué proveedor y de qué factura es cada una', async () => {
    const compra = await comprar(e, await nuevoArticulo(), { cantidad: '10', costo: 20 });

    const lista = await propietario().get('/api/inventarios/documentos?clase=recepcion_de_compra');

    const recepcion = lista.cuerpo.find((d: { renglones: { movimientoId: string }[] }) =>
      d.renglones.some((r) => r.movimientoId === compra.entradaId),
    );
    expect(recepcion.compra).toEqual({
      proveedorNombre: expect.stringMatching(/\S/),
      numero: expect.stringMatching(/\S/),
    });
  });

  it('reparte por la cantidad, por el peso (que el artículo debe tener) o a mano', async () => {
    const articulo = await nuevoArticulo();
    const a = await comprar(e, articulo, { cantidad: '100', costo: 200 });
    const b = await comprar(e, articulo, { cantidad: '50', costo: 100 });
    const entradaIds = [a.entradaId, b.entradaId];

    const porCantidad = await costoAdicional(e, { entradaIds, monto: '30.00', base: 'cantidad' });
    const sinPeso = await costoAdicional(e, { entradaIds, monto: '30.00', base: 'peso' });
    await comoPropietario('update inventarios.articulos set peso_kg_por_unidad_base = 2 where id = $1', [articulo]);
    const porPeso = await costoAdicional(e, { entradaIds, monto: '30.00', base: 'peso' });
    const aMano = await costoAdicional(e, { entradaIds, monto: '30.00', base: 'manual', partes: ['5.00', '25.00'] });
    const manualMal = await costoAdicional(e, {
      entradaIds,
      monto: '30.00',
      base: 'manual',
      partes: ['5.00', '20.00'],
    });

    expect((await repartosDe(porCantidad.cuerpo.id)).map((r) => r.monto)).toEqual(['10.00', '20.00']);
    expect(sinPeso.cuerpo.error.codigo).toBe('documento_invalido');
    expect(porPeso.estado, JSON.stringify(porPeso.cuerpo)).toBe(201);
    expect((await repartosDe(porPeso.cuerpo.id)).map((r) => r.monto)).toEqual(['10.00', '20.00']);
    expect((await repartosDe(aMano.cuerpo.id)).map((r) => [r.monto, r.base_del_reparto])).toEqual([
      ['5.00', 'manual'],
      ['25.00', 'manual'],
    ]);
    expect(manualMal.cuerpo.error.codigo).toBe('documento_invalido');
  });

  it('exige elegir la línea o el soporte, una entrada de recepción y una fecha no anterior a ella', async () => {
    const articulo = await nuevoArticulo();
    const compra = await comprar(e, articulo, { cantidad: '10', costo: 100, dias: 5 });
    const entradas = [{ movimientoDeEntradaId: compra.entradaId, parte: null }];
    const base = { fecha: '2026-01-10', monto: '1.00', base: 'valor', entradas };

    const ninguno = await propietario().post(RUTA_COSTOS_ADICIONALES, { ...base, lineaId: null, soporte: null });
    const ajena = await propietario().post(RUTA_COSTOS_ADICIONALES, {
      ...base,
      soporte: 'DUCA',
      entradas: [{ movimientoDeEntradaId: crypto.randomUUID(), parte: null }],
    });
    const anterior = await costoAdicional(e, { entradaIds: [compra.entradaId], monto: '1.00', dias: 9 });

    expect(ninguno.estado).toBe(400);
    expect(ajena.estado).toBe(404);
    expect(anterior.cuerpo.error.codigo).toBe('documento_invalido');
  });

  it('se anula con su motivo y su auditoría, y mientras esté vigente la recepción no se anula', async () => {
    const articulo = await nuevoArticulo();
    const compra = await comprar(e, articulo, { cantidad: '100', costo: 200 });
    const costo = await costoAdicional(e, { entradaIds: [compra.entradaId], monto: '30.00' });

    const bloqueada = await propietario().post(`${RUTA_RECEPCIONES}/${compra.recepcionId}/anular`, { motivo: 'Error' });
    const anulado = await propietario().post(`${RUTA_COSTOS_ADICIONALES}/${costo.cuerpo.id}/anular`, {
      motivo: 'Error',
    });

    expect(bloqueada.cuerpo.error.codigo).toBe('recepcion_con_documentos_posteriores');
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    const kardex = await kardexDe(propietario(), articulo);
    expect(kardex.renglones.filter((r: { clase: string }) => r.clase === 'costo_adicional')).toEqual([]);
    const auditadas = await comoPropietario<{ recurso: string }>(
      "select recurso from core.auditoria where registro_id = $1 and accion = 'anular'",
      [costo.cuerpo.id],
    );
    expect(auditadas).toEqual([{ recurso: 'inventarios.costos-adicionales' }]);
  });

  it('exige su propio permiso y una bodega asignada para ver las entradas', async () => {
    const articulo = await nuevoArticulo();
    const compra = await comprar(e, articulo, { cantidad: '10', costo: 100 });
    const cuerpo = {
      fecha: '2026-01-10',
      soporte: 'DUCA',
      monto: '1.00',
      base: 'valor',
      entradas: [{ movimientoDeEntradaId: compra.entradaId }],
    };
    const sin = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Sin',
      apellidos: 'Permiso',
      permisos: ['inventarios.recepciones.crear', 'inventarios.recepciones.anular'],
    });
    const con = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Con',
      apellidos: 'Permiso',
      permisos: ['inventarios.costos-adicionales.crear'],
    });

    const denegado = await sin.post(RUTA_COSTOS_ADICIONALES, cuerpo);
    const anular = await sin.post(`${RUTA_COSTOS_ADICIONALES}/${crypto.randomUUID()}/anular`, { motivo: 'x' });
    const sinBodega = await con.post(RUTA_COSTOS_ADICIONALES, cuerpo);

    expect([denegado.estado, anular.estado]).toEqual([403, 403]);
    expect(sinBodega.estado).toBe(404);
  });
});
