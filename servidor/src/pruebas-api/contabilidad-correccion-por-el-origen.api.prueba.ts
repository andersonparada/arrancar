/**
 * Lo ya contabilizado se corrige en la cuenta que lo recibió, contra PostgreSQL: el IVA declarado (H2), la nota que fue a
 * «otros ingresos» (H3), el soporte retirado (H4) y el movimiento bancario reclasificado (H10, CT-ORI-n), con el enlace
 * cambiado entre el hecho y su corrección. Las pruebas van en orden y comparten la empresa.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AJUSTES, aprobarAjuste, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import { diasDelEjercicio, haceDias, HOY, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { crearArticulo, entrada } from './soporte/escenario-de-kardex.js';
import { devolver } from './soporte/escenario-de-notas.js';
import { declarar, mesDe } from './soporte/escenario-de-periodos.js';
import {
  lineaDeInventario,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
} from './soporte/escenario-de-recepciones.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;
let aprobador: ClienteApi;
const hace = (anios: number) => Number(HOY.slice(0, 4)) - anios;
const ANIO_ANTERIOR = `${hace(1)}-12-10`;
/** De un año anterior al del inicio de la contabilidad: una nota de este año sobre ella va a «otros ingresos». */
const ANTES_DE_LA_CONTABILIDAD = `${hace(2)}-12-10`;

const ok = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'porelorigen', {
    inicioDeLaEmpresa: `${hace(2)}-01-01`,
    inicio: { fecha: `${hace(1)}-01-01`, caso: 'posterior' },
    modulosExtra: ['bancos'],
    antesDeIniciar: async ({ cuenta }) => {
      const ruta = `/api/empresas/${cuenta.empresaId}/carga-inicial/cerrar`;
      ok(await cuenta.propietario.post(ruta, { motivo: 'Lista' }));
    },
  });
  aprobador = await crearUsuarioConPermisos(entorno, h.e.cuenta, {
    nombres: 'Aprueba correcciones',
    apellidos: 'Del origen',
    permisos: [
      ...['inventarios.ajustes.ver', 'inventarios.ajustes.aprobar'],
      ...['inventarios.costos.ver', 'inventarios.bodegas.ver-todas'],
    ],
  });
  for (const [codigo, nombre, tipo] of [
    ['1.8', 'Más activos', 'balance'],
    ['6.7', 'Más gastos', 'resultados'],
  ]) {
    const mayor = { codigo, nombre, tipo, esDeDetalle: false, naturaleza: 'deudora' };
    ok(await h.propietario.post('/api/contabilidad/cuentas', mayor), 201);
  }
});

type NuevaCuenta = { resultados: boolean; llave: string; rubro: 'resultados_acumulados' };

/** Una cuenta nueva enlazada al rol; devuelve su id. */
async function enlazarNueva(rol: string, codigo: string, por: Partial<NuevaCuenta> = {}) {
  const { llave = null, ...resto } = por;
  const cuentaId = await crearCuentaDeDetalle(h.propietario, { codigo, nombre: `Cuenta ${codigo}`, ...resto });
  ok(await enlazar(h.propietario, rol, { cuentaId, llave }));
  return cuentaId;
}

describe('H2: el IVA declarado se reconoce por la línea de la compra', () => {
  it('con el enlace del crédito fiscal cambiado, va a IVA por rectificar y la cuenta anterior lo conserva', async () => {
    const periodo = mesDe(-2);
    const lineas = [lineaDeInventario(h.e, '1120.00', { esInventario: false })];
    const fechas = { fechaEmision: periodo, fechaRecepcion: periodo };
    const { documentoId } = await registrarDocumento(h.e, { ...fechas, lineas });
    ok(await declarar(h.propietario, periodo));
    const rectificar = await enlazarNueva('iva_por_rectificar', '1.8.01');
    const nuevoIva = await enlazarNueva('iva_credito_fiscal', '1.8.02');
    const antes = await h.saldo('iva');

    const anulacion = { causa: 'fel_anulada_por_el_emisor', motivo: 'Anulada por el emisor' };
    ok(await h.propietario.post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, anulacion));

    expect(await h.saldo('iva')).toBe(antes);
    expect(await saldoDeLaCuenta(nuevoIva)).toBe(0);
    expect(await saldoDeLaCuenta(rectificar)).toBe(-12_000);
    expect(await h.hechosConError()).toEqual([]);
  });
});

