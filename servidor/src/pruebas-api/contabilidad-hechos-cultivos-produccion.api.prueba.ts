/**
 * Cultivos llega a Contabilidad por Inventarios y Activos fijos (CU-CT-b, §9.3): los insumos aplicados y la cosecha contra
 * el inventario del tipo de cada artículo, la plantación en producción al activo de su clase, y el cierre del ciclo, que
 * espera en la bandeja a que Inventarios reparta su ajuste (CT-INV-b).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  RUTA_DE_PLANTACIONES,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let referencias: ReferenciasDeArticulo;
let bodegaId = '';
let rubroId = '';
let insumoId = '';
let maizId = '';
let contador = 0;
const cuentas = {} as Record<'enProceso' | 'formacion' | 'materia' | 'producto' | 'activo', string>;

const enlazar = async (rol: string, cuentaId: string, llave: string | null = null) => {
  const respuesta = await propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
  expect(respuesta.estado, `${rol}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
};

async function cuentaDeInventario(codigo: string, nombre: string): Promise<string> {
  const respuesta = await propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo, nombre, esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
    ...{ rubro: 'inventarios', claseDeFlujo: 'operacion' },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

async function prepararContabilidad(): Promise<void> {
  await fijarElInicioDeLaEmpresa(e.cuenta, '2026-01-01');
  const inicio = await propietario.put('/api/contabilidad/inicio', {
    ...{ fecha: '2026-01-01', caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  await propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo: '1', nombre: 'Activo', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' },
  });
  cuentas.enProceso = await crearCuentaDeDetalle(propietario, { codigo: '1.1', nombre: 'En proceso' });
  cuentas.formacion = await crearCuentaDeDetalle(propietario, { codigo: '1.2', nombre: 'En formación' });
  cuentas.materia = await cuentaDeInventario('1.3', 'Materia prima');
  cuentas.producto = await cuentaDeInventario('1.4', 'Producto terminado');
  cuentas.activo = await crearCuentaDeDetalle(propietario, { codigo: '1.5', nombre: 'Plantaciones' });
  await enlazar('cultivos_en_proceso', cuentas.enProceso);
  await enlazar('plantaciones_en_formacion', cuentas.formacion);
  await enlazar('inventario', cuentas.materia, 'materia_prima');
  await enlazar('inventario', cuentas.producto, 'producto_terminado');
  await enlazar('activo_fijo', cuentas.activo);
}

async function nuevoCiclo(): Promise<string> {
  const parcelaId = await crearParcelaSembrable(e, { codigo: `CP-${(contador += 1)}`, uso: 'cultivo_anual' });
  const cuerpo = cuerpoDeCiclo(e, parcelaId, { codigo: `CP-${contador}`, produccionEsperada: '36000' });
  const creado = await propietario.post(RUTA_DE_CICLOS, cuerpo);
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

/** Q20.00 de insumos: 10 de las unidades que costaron Q2.00 cada una. */
async function aplicar(cicloId: string): Promise<string> {
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId },
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  return aplicada.cuerpo.id as string;
}

