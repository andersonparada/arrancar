import { readFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';

/** Los ciclos se cierran el 2026-12-01 y las cosechas son hasta el 2026-12-05: el reloj fijo mantiene la ventana de 90 días. */
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const RUTA = '/api/cultivos/cosechas';
const CLAVE = 'cultivos.cosechas';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let bodegaId = '';
let maizId = '';
let frijolId = '';
let rastrojoId = '';
let cuentaDeIngresosId = '';
let contador = 0;

async function cicloNuevo(): Promise<string> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `CF-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `CFG-${contador}` }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

/** Cosecha `[artículo, cantidad]` en el ciclo. */
const cosechar = (cicloId: string, [articuloId, cantidad]: [string, string], fecha = '2026-09-15') =>
  propietario.post(RUTA, {
    cicloId,
    fecha,
    bodegaId,
    renglones: [{ articuloId, cantidad, metodoDeMedicion: 'bascula' }],
  });

async function configurar(clave: string, valor: unknown): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: escenario.cuenta.empresaId });
  const cambio = await entorno.soporte.put(`/api/configuracion/${CLAVE}.${clave}`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba',
  });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
}

async function restablecer(clave: string): Promise<void> {
  await entorno.soporte.delete(`/api/configuracion/${CLAVE}.${clave}?nivel=empresa&motivo=Prueba`);
}

/** Cierra el ciclo después de su cosecha de maíz (Q1,000 de valor), así el rastrojo es de poca importancia. */
async function cerrarElCiclo(cicloId: string, fecha: string): Promise<void> {
  const maiz = await cosechar(cicloId, [maizId, '100'], '2026-11-15');
  expect(maiz.estado, JSON.stringify(maiz.cuerpo)).toBe(201);
  await cerrarEnLaBase(cicloId, fecha);
}

const cerrarEnLaBase = (cicloId: string, fecha: string) =>
  consultar(`update cultivos.ciclos set estado = 'cerrado', fecha_de_cierre = $2 where id = $1`, [cicloId, fecha]);

const filaDelCiclo = async (cicloId: string) =>
  (
    await consultar<{ coproducto_aparte: string | null; sin_produccion_esperada: string | null }>(
      'select coproducto_aparte, sin_produccion_esperada from cultivos.ciclos where id = $1',
      [cicloId],
    )
  )[0]!;

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariocfgciclo', ['contabilidad']);
  propietario = escenario.cuenta.propietario;
  const referencias: ReferenciasDeArticulo = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  const nuevoArticulo = () =>
    crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'producto_terminado', manejaLotes: true });
  [maizId, frijolId, rastrojoId] = [await nuevoArticulo(), await nuevoArticulo(), await nuevoArticulo()];
  const productos = await propietario.put(`/api/cultivos/cultivos/${escenario.anualId}/productos`, {
    productos: [
      { articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '10' },
      { articuloId: frijolId, papel: 'coproducto', cuentaEnProduccion: false, precioDeReferencia: '5' },
      {
        articuloId: rastrojoId,
        papel: 'subproducto',
        cuentaEnProduccion: false,
        precioDeReferencia: '1',
        costosDeVentaEstimados: '10',
      },
    ],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  await fijarElInicioDeLaEmpresa(escenario.cuenta, '2026-01-01');
  const inicio = await propietario.put('/api/contabilidad/inicio', {
    fecha: '2026-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const raiz = await propietario.post('/api/contabilidad/cuentas', {
    codigo: '4',
    nombre: 'Resultados',
    esDeDetalle: false,
    naturaleza: 'deudora',
    tipo: 'resultados',
  });
  expect(raiz.estado, JSON.stringify(raiz.cuerpo)).toBe(201);
  cuentaDeIngresosId = await crearCuentaDeDetalle(propietario, {
    codigo: '4.9',
    nombre: 'Otros ingresos',
    resultados: true,
    naturaleza: 'acreedora',
  });
});

describe('la configuración de las cosechas queda fija en el ciclo', () => {
  it('la primera cosecha la copia y un cambio posterior solo rige para los ciclos sin cosechas', async () => {
    const primero = await cicloNuevo();
    const sinCopia = await filaDelCiclo(primero);
    const primera = await cosechar(primero, [maizId, '10']);
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    await configurar('coproducto_aparte', 'rechazar');

    const frijolEnElViejo = await cosechar(primero, [frijolId, '4']);
    const segundo = await cicloNuevo();
    const frijolEnElNuevo = await cosechar(segundo, [frijolId, '4']);
    await restablecer('coproducto_aparte');

    expect(sinCopia.coproducto_aparte).toBeNull();
    expect(await filaDelCiclo(primero)).toMatchObject({
      coproducto_aparte: 'equivalente_por_valor',
      sin_produccion_esperada: 'avisar',
    });
    expect(frijolEnElViejo.estado, JSON.stringify(frijolEnElViejo.cuerpo)).toBe(201);
    expect(frijolEnElNuevo.cuerpo.error.codigo).toBe('coproducto_sin_principal_rechazado');
    expect((await filaDelCiclo(segundo)).coproducto_aparte).toBeNull();
  });
});

describe('migración 0039: los ciclos que ya tienen cosechas copian la configuración vigente', () => {
  it('toma el valor de la empresa o, si no hay, el predeterminado, y no toca los ciclos sin cosechas', async () => {
    const conCosechas = await cicloNuevo();
    const sinCosechas = await cicloNuevo();
    expect((await cosechar(conCosechas, [maizId, '10'])).estado).toBe(201);
    // Simula un ciclo anterior a la migración: el disparador de la 0051 no deja volver a vacío, así que se apaga un momento.
    await consultar('alter table cultivos.ciclos disable trigger ciclos_configuracion_de_cosechas_fija');
    await consultar(
      'update cultivos.ciclos set coproducto_aparte = null, subproducto_aparte = null, sin_produccion_esperada = null where id = $1',
      [conCosechas],
    );
    await consultar('alter table cultivos.ciclos enable trigger ciclos_configuracion_de_cosechas_fija');
    await configurar('coproducto_aparte', 'valor_neto');
    await configurar('sin_produccion_esperada', 'bloquear');
    const archivo = new URL(
      '../modulos/cultivos/migraciones/0039_cu7f_configuracion_de_los_ciclos_con_cosechas.sql',
      import.meta.url,
    );

    await consultar(readFileSync(archivo, 'utf8'));
    await restablecer('coproducto_aparte');
    await restablecer('sin_produccion_esperada');

    expect(await filaDelCiclo(conCosechas)).toMatchObject({
      coproducto_aparte: 'valor_neto',
      sin_produccion_esperada: 'bloquear',
    });
    expect((await filaDelCiclo(sinCosechas)).coproducto_aparte).toBeNull();
  });
});

/** Aunque una prueba falle a medias, la configuración de la empresa vuelve a lo predeterminado. */
afterEach(async () => {
  for (const clave of [
    'dias_subproducto_tras_cierre',
    'subproducto_tras_cierre',
    'cuenta_otros_ingresos_subproductos',
  ]) {
    await restablecer(clave);
  }
});

describe('lista para elegir de Registrar cosecha', () => {
  it('ofrece los ciclos cerrados dentro de los días con solo sus subproductos, y ninguno con rechazar', async () => {
    const cicloId = await cicloNuevo();
    await cerrarElCiclo(cicloId, '2026-12-01');
    const cerrados = async () => (await propietario.get('/api/cultivos/catalogos')).cuerpo;

    const conRechazar = await cerrados();
    await configurar('subproducto_tras_cierre', 'costo_cero');
    const conCostoCero = await cerrados();
    await configurar('dias_subproducto_tras_cierre', 5);
    const fueraDeLaVentana = await cerrados();

    expect(conRechazar.ciclosCerradosParaSubproductos).toEqual([]);
    expect(conCostoCero.ciclosCerradosParaSubproductos).toContainEqual(
      expect.objectContaining({ id: cicloId, fechaDeCierre: '2026-12-01' }),
    );
    const productos = conCostoCero.productosDeCiclosCerrados.find((p: { cicloId: string }) => p.cicloId === cicloId);
    expect(productos.productos).toEqual([expect.objectContaining({ articuloId: rastrojoId, papel: 'subproducto' })]);
    expect(fueraDeLaVentana.ciclosCerradosParaSubproductos.map((c: { id: string }) => c.id)).not.toContain(cicloId);
  });
});

describe('subproducto con el ciclo cerrado', () => {
  it('con rechazar (lo predeterminado) se pide vender directo en Ventas', async () => {
    const cicloId = await cicloNuevo();
    await cerrarElCiclo(cicloId, '2026-12-01');

    const rechazada = await cosechar(cicloId, [rastrojoId, '50'], '2026-12-05');

    expect(rechazada.cuerpo.error.codigo).toBe('subproducto_de_ciclo_cerrado');
  });

  it('con costo_cero entra a la bodega sin costo y deja el ciclo como estaba', async () => {
    await configurar('subproducto_tras_cierre', 'costo_cero');
    const cicloId = await cicloNuevo();
    await cerrarElCiclo(cicloId, '2026-12-01');

    const cosecha = await cosechar(cicloId, [rastrojoId, '50'], '2026-12-05');
    const fuera = await cosechar(cicloId, [rastrojoId, '50'], '2026-11-20');
    const principal = await cosechar(cicloId, [maizId, '5'], '2026-12-05');

    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    expect(cosecha.cuerpo).toMatchObject({ valuacion: 'costo', costoTotal: '0.00' });
    expect(fuera.cuerpo.error.codigo).toBe('cosecha_anterior_al_cierre');
    expect(principal.cuerpo.error.codigo).toBe('ciclo_no_abierto');
  });

  it('con otros_ingresos entra a su valor neto contra la cuenta configurada y se puede anular sin reabrir', async () => {
    await configurar('subproducto_tras_cierre', 'otros_ingresos');
    const cicloId = await cicloNuevo();
    await cerrarElCiclo(cicloId, '2026-12-01');

    const sinCuenta = await cosechar(cicloId, [rastrojoId, '50'], '2026-12-05');
    await configurar('cuenta_otros_ingresos_subproductos', cuentaDeIngresosId);
    const cosecha = await cosechar(cicloId, [rastrojoId, '50'], '2026-12-05');
    const anulada = await propietario.post(`${RUTA}/${cosecha.cuerpo.id}/anular`, { motivo: 'Se pesó mal' });

    expect(sinCuenta.cuerpo.error.codigo).toBe('cuenta_de_otros_ingresos_invalida');
    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    expect(cosecha.cuerpo).toMatchObject({ valuacion: 'otros_ingresos', costoTotal: '45.00' });
    const [fila] = await consultar<{ cuenta: string }>(
      'select cuenta_de_otros_ingresos_id::text as cuenta from cultivos.cosechas where id = $1',
      [cosecha.cuerpo.id],
    );
    expect(fila!.cuenta).toBe(cuentaDeIngresosId);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  });

  it('una cuenta de resultados deudora (de gasto o costo) no sirve como cuenta de otros ingresos', async () => {
    const deCosto = await crearCuentaDeDetalle(propietario, {
      codigo: '4.8',
      nombre: 'Costo de ventas',
      resultados: true,
    });
    await configurar('subproducto_tras_cierre', 'otros_ingresos');
    await configurar('cuenta_otros_ingresos_subproductos', deCosto);
    const cicloId = await cicloNuevo();
    await cerrarElCiclo(cicloId, '2026-12-01');

    const rechazada = await cosechar(cicloId, [rastrojoId, '50'], '2026-12-05');

    expect(rechazada.estado).toBe(422);
    expect(rechazada.cuerpo.error.codigo).toBe('cuenta_de_otros_ingresos_invalida');
  });
});