/** Una compra anterior al año de la contabilidad recibida y su nota de crédito de este año, que va a «otros ingresos». */
async function notaDeUnaCompraAnterior() {
  const articuloId = await crearArticulo(h.propietario, h.e.referencias);
  const fechas = { fechaEmision: ANTES_DE_LA_CONTABILIDAD, fechaRecepcion: ANTES_DE_LA_CONTABILIDAD };
  const factura = await registrarDocumento(h.e, { ...fechas, lineas: [lineaDeInventario(h.e, '1120.00')] });
  const renglon = { cantidad: '10', monto: '1000.00', articuloId };
  const recibida = await recibir(h.e, [renglonDeRecepcion(h.e, factura.lineaIds[0]!, renglon)], {
    fecha: ANTES_DE_LA_CONTABILIDAD,
  });
  ok(recibida, 201);
  const reciente = haceDias(diasDelEjercicio(6));
  const nota = await registrarDocumento(h.e, {
    ...{ fechaEmision: reciente, fechaRecepcion: reciente, tipo: 'nota_de_credito', serie: 'N' },
    documentoAfectadoId: factura.documentoId,
    lineas: [lineaDeInventario(h.e, '224.00', { esInventario: false })],
  });
  return { lineaId: nota.lineaIds[0]!, entradaId: recibida.cuerpo.documentos[0].renglones[0].movimientoId as string };
}

describe('H3: la nota que fue a «otros ingresos»', () => {
  it('con el enlace cambiado, la devolución lo saca de donde quedó', async () => {
    const antes = await h.saldo('ingresos');
    const nota = await notaDeUnaCompraAnterior();
    expect(await h.saldo('ingresos')).toBe(antes - 20_000);
    const creada = await h.propietario.post('/api/contabilidad/cuentas', {
      ...{ codigo: '6.9', nombre: 'Otros ingresos nuevos', rubro: 'otros_ingresos', claseDeFlujo: 'operacion' },
      ...{ naturaleza: 'acreedora', tipo: 'resultados', esDeDetalle: true },
    });
    ok(creada, 201);
    const nueva = creada.cuerpo.id as string;
    ok(await enlazar(h.propietario, 'otros_ingresos', { cuentaId: nueva }));

    ok(await devolver(h.e, { ...nota, cantidad: '2', dias: diasDelEjercicio(3) }), 201);

    expect(await h.saldo('ingresos')).toBe(antes);
    expect(await saldoDeLaCuenta(nueva)).toBe(0);
    expect(await h.hechosConError()).toEqual([]);
  });
});

/** Faltan 10 unidades sin soporte y luego se completa: Q100.00 con soporte. */
async function faltanteCompletado() {
  // En el ejercicio en curso: con el faltante del año anterior, completar su soporte no mueve el gasto (solo avisa).
  const fecha = haceDias(diasDelEjercicio(4));
  const articuloId = await crearArticulo(h.propietario, h.e.referencias);
  const renglones = [{ articuloId, cantidad: '10', costoTotal: '100.00' }];
  ok(await entrada(h.propietario, { bodegaId: h.e.bodegaId, fecha, causa: 'otra', renglones }), 201);
  const lineas = [{ articuloId, cantidad: '-10', causa: 'robo_o_hurto' }];
  const registrado = await registrarAjuste(h.propietario, { bodegaId: h.e.bodegaId, fecha, lineas });
  ok(await aprobarAjuste(aprobador, registrado.cuerpo.id));
  const ajusteId = registrado.cuerpo.id as string;
  const lineaId = registrado.cuerpo.lineas[0].id as string;
  const ruta = `${AJUSTES}/${ajusteId}/lineas/${lineaId}/soporte-posterior?soporteNumero=MP-1`;
  ok(await aprobador.subirImagen('POST', ruta, await crearImagenPng()));
  return { ajusteId, lineaId };
}

