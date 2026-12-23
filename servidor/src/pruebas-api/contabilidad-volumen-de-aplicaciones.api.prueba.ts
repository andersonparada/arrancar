/**
 * El volumen de un recálculo con insumos aplicados en Cultivos (CU-CT-c §14). En la suite solo se cuentan las consultas
 * de Contabilidad. La medición de tiempos la corre el coordinador a mano, con la máquina sin carga:
 * `MEDIR_APLICACIONES=200 BD_PRUEBAS=<prefijo> npm run probar:cola -w servidor -- contabilidad-volumen-de-aplicaciones --testTimeout=1800000 --hookTimeout=1800000`
 * Arma 1,000 salidas (200 como aplicaciones), un flete ya registrado y 50,000 eventos, en dos formas, y mide una compra
 * con fecha anterior y un flete nuevo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias } from './soporte/escenario-de-documentos.js';
import { entrada, salida } from './soporte/escenario-de-kardex.js';
import { comprar } from './soporte/escenario-de-notas.js';
import { armarRecalculosContables } from './soporte/escenario-de-recalculos-contables.js';
import { medir, type Medicion } from './soporte/medicion-de-recalculo.js';
import { crearArticuloDe } from './cultivos.soporte.js';

const APLICACIONES_A_MEDIR = Number(process.env.MEDIR_APLICACIONES ?? 0);
const SALIDAS_POR_APLICACION = 5;
const EVENTOS_DE_RELLENO = 50_000;

const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarRecalculosContables>>;

beforeAll(async () => {
  e = await armarRecalculosContables(entorno, 'volumenaplicaciones');
});

interface Forma {
  aplicaciones: number;
  ciclos: number;
  /** Salidas de bodega que no son aplicaciones. */
  otrasSalidas?: number;
  dividirUno?: boolean;
}

/** Una compra y sus aplicaciones de una unidad, repartidas entre los ciclos. */
async function armar({ aplicaciones, ciclos, otrasSalidas = 0, dividirUno = false }: Forma) {
  const articuloId = await crearArticuloDe(e.h.e.cuenta, e.h.e.referencias, { tipoDeInventario: 'materia_prima' });
  const total = aplicaciones + otrasSalidas;
  const compra = await comprar(e.h.e, articuloId, { cantidad: String(total), costo: total * 2, dias: 20 });
  const creados = [];
  for (let i = 0; i < ciclos; i += 1) creados.push(await e.nuevoCiclo());
  for (let i = 0; i < aplicaciones; i += 1)
    await e.aplicar(creados[i % ciclos]!.cicloId, articuloId, { cantidad: '1' });
  for (let i = 0; i < otrasSalidas; i += 1) {
    const renglones = [{ articuloId, cantidad: '1' }];
    const sacada = await salida(e.propietario, e.h.e, { bodegaId: e.bodegaId, fecha: haceDias(10), renglones });
    expect(sacada.estado, JSON.stringify(sacada.cuerpo)).toBe(201);
  }
  if (dividirUno) await e.dividir(creados[0]!.cicloId, creados[0]!.parcelaId);
  return { articuloId, entradaId: compra.entradaId as string, unidades: total };
}

type Armado = Awaited<ReturnType<typeof armar>>;

const unFlete = ({ entradaId, unidades }: Armado) => medir(() => e.flete([entradaId], { monto: `${unidades}.00` }));

function unaCompraAnterior({ articuloId, unidades }: Armado): Promise<Medicion> {
  const renglones = [{ articuloId, cantidad: String(unidades), costoTotal: `${unidades * 6}.00` }];
  const datos = { bodegaId: e.bodegaId, fecha: haceDias(15), causa: 'otra', renglones };
  return medir(async () => expect((await entrada(e.propietario, datos)).estado).toBe(201));
}

describe('consultas de un flete sobre insumos aplicados', () => {
  it('con 100 aplicaciones Contabilidad hace las mismas consultas que con 10', async () => {
    const pocas = await unFlete(await armar({ aplicaciones: 10, ciclos: 1 }));
    const muchas = await unFlete(await armar({ aplicaciones: 100, ciclos: 1 }));

    expect(pocas.consultasEnContabilidad).toBeGreaterThan(0);
    expect(muchas.consultasEnContabilidad).toBe(pocas.consultasEnContabilidad);
    expect(await e.h.hechosConError()).toEqual([]);
  }, 300_000);
});

const rellenarEventos = () =>
  comoPropietario(
    `insert into core.registro_de_eventos (id, cuenta_id, empresa_id, nombre, version, datos, ocurrido_en)
     select gen_random_uuid(), $1, $2, 'pruebas.relleno', 1, '{}'::jsonb, now() from generate_series(1, $3::int)`,
    [e.h.e.cuenta.cuentaId, e.h.e.cuenta.empresaId, EVENTOS_DE_RELLENO],
  );

function informar(forma: string, operacion: string, medicion: Medicion): void {
  const segundos = (ms: number) => Math.round(ms) / 1000;
  const resultado = {
    ...{ forma, operacion },
    inventariosSegundos: segundos(medicion.msEnTotal - medicion.msEnContabilidad - medicion.msEnCultivos),
    cultivosSegundos: segundos(medicion.msEnCultivos),
    contabilidadSegundos: segundos(medicion.msEnContabilidad),
    conElCandadoSegundos: segundos(medicion.msConElCandado),
    operacionCompletaSegundos: segundos(medicion.msEnTotal),
  };
  process.stdout.write(`MEDICION ${JSON.stringify(resultado)}\n`);
}

describe.runIf(APLICACIONES_A_MEDIR > 0)('medición a mano', () => {
  it.each([
    { forma: 'un ciclo por aplicación', ciclos: APLICACIONES_A_MEDIR, dividirUno: false },
    { forma: 'diez ciclos, uno dividido', ciclos: 10, dividirUno: true },
  ])('$forma: compra con fecha anterior y flete nuevo', async ({ forma, ciclos, dividirUno }) => {
    const armado = await armar({
      aplicaciones: APLICACIONES_A_MEDIR,
      otrasSalidas: APLICACIONES_A_MEDIR * (SALIDAS_POR_APLICACION - 1),
      ciclos,
      dividirUno,
    });
    await e.flete([armado.entradaId], { monto: '100.00' });
    await rellenarEventos();

    informar(forma, 'compra con fecha anterior', await unaCompraAnterior(armado));
    informar(forma, 'flete nuevo', await unFlete(armado));

    expect(await e.h.hechosConError()).toEqual([]);
  });
});
