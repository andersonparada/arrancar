import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { enlazarOtrosIngresos, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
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

/**
 * El caso (d) de la decisión 4 (subproducto sin precio con costo_cero) no se prueba aquí: una restricción de la base impide
 * guardar un subproducto sin precio, así que solo lo cubre la prueba del caso de uso.
 */
/** El caso de la finca de referencia: maíz con 30 % de costos de venta y rastrojo en pie, con el umbral del 10 %. */
const RUTA = '/api/cultivos/cosechas';
const CLAVE = 'cultivos.cosechas';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let bodegaId = '';
let maizId = '';
let rastrojoId = '';
let contador = 0;

async function cicloNuevo(): Promise<string> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `NT-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `NET-${contador}` }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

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

/** El principal se registra con el ciclo abierto (50 qq por Q200, Q7,000 netos) y luego el ciclo se cierra el 2026-12-01. */
async function cicloCerradoConMaiz(): Promise<string> {
  const cicloId = await cicloNuevo();
  const maiz = await cosechar(cicloId, [maizId, '50'], '2026-11-15');
  expect(maiz.estado, JSON.stringify(maiz.cuerpo)).toBe(201);
  await consultar(`update cultivos.ciclos set estado = 'cerrado', fecha_de_cierre = '2026-12-01' where id = $1`, [
    cicloId,
  ]);
  return cicloId;
}

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietarioneto', ['contabilidad']);
  propietario = escenario.cuenta.propietario;
  const referencias: ReferenciasDeArticulo = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  const nuevoArticulo = () =>
    crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'producto_terminado', manejaLotes: true });
  [maizId, rastrojoId] = [await nuevoArticulo(), await nuevoArticulo()];
  const productos = await propietario.put(`/api/cultivos/cultivos/${escenario.anualId}/productos`, {
    productos: [
      {
        articuloId: maizId,
        papel: 'principal',
        cuentaEnProduccion: true,
        precioDeReferencia: '200',
        costosDeVentaEstimados: '30',
      },
      { articuloId: rastrojoId, papel: 'subproducto', cuentaEnProduccion: false, precioDeReferencia: '500' },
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
});

afterEach(async () => {
  for (const clave of ['subproducto_tras_cierre']) {
    await entorno.soporte.delete(`/api/configuracion/${CLAVE}.${clave}?nivel=empresa&motivo=Prueba`);
  }
});

describe('el umbral de poca importancia se mide en valor neto, no en bruto', () => {
  it('con el ciclo abierto, el rastrojo (12.5 % neto, 9.09 % bruto) sale con el aviso subproducto_importante', async () => {
    const cicloId = await cicloNuevo();
    expect((await cosechar(cicloId, [maizId, '50'], '2026-11-15')).estado).toBe(201);

    const cosecha = await cosechar(cicloId, [rastrojoId, '2'], '2026-11-20');

    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    expect(cosecha.cuerpo.avisos.map((aviso: { codigo: string }) => aviso.codigo)).toContain('subproducto_importante');
  });

  it('con el ciclo cerrado y costo_cero se rechaza con subproducto_importante_tras_cierre', async () => {
    await configurar('subproducto_tras_cierre', 'costo_cero');
    const cicloId = await cicloCerradoConMaiz();

    const rechazada = await cosechar(cicloId, [rastrojoId, '2'], '2026-12-05');

    expect(rechazada.estado).toBe(422);
    expect(rechazada.cuerpo.error.codigo).toBe('subproducto_importante_tras_cierre');
  });

  it('con otros_ingresos y Contabilidad activa, sin enlace de ningún rol se rechaza sin hablar de cuentas', async () => {
    await configurar('subproducto_tras_cierre', 'otros_ingresos');
    const cicloId = await cicloCerradoConMaiz();

    const rechazada = await cosechar(cicloId, [rastrojoId, '2'], '2026-12-05');

    expect(rechazada.estado).toBe(422);
    expect(rechazada.cuerpo.error).toMatchObject({
      codigo: 'otros_ingresos_sin_enlace',
      detalles: { rolesPorEnlazar: ['otros_ingresos_de_subproductos', 'otros_ingresos'] },
    });
    expect(rechazada.cuerpo.error.mensaje).toContain('Avise al administrador');
  });

  it('con otros_ingresos y el enlace de «Otros ingresos» entra por Q1,000 y sin el aviso, porque no depende del umbral', async () => {
    await configurar('subproducto_tras_cierre', 'otros_ingresos');
    await enlazarOtrosIngresos(propietario);
    const cicloId = await cicloCerradoConMaiz();

    const cosecha = await cosechar(cicloId, [rastrojoId, '2'], '2026-12-05');

    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    expect(cosecha.cuerpo).toMatchObject({ valuacion: 'otros_ingresos', costoTotal: '1000.00' });
    expect(cosecha.cuerpo.avisos.map((aviso: { codigo: string }) => aviso.codigo)).not.toContain(
      'subproducto_importante',
    );
  });

  it('la fecha límite de la ventana sale en dd/mm/aaaa', async () => {
    await configurar('subproducto_tras_cierre', 'costo_cero');
    const cicloId = await cicloCerradoConMaiz();
    await consultar(`update cultivos.ciclos set fecha_de_cierre = '2026-08-01' where id = $1`, [cicloId]);

    const fuera = await cosechar(cicloId, [rastrojoId, '2'], '2026-12-05');

    expect(fuera.cuerpo.error.codigo).toBe('subproducto_fuera_de_ventana');
    expect(fuera.cuerpo.error.mensaje).toContain('30/10/2026');
  });
});
