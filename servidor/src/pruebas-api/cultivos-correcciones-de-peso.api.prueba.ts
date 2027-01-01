/** D2: corregir el peso de lo producido que ya se aplicó a una siembra cambia el costo del ciclo, con el mes abierto o no. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { ORDENES, anotar, lote, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import { prepararMermelada } from './soporte/escenario-de-mermelada.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import { prepararProduccion, type EscenarioDeProduccion } from './soporte/escenario-de-produccion.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T18:00:00Z') });

const entorno = usarEntornoApi();

let e: EscenarioDeProduccion;
let cortador: ClienteApi;
let cicloId: string;
let rubroId: string;

const dueno = () => e.cuenta.propietario;

async function crear(ruta: string, cuerpo: object): Promise<string> {
  const creado = await dueno().post(ruta, cuerpo);
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

async function sembrar(): Promise<void> {
  const anualId = await crear('/api/cultivos/cultivos', {
    nombre: 'Maíz',
    clase: 'anual',
    diasDeCiclo: 120,
    activo: true,
  });
  const siembras = {
    ...{ cuenta: e.cuenta, anualId, permanenteId: '' },
    localidadId: await crearLocalidadDePrueba(dueno(), 'PES-1'),
    tipoId: await tipoDeParcelaDePrueba(dueno()),
  };
  rubroId = await crear('/api/cultivos/rubros', { nombre: 'Insumos', orden: 1, activo: true });
  const parcelaId = await crearParcelaSembrable(siembras, { codigo: 'PE-1', uso: 'cultivo_anual' });
  const cuerpo = cuerpoDeCiclo(siembras, parcelaId, {
    ...{ codigo: 'PE-C1', produccionEsperada: '36000', fechaDeSiembraPlaneada: '2026-02-01' },
    parcelas: [{ parcelaId, cantidad: '4000', unidad: 'm2' }],
  });
  cicloId = await crear(RUTA_DE_CICLOS, cuerpo);
}

async function costoDelCiclo(): Promise<number> {
  const [fila] = await comoPropietario<{ centavos: string }>(
    'select coalesce((sum(monto) * 100)::bigint, 0)::text as centavos from cultivos.costos_del_ciclo where ciclo_id = $1',
    [cicloId],
  );
  return Number(fila!.centavos);
}

/** Un lote de 98 frascos del que se aplican 20 al ciclo; eran 90. Devuelve cómo sube el costo del ciclo. */
async function corregirLoAplicado(fecha: string, antesDeAprobar: () => Promise<void> = async () => {}) {
  const m = await prepararMermelada(e);
  const orden = (await anotar(cortador, lote(e, m, { fecha }))).orden;
  const [delLote] = await comoPropietario<{ id: string }>('select id from inventarios.lotes where articulo_id = $1', [
    m.producto,
  ]);
  const antes = await costoDelCiclo();
  const renglones = [{ articuloId: m.producto, cantidad: '20', loteId: delLote!.id }];
  await crear('/api/cultivos/aplicaciones', { cicloId, fecha, bodegaId: e.bodegaId, rubroId, renglones });
  const aplicado = (await costoDelCiclo()) - antes;
  const pedida = await cortador.post(`${ORDENES}/${orden.id}/correcciones`, {
    ...{ claveDeCaptura: randomUUID(), motivo: 'Se contó mal', comprobacion: 'Se volvió a contar' },
    productos: [{ articuloId: m.producto, cantidadCorrecta: '90' }],
  });
  expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
  await antesDeAprobar();
  const ruta = `/api/produccion/correcciones/${pedida.cuerpo.id}`;
  const { huella } = (await dueno().get(ruta)).cuerpo;
  const aprobada = await dueno().post(`${ruta}/aprobar`, { huella, confirmaciones: { errorDePeso: true } });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  const total = Number((await dueno().get(`${ORDENES}/${orden.id}`)).cuerpo.costos.costoTotal);
  return { aplicado, despues: (await costoDelCiclo()) - antes, esperado: Math.round((total * 100 * 20) / 90) };
}

beforeAll(async () => {
  e = await prepararProduccion(entorno, 'pesoaplicado', ['parcelas', 'cultivos']);
  const permisos = ['ver', 'crear'].map((a) => `produccion.correcciones-de-peso.${a}`);
  cortador = await usuarioConBodegas(entorno, e, {
    ...{ nombres: 'Carlos', bodegaIds: [e.bodegaId] },
    permisos: [...permisos, 'produccion.ordenes.crear', 'produccion.ordenes.ver'],
  });
  await sembrar();
}, 120_000);

describe('lo producido que ya se aplicó a una siembra', () => {
  it('con el mes abierto, el ciclo queda con el costo correcto, sin sumarlo dos veces', async () => {
    const { aplicado, despues, esperado } = await corregirLoAplicado('2026-12-05');

    expect(despues).toBeGreaterThan(aplicado);
    expect(Math.abs(despues - esperado)).toBeLessThanOrEqual(1);
  });

  it('con el mes del lote cerrado, la diferencia también llega al ciclo', async () => {
    const { aplicado, despues, esperado } = await corregirLoAplicado('2026-11-10', async () => {
      for (const mes of ['03', '04', '05', '06', '07', '08', '09', '10', '11']) {
        const cerrado = await cerrarMes(dueno(), `2026-${mes}-01`, { confirmarAvisos: true });
        expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBeLessThan(300);
      }
    });

    expect(despues).toBeGreaterThan(aplicado);
    // Con el mes cerrado lo que aún está en bodega se reparte aparte: puede variar un centavo.
    expect(Math.abs(despues - esperado)).toBeLessThanOrEqual(1);
  });
});
