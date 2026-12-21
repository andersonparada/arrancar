/**
 * CU-8, respuesta del 2026-12-21 a los hallazgos (decisión 4): un ciclo que se cierra sin cosechas por siniestro total copia
 * la configuración vigente al cerrar; aunque la empresa la cambie, el subproducto recibido tras el cierre, la reapertura y el
 * segundo cierre usan el mismo método, la copia del ciclo no cambia y lo recibido queda fuera del costo conjunto.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const CLAVE = 'cultivos.cosechas';
const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let bodegaId = '';
let insumoId = '';
let rastrojoId = '';
let cuentaDeIngresosId = '';
let contador = 0;

async function configurar(clave: string, valor: unknown): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const cambio = await entorno.soporte.put(`/api/configuracion/${CLAVE}.${clave}`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba',
  });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
}

const restablecer = (clave: string) =>
  entorno.soporte.delete(`/api/configuracion/${CLAVE}.${clave}?nivel=empresa&motivo=Prueba`);

/** Un ciclo con Q20.00 de insumos, perdido por completo el 15 de septiembre y cerrado el 30, sin una sola cosecha. */
async function cicloCerradoPorSiniestro(): Promise<{ cicloId: string; cierre: Record<string, unknown> }> {
  contador += 1;
  const parcelaId = await crearParcelaSembrable(e, { codigo: `SN-${contador}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(e, parcelaId, { codigo: `SIN-${contador}` }));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const cicloId = creado.cuerpo.id as string;
  const rubro = await propietario.post('/api/cultivos/rubros', {
    nombre: `Rubro SN ${contador}`,
    orden: 1,
    activo: true,
  });
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId: rubro.cuerpo.id },
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  const area = Number((await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo.parcelas[0].areaSembradaM2);
  const perdida = await propietario.post('/api/cultivos/perdidas', {
    ...{ cicloId, fecha: '2026-09-15', causa: 'granizo', porcentaje: '100', soporte: 'acta_notarial' },
    parcelas: [{ parcelaId, superficieM2: area.toFixed(2) }],
  });
  expect(perdida.estado, JSON.stringify(perdida.cuerpo)).toBe(201);
  const cierre = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: '2026-09-30' });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
  return { cicloId, cierre: cierre.cuerpo.cierre };
}

const rastrojoTrasElCierre = (cicloId: string) =>
  propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha: '2026-10-05', bodegaId },
    renglones: [{ articuloId: rastrojoId, cantidad: '50', metodoDeMedicion: 'bascula' }],
  });

const copiaDelCiclo = async (cicloId: string) =>
  (
    await consultar<{ coproducto_aparte: string; subproducto_aparte: string; sin_produccion_esperada: string }>(
      'select coproducto_aparte, subproducto_aparte, sin_produccion_esperada from cultivos.ciclos where id = $1',
      [cicloId],
    )
  )[0];

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'propietariosiniestro', ['contabilidad']);
  propietario = e.cuenta.propietario;
  const referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  const nuevo = (tipoDeInventario: 'producto_terminado' | 'materia_prima') =>
    crearArticuloDe(e.cuenta, referencias, { tipoDeInventario, manejaLotes: tipoDeInventario !== 'materia_prima' });
  const maizId = await nuevo('producto_terminado');
  [rastrojoId, insumoId] = [await nuevo('producto_terminado'), await nuevo('materia_prima')];
  await entrada(propietario, {
    ...{ bodegaId, fecha: '2026-03-01' },
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const productos = await propietario.put(`/api/cultivos/cultivos/${e.anualId}/productos`, {
    productos: [
      { articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '10' },
      { articuloId: rastrojoId, papel: 'subproducto', cuentaEnProduccion: false, precioDeReferencia: '1' },
    ],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  await fijarElInicioDeLaEmpresa(e.cuenta, '2026-01-01');
  const inicio = await propietario.put('/api/contabilidad/inicio', {
    fecha: '2026-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const raiz = await propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo: '4', nombre: 'Resultados', esDeDetalle: false, naturaleza: 'deudora', tipo: 'resultados' },
  });
  expect(raiz.estado, JSON.stringify(raiz.cuerpo)).toBe(201);
  cuentaDeIngresosId = await crearCuentaDeDetalle(propietario, {
    ...{ codigo: '4.9', nombre: 'Otros ingresos', resultados: true, naturaleza: 'acreedora' },
  });
});

afterEach(async () => {
  for (const clave of ['coproducto_aparte', 'subproducto_tras_cierre', 'cuenta_otros_ingresos_subproductos'])
    await restablecer(clave);
});

describe('un ciclo cerrado por siniestro total, sin cosechas', () => {
  it('con otros_ingresos, reabrir y cerrar de nuevo usa el mismo método y deja el subproducto fuera del costo', async () => {
    const { cicloId, cierre } = await cicloCerradoPorSiniestro();
    const copia = await copiaDelCiclo(cicloId);
    await configurar('coproducto_aparte', 'valor_neto');
    await configurar('subproducto_tras_cierre', 'otros_ingresos');
    await configurar('cuenta_otros_ingresos_subproductos', cuentaDeIngresosId);

    const rastrojo = await rastrojoTrasElCierre(cicloId);
    const reabierto = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Faltaba un costo' });
    const otraVez = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: '2026-09-30' });

    expect(cierre.metodo).toEqual({
      ...{ coproductoAparte: 'equivalente_por_valor', subproductoAparte: 'valor_neto_con_tope' },
      ...{ sinProduccionEsperada: 'avisar', origen: 'vigente_al_cerrar' },
    });
    expect(rastrojo.estado, JSON.stringify(rastrojo.cuerpo)).toBe(201);
    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(reabierto.cuerpo.avisos).toContainEqual({
      codigo: 'cosechas_tras_cierre_fuera_del_costo',
      mensaje: expect.stringContaining('1 cosecha anotada después del cierre'),
    });
    expect(otraVez.estado, JSON.stringify(otraVez.cuerpo)).toBe(200);
    expect(otraVez.cuerpo.cierre).toMatchObject({
      metodo: { ...(cierre.metodo as object), origen: 'copia_del_ciclo' },
      costoReal: cierre.costoReal,
      perdidas: cierre.perdidas,
      ajustado: cierre.ajustado,
      deterioro: cierre.deterioro,
    });
    expect(await copiaDelCiclo(cicloId)).toEqual(copia);
  });

  it('con costo_cero, un subproducto con precio se rechaza por importante', async () => {
    await configurar('subproducto_tras_cierre', 'costo_cero');
    const { cicloId } = await cicloCerradoPorSiniestro();

    const rastrojo = await rastrojoTrasElCierre(cicloId);

    expect(rastrojo.estado, JSON.stringify(rastrojo.cuerpo)).toBe(422);
    expect(rastrojo.cuerpo.error.codigo).toBe('subproducto_importante_tras_cierre');
    expect(rastrojo.cuerpo.error.mensaje).toContain('reabra el ciclo');
  });
});