const anular = async (ruta: string) => {
  const respuesta = await propietario.post(`${ruta}/anular`, { motivo: 'Se anotó dos veces' });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const saldos = () => Promise.all(Object.values(cuentas).map(saldoDeLaCuenta));

const hechosDe = (nombre: string) =>
  comoPropietario<{ estado: string; error_codigo: string | null }>(
    `select estado, error_codigo from contabilidad.hechos where empresa_id = $1 and nombre = $2 order by procesado_en`,
    [e.cuenta.empresaId, nombre],
  );

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'hechosproduccion', ['activos-fijos', 'contabilidad']);
  propietario = e.cuenta.propietario;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  await prepararContabilidad();
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  insumoId = await crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  maizId = await crearArticuloDe(e.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  await entrada(propietario, {
    ...{ bodegaId, fecha: '2026-03-01' },
    renglones: [{ articuloId: insumoId, cantidad: '1000', costoTotal: '2000.00' }],
  });
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Insumos', orden: 1, activo: true });
  rubroId = rubro.cuerpo.id as string;
  const productos = await propietario.put(`/api/cultivos/cultivos/${e.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.50' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
});

describe('insumos y cosecha', () => {
  it('la aplicación pasa del inventario de materia prima a en proceso, y anularla la devuelve', async () => {
    const cicloId = await nuevoCiclo();
    const [enProceso, , materia] = await saldos();

    const aplicacionId = await aplicar(cicloId);

    expect(await saldoDeLaCuenta(cuentas.enProceso)).toBe(enProceso! + 2_000);
    expect(await saldoDeLaCuenta(cuentas.materia)).toBe(materia! - 2_000);
    await anular(`/api/cultivos/aplicaciones/${aplicacionId}`);
    expect(await saldoDeLaCuenta(cuentas.enProceso)).toBe(enProceso);
    expect(await saldoDeLaCuenta(cuentas.materia)).toBe(materia);
  });

  it('la cosecha entra al inventario de producto terminado, anularla la deshace y el cierre espera', async () => {
    const cicloId = await nuevoCiclo();
    await aplicar(cicloId);
    const antes = await saldos();
    const cosechar = () =>
      propietario.post('/api/cultivos/cosechas', {
        ...{ cicloId, fecha: '2026-09-15', bodegaId },
        renglones: [{ articuloId: maizId, cantidad: '100', metodoDeMedicion: 'bascula' }],
      });

    const primera = await cosechar();
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    const entro = (await saldoDeLaCuenta(cuentas.producto)) - antes[3]!;
    expect(entro).toBeGreaterThan(0);
    expect(await saldoDeLaCuenta(cuentas.enProceso)).toBe(antes[0]! - entro);
    await anular(`/api/cultivos/cosechas/${primera.cuerpo.id as string}`);
    expect(await saldos()).toEqual(antes);

    expect((await cosechar()).estado).toBe(201);
    const cierre = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: '2026-09-30' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(await hechosDe('cultivos.ciclo_cerrado')).toEqual([
      { estado: 'con_error', error_codigo: 'cierre_pendiente_de_inventarios' },
    ]);
    const reabierto = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Faltó un costo' });
    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(await hechosDe('cultivos.ciclo_reabierto')).toEqual([
      { estado: 'con_error', error_codigo: 'alta_por_contabilizar' },
    ]);
  });

  it('una anulación cuya alta quedó sin enlace no se da por resuelta', async () => {
    const parcelaId = await crearParcelaSembrable(e, { codigo: 'CP-PE', uso: 'cultivo_anual' });
    const creado = await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(e, parcelaId, { codigo: 'CP-PE' }));
    const cicloId = creado.cuerpo.id as string;
    await aplicar(cicloId);
    const perdida = await propietario.post('/api/cultivos/perdidas', {
      ...{ cicloId, fecha: '2026-09-15', causa: 'granizo', soporte: 'ninguno', porcentaje: '50' },
      parcelas: [{ parcelaId, superficieM2: '1000' }],
    });
    expect(perdida.estado, JSON.stringify(perdida.cuerpo)).toBe(201);

    await anular(`/api/cultivos/perdidas/${perdida.cuerpo.id as string}`);

    expect(await hechosDe('cultivos.perdida_registrada')).toEqual([
      { estado: 'con_error', error_codigo: 'falta_enlace' },
    ]);
    expect(await hechosDe('cultivos.perdida_anulada')).toEqual([
      { estado: 'con_error', error_codigo: 'alta_por_contabilizar' },
    ]);
  });
});

describe('plantación en producción', () => {
  it('el costo pasa de en formación al activo de su clase, y anular el inicio lo devuelve', async () => {
    const parcelaId = await crearParcelaSembrable(e, { codigo: 'CP-PL', uso: 'cultivo_permanente' });
    const creada = await propietario.post(RUTA_DE_PLANTACIONES, {
      ...{ codigo: 'PL-CT', localidadId: e.localidadId, cultivoId: e.permanenteId },
      ...{ fechaDeSiembra: '2026-03-01', plantas: 100 },
      parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    await aplicar(creada.cuerpo.cicloDeFormacionId as string);
    const [, formacion, , , activo] = await saldos();

    const ruta = `${RUTA_DE_PLANTACIONES}/${creada.cuerpo.id as string}`;
    const inicio = await propietario.post(`${ruta}/iniciar-produccion`, { fecha: '2026-09-10' });

    expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
    expect(await saldoDeLaCuenta(cuentas.formacion)).toBe(formacion! - 2_000);
    expect(await saldoDeLaCuenta(cuentas.activo)).toBe(activo! + 2_000);
    const anulado = await propietario.post(`${ruta}/anular-inicio`, { motivo: 'Se adelantó' });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await saldoDeLaCuenta(cuentas.formacion)).toBe(formacion);
    expect(await saldoDeLaCuenta(cuentas.activo)).toBe(activo);
  });
});
