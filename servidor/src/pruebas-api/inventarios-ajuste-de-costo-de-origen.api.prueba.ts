import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/inventarios-produccion.contratos.js';
import '../modulos/core/contratos/inventarios.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearArticulo, kardexDe, prepararKardex, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
const MODULO = 'cultivos';
let e: EscenarioDeKardex;
let operador: Operador;

beforeAll(async () => {
  e = await prepararKardex(entorno, 'ajustedeorigen');
  operador = await operadorDeLaCuenta(e.cuenta);
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

const articuloNuevo = (cambios: Record<string, unknown> = {}) =>
  crearArticulo(e.cuenta.propietario, e.referencias, cambios);
const nuevoId = () => crypto.randomUUID();
const documentoDe = async (id: string) => (await e.cuenta.propietario.get(`/api/inventarios/documentos/${id}`)).cuerpo;

const producirConLote = (articuloId: string, codigo: string | null, costoCentavos: number) =>
  mediador.enviar(operador, 'inventarios.registrar_entrada_de_produccion', {
    origen: { modulo: MODULO, documentoId: nuevoId() },
    bodegaId: e.bodegaId,
    fecha: '2026-03-05',
    renglones: [{ articuloId, cantidad: '100', costoCentavos, lote: codigo ? { codigo } : null }],
  });

const producir = (articuloId: string, origenId: string, costoCentavos: number) =>
  mediador.enviar(operador, 'inventarios.registrar_entrada_de_produccion', {
    origen: { modulo: MODULO, documentoId: origenId },
    bodegaId: e.bodegaId,
    fecha: '2026-03-05',
    renglones: [{ articuloId, cantidad: '100', costoCentavos }],
  });

const consumir = (articuloId: string, cantidad: string) =>
  mediador.enviar(operador, 'inventarios.registrar_salida_a_produccion', {
    origen: { modulo: MODULO, documentoId: nuevoId() },
    bodegaId: e.bodegaId,
    fecha: '2026-03-06',
    renglones: [{ articuloId, cantidad }],
  });

interface Cierre {
  cierreId: string;
  entradas: string[];
  origenDeLasEntradas: string[];
  montoCentavos: number;
}

const cerrar = ({ cierreId, entradas, origenDeLasEntradas, montoCentavos }: Cierre) =>
  mediador.enviar(operador, 'inventarios.ajustar_costo_de_origen', {
    modulo: MODULO,
    documentoDeOrigenId: cierreId,
    origenDeLasEntradas,
    fecha: '2026-03-20',
    entradas,
    montoCentavos,
    base: 'valor',
  });

describe('lote por código en la entrada de producción', () => {
  it('crea el lote si no existe y lo reutiliza en la siguiente cosecha', async () => {
    const articulo = await articuloNuevo({ manejaLotes: true });

    await producirConLote(articulo, 'maiz-26a', 1_000);
    await producirConLote(articulo, 'MAIZ-26A', 2_000);

    const lotes = await comoPropietario<{ codigo: string }>(
      `select codigo from inventarios.lotes where articulo_id = $1`,
      [articulo],
    );
    expect(lotes).toEqual([{ codigo: 'maiz-26a' }]);
  });
});

describe('inventarios.ajustar_costo_de_origen', () => {
  it('un costo adicional absorbe lo que sigue en bodega y manda a resultados lo consumido', async () => {
    const articulo = await articuloNuevo();
    const cosechaId = nuevoId();
    const cosecha = await producir(articulo, cosechaId, 20_000);
    await consumir(articulo, '40');

    const respuesta = await cerrar({
      cierreId: nuevoId(),
      entradas: [cosecha.documentoId],
      origenDeLasEntradas: [cosechaId],
      montoCentavos: 3_000,
    });

    expect(respuesta.repartos).toMatchObject([{ absorbidoCentavos: 1_800, aResultadosCentavos: 1_200 }]);
    expect(respuesta.repartos[0]!.porSalida).toMatchObject([{ montoCentavos: 1_200 }]);
    expect(respuesta.repartos[0]!.sinSalidaCentavos).toBe(0);
    expect(await documentoDe(respuesta.documentoId)).toMatchObject({
      clase: 'costo_adicional',
      moduloDeOrigen: MODULO,
    });
    expect((await kardexDe(e.cuenta.propietario, articulo)).renglones.at(-1)).toMatchObject({ saldoValor: '138.00' });
  });

  it('una rebaja de costo reparte en negativo y repetir la orden, aun a la vez, deja un solo documento', async () => {
    const articulo = await articuloNuevo();
    const cosechaId = nuevoId();
    const cosecha = await producir(articulo, cosechaId, 20_000);
    const cierre = {
      cierreId: nuevoId(),
      entradas: [cosecha.documentoId],
      origenDeLasEntradas: [cosechaId],
      montoCentavos: -3_000,
    };

    const respuestas = await Promise.all([cerrar(cierre), cerrar(cierre), cerrar(cierre)]);

    expect(new Set(respuestas.map((r) => r.documentoId)).size).toBe(1);
    expect(respuestas[0]!.repartos[0]).toMatchObject({ absorbidoCentavos: -3_000, aResultadosCentavos: 0 });
    expect(await documentoDe(respuestas[0]!.documentoId)).toMatchObject({ clase: 'rebaja_de_costo' });
  });

  it('falla cerrada: una entrada de otro origen anula todo el ajuste', async () => {
    const articulo = await articuloNuevo();
    const cosechaId = nuevoId();
    const propia = await producir(articulo, cosechaId, 20_000);
    const deOtroCiclo = await producir(articulo, nuevoId(), 10_000);
    const cierreId = nuevoId();

    await expect(
      cerrar({
        cierreId,
        entradas: [propia.documentoId, deOtroCiclo.documentoId],
        origenDeLasEntradas: [cosechaId],
        montoCentavos: 3_000,
      }),
    ).rejects.toMatchObject({ codigo: 'entradas_de_origen_invalidas' });
    await expect(
      cerrar({ cierreId, entradas: [nuevoId()], origenDeLasEntradas: [cosechaId], montoCentavos: 3_000 }),
    ).rejects.toMatchObject({ codigo: 'entradas_de_origen_invalidas' });

    const filas = await comoPropietario(`select 1 from inventarios.documentos where documento_de_origen_id = $1`, [
      cierreId,
    ]);
    expect(filas).toHaveLength(0);
  });

  it('una entrada de otro módulo no sirve', async () => {
    const articulo = await articuloNuevo();
    const cosechaId = nuevoId();
    const ajena = await mediador.enviar(operador, 'inventarios.registrar_entrada_de_produccion', {
      origen: { modulo: 'produccion', documentoId: cosechaId },
      bodegaId: e.bodegaId,
      fecha: '2026-03-05',
      renglones: [{ articuloId: articulo, cantidad: '10', costoCentavos: 1_000 }],
    });

    await expect(
      cerrar({
        cierreId: nuevoId(),
        entradas: [ajena.documentoId],
        origenDeLasEntradas: [cosechaId],
        montoCentavos: 500,
      }),
    ).rejects.toMatchObject({ codigo: 'entradas_de_origen_invalidas' });
  });

  it('se anula por la orden del origen con su rastro en la auditoría, y no por la ruta de Inventarios', async () => {
    const articulo = await articuloNuevo();
    const cosechaId = nuevoId();
    const cierreId = nuevoId();
    const cosecha = await producir(articulo, cosechaId, 20_000);
    const { documentoId } = await cerrar({
      cierreId,
      entradas: [cosecha.documentoId],
      origenDeLasEntradas: [cosechaId],
      montoCentavos: 3_000,
    });

    const ruta = await e.cuenta.propietario.post(`/api/inventarios/costos-adicionales/${documentoId}/anular`, {
      motivo: 'Intento',
    });
    expect(ruta.cuerpo.error?.codigo).toBe('documento_de_otro_modulo');

    await mediador.enviar(operador, 'inventarios.anular_documento_de_origen', {
      origen: { modulo: MODULO, documentoId: cierreId },
      clase: 'costo_adicional',
      motivo: 'Cierre reabierto',
    });

    expect((await documentoDe(documentoId)).estado).toBe('anulado');
    expect((await kardexDe(e.cuenta.propietario, articulo)).renglones.at(-1)).toMatchObject({ saldoValor: '200.00' });
    const auditoria = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where recurso = 'inventarios.costos-adicionales' and accion = 'anular' and registro_id = $1`,
      [documentoId],
    );
    expect(auditoria).toEqual([{ motivo: 'Cierre reabierto' }]);
  });
});