describe('H4: el soporte retirado vuelve desde la cuenta que lo recibió', () => {
  it('con el enlace de «con soporte» cambiado, las dos cuentas de faltantes quedan como antes', async () => {
    const antes = await h.saldo('faltantes');
    const sinSoporte = await h.saldo('noDeducible');
    const faltante = await faltanteCompletado();
    expect(await h.saldo('faltantes')).toBe(antes + 10_000);
    const nueva = await enlazarNueva('faltantes_de_inventario', '6.7.02', { resultados: true, llave: 'con_soporte' });
    const ruta = `${AJUSTES}/${faltante.ajusteId}/lineas/${faltante.lineaId}/dejar-sin-soporte`;

    ok(await aprobador.post(ruta, { motivo: 'El acta no sirve' }));

    expect(await h.saldo('faltantes')).toBe(antes);
    expect(await saldoDeLaCuenta(nueva)).toBe(0);
    expect(await h.saldo('noDeducible')).toBe(sinSoporte + 10_000);
    expect(await h.hechosConError()).toEqual([]);
  });
});

describe('las líneas son de su empresa', () => {
  it('otra empresa de la misma cuenta no las ve', async () => {
    const { cuentaId, empresaId } = h.e.cuenta;
    const contar = { sql: 'select count(*)::int as total from contabilidad.lineas_de_partida', parametros: [] };

    const [propias] = await comoAplicacion<{ total: number }>({ cuentaId, empresaId }, contar);
    const [ajenas] = await comoAplicacion<{ total: number }>({ cuentaId, empresaId: randomUUID() }, contar);

    expect(propias!.total).toBeGreaterThan(0);
    expect(ajenas!.total).toBe(0);
  });
});

const banco = {} as Record<
  'cuentaBancariaId' | 'x' | 'y' | 'z' | 'cuentaX' | 'cuentaY' | 'cuentaZ' | 'ajustes',
  string
>;

/** Una cuenta con su saldo desde el año anterior: admite movimientos de ese año. */
async function crearCuentaDesdeElAnioAnterior(): Promise<string> {
  const nombre = 'Cuenta del origen';
  const creado = await h.propietario.post('/api/bancos/bancos', { nombre, observaciones: null, activo: true });
  ok(creado, 201);
  const cuenta = await h.propietario.post('/api/bancos/cuentas-bancarias', {
    ...{ nombre, bancoId: creado.cuerpo.id, numero: '1', tipo: 'monetaria', observaciones: null, activo: true },
  });
  ok(cuenta, 201);
  const saldo = await h.propietario.post('/api/bancos/saldos-iniciales', {
    ...{ cuentaBancariaId: cuenta.cuerpo.id, tipo: 'credito', fecha: `${hace(1)}-01-01`, monto: '1000.00' },
    ...{ referencia: null, observaciones: null },
  });
  ok(saldo, 201);
  return cuenta.cuerpo.id as string;
}

async function crearConcepto(nombre: string): Promise<string> {
  const creado = await h.propietario.post('/api/bancos/conceptos', {
    ...{ nombre, aplicaA: 'ambos', actividadDeFlujo: 'operacion', grupoDeFlujo: null, activo: true },
    ...{ esCargoBancario: false, pideDatosDeIntereses: false, admiteFactura: false },
  });
  ok(creado, 201);
  return creado.cuerpo.id as string;
}

async function notaDe(fecha: string): Promise<string> {
  const creada = await h.propietario.post('/api/bancos/notas', {
    ...{ tipo: 'debito', fecha, monto: '100.00', referencia: 'Nota', beneficiario: null, observaciones: null },
    ...{ cuentaBancariaId: banco.cuentaBancariaId, conceptoId: banco.x },
  });
  ok(creada, 201);
  return creada.cuerpo.id as string;
}

async function reclasificar(movimientoId: string, conceptoId: string): Promise<void> {
  ok(await h.propietario.post('/api/bancos/notas/reclasificar', { movimientoIds: [movimientoId], conceptoId }));
}

const saldosDelBanco = () =>
  Promise.all([banco.cuentaX, banco.cuentaY, banco.cuentaZ, banco.ajustes].map(saldoDeLaCuenta));

const cambiosDelBanco = async (trabajo: () => Promise<unknown>) => {
  const antes = await saldosDelBanco();
  await trabajo();
  return (await saldosDelBanco()).map((saldo, indice) => saldo - antes[indice]!);
};

describe('H10: reclasificar un movimiento bancario', () => {
  beforeAll(async () => {
    banco.cuentaBancariaId = await crearCuentaDesdeElAnioAnterior();
    banco.x = await conceptoGeneral(h.propietario);
    [banco.y, banco.z] = [await crearConcepto('Otro gasto'), await crearConcepto('Anticipo entregado')];
    await enlazarNueva('cuenta_bancaria', '1.8.03', { llave: banco.cuentaBancariaId });
    banco.cuentaX = await enlazarNueva('concepto_bancario', '6.7.03', { resultados: true, llave: banco.x });
    banco.cuentaY = await enlazarNueva('concepto_bancario', '6.7.04', { resultados: true, llave: banco.y });
    banco.cuentaZ = await enlazarNueva('concepto_bancario', '1.8.04', { llave: banco.z });
    banco.ajustes = await enlazarNueva('ajustes_de_ejercicios_anteriores', '8', { rubro: 'resultados_acumulados' });
  });

  it('en el mismo año sale de la cuenta que se usó, aunque el enlace del concepto haya cambiado', async () => {
    const movimientoId = await notaDe(haceDias(diasDelEjercicio(2)));
    const original = banco.cuentaX;
    const nueva = await crearCuentaDeDetalle(h.propietario, { codigo: '6.7.06', nombre: 'X nueva', resultados: true });
    ok(await enlazar(h.propietario, 'concepto_bancario', { cuentaId: nueva, llave: banco.x }));
    const antes = await saldoDeLaCuenta(original);

    await reclasificar(movimientoId, banco.y);

    expect(await saldoDeLaCuenta(original)).toBe(antes - 10_000);
    expect(await saldoDeLaCuenta(nueva)).toBe(0);
    ok(await enlazar(h.propietario, 'concepto_bancario', { cuentaId: original, llave: banco.x }));
  });

  it('de un año anterior y de resultados a resultados no hay partida y el cierre avisa', async () => {
    const movimientoId = await notaDe(ANIO_ANTERIOR);

    const cambios = await cambiosDelBanco(() => reclasificar(movimientoId, banco.y));

    expect(cambios).toEqual([0, 0, 0, 0]);
    const [hecho] = await comoPropietario<{ estado: string; error_detalle: string }>(
      `select estado, error_detalle from contabilidad.hechos
        where empresa_id = $1 and aviso_codigo = 'reclasificacion_de_ejercicio_anterior'`,
      [h.e.cuenta.empresaId],
    );
    expect(hecho).toMatchObject({ estado: 'sin_partida', error_detalle: expect.stringContaining('rectificar') });
    const mes = deMes(Number(HOY.slice(5, 7)), Number(HOY.slice(0, 4)));
    const { cuerpo } = await h.propietario.post(`${mes}/revision`);
    expect(cuerpo.hallazgos).toContainEqual(
      expect.objectContaining({ codigo: 'reclasificaciones_de_ejercicio_anterior', nivel: 'aviso' }),
    );
  });

  it('de un año anterior hacia balance, el gasto sale por ajustes de ejercicios anteriores', async () => {
    const movimientoId = await notaDe(ANIO_ANTERIOR);

    const cambios = await cambiosDelBanco(() => reclasificar(movimientoId, banco.z));

    expect(cambios).toEqual([0, 0, 10_000, -10_000]);
    expect(await h.hechosConError()).toEqual([]);
  });
});
