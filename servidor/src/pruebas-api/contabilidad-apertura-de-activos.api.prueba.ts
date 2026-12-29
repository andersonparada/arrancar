/**
 * CT-ORI-b: la apertura de Activos fijos trae el auxiliar completo al día anterior al inicio (caso b, con la carga del 1
 * de marzo y la contabilidad desde el 1 de junio), no cuenta dos veces un cierre registrado tarde y la vista previa separa
 * la carga inicial de lo posterior. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle, saldoDeLaCuenta, enlazarCostosManuales } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, datosDeActivo } from './soporte/escenario-de-activos.js';
import { baja } from './soporte/escenario-de-bajas-de-activos.js';
import { cargarSaldo, fijarFechaDeInicio, rutaDeCarga } from './soporte/escenario-de-saldos-de-activos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const INICIO = '2026-06-01';
const ACTIVOS = '/api/activos-fijos/activos';
const DEPRECIACION = '/api/activos-fijos/depreciacion';
const CONTABILIDAD = '/api/contabilidad';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let vehiculosId: string;
let herramientasId: string;
let porBajar: string;
let conCostoPorAtrasar: string;
const cuentas = {} as Record<'activo' | 'herramientas' | 'obra' | 'acumulada' | 'puente', string>;

const propietario = () => cuenta.propietario;
const exigir = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

async function cerrarMes(mes: string): Promise<void> {
  const revision = await propietario().get(`${DEPRECIACION}/${mes}/revision`);
  exigir(await propietario().post(`${DEPRECIACION}/${mes}/cerrar`, { huella: revision.cuerpo.huella }));
}

const reabrirMes = (mes: string) => propietario().post(`${DEPRECIACION}/${mes}/reabrir`, { motivo: 'Falta un flete' });

/** Un activo con un costo manual capitalizado (según la base) el 5 de abril, antes del inicio. */
async function comprar(claseId: string, monto: string, enUsoDesde: string | null): Promise<string> {
  const creado = await propietario().post(ACTIVOS, datosDeActivo(claseId, { fechaDeAdquisicion: '2026-04-05' }));
  exigir(creado, 201);
  const id = creado.cuerpo.id as string;
  const costo = {
    contrapartida: 'compra_sin_factura',
    claseDeCosto: 'adquisicion',
    fecha: '2026-04-05',
    monto,
    documentoDeSoporte: 'Factura 4',
  };
  exigir(await propietario().post(`${ACTIVOS}/${id}/costos`, costo), 201);
  await comoPropietario(`update activos_fijos.costos set creado_en = '2026-04-05T12:00:00Z' where activo_id = $1`, [
    id,
  ]);
  if (enUsoDesde) exigir(await propietario().post(`${ACTIVOS}/${id}/poner-en-uso`, { fechaDeInicioDeUso: enUsoDesde }));
  return id;
}

async function crearCuentasYEnlaces(): Promise<void> {
  for (const [codigo, nombre, tipo] of [
    ['1', 'Activo', 'balance'],
    ['2', 'Gastos', 'resultados'],
  ]) {
    const mayor = { codigo, nombre, tipo, esDeDetalle: false, naturaleza: 'deudora' };
    exigir(await propietario().post(`${CONTABILIDAD}/cuentas`, mayor), 201);
  }
  const balance = (codigo: string, nombre: string) => crearCuentaDeDetalle(propietario(), { codigo, nombre });
  const gasto = (codigo: string, nombre: string) =>
    crearCuentaDeDetalle(propietario(), { codigo, nombre, resultados: true });
  cuentas.activo = await balance('1.1', 'Vehículos');
  cuentas.herramientas = await balance('1.2', 'Herramientas');
  cuentas.obra = await balance('1.3', 'Construcciones en curso');
  cuentas.acumulada = await balance('1.4', 'Depreciación acumulada');
  cuentas.puente = await balance('1.5', 'Puente de apertura');
  const enlaces: Array<[string, string | null, string]> = [
    ['activo_fijo', vehiculosId, cuentas.activo],
    ['activo_fijo', herramientasId, cuentas.herramientas],
    ['construcciones_en_curso', null, cuentas.obra],
    ['depreciacion_acumulada', vehiculosId, cuentas.acumulada],
    ['depreciacion_acumulada', herramientasId, cuentas.acumulada],
    ['puente_de_apertura', null, cuentas.puente],
    [
      'puente_compras_de_activos',
      null,
      await crearCuentaDeDetalle(propietario(), { codigo: '1.6', nombre: 'Puente de compras', rubro: 'otros_activos' }),
    ],
    ['gasto_de_depreciacion', null, await gasto('2.1', 'Depreciación')],
    ['perdida_en_baja_de_activos', null, await gasto('2.2', 'Pérdida en bajas')],
  ];
  for (const [rol, llave, cuentaId] of enlaces)
    exigir(await propietario().put(`${CONTABILIDAD}/enlaces/${rol}`, { llave, cuentaId }));
  await enlazarCostosManuales(propietario());
}

const vistaPrevia = async () => {
  const vista = await propietario().get(`${CONTABILIDAD}/inicio/vista-previa-de-aperturas?fecha=${INICIO}`);
  exigir(vista);
  return vista.cuerpo.modulos.find((m: { modulo: string }) => m.modulo === 'activos-fijos');
};

/** Las diferencias de la cuadratura en las cuentas de Activos fijos, con corte en la fecha. */
async function diferencias(corte = INICIO): Promise<unknown[]> {
  const respuesta = await propietario().get(`${CONTABILIDAD}/reportes/cuadraturas?corte=${corte}`);
  exigir(respuesta);
  const deActivos = [cuentas.activo, cuentas.herramientas, cuentas.obra, cuentas.acumulada];
  return (respuesta.cuerpo.diferencias as Array<{ cuentaId: string }>).filter((d) => deActivos.includes(d.cuentaId));
}

const saldos = async () => ({
  activo: await saldoDeLaCuenta(cuentas.activo),
  herramientas: await saldoDeLaCuenta(cuentas.herramientas),
  obra: await saldoDeLaCuenta(cuentas.obra),
});

const depreciadoHasta = async (mes: string): Promise<number> => {
  const [fila] = await comoPropietario<{ total: string }>(
    `select coalesce(sum(c.monto * 100), 0)::bigint::text total from activos_fijos.cuotas c
       join activos_fijos.activos a on a.id = c.activo_id and a.estado <> 'dado_de_baja'
      where c.empresa_id = $1 and c.vigente and c.libro = 'contable' and c.periodo <= $2`,
    [cuenta.empresaId, mes],
  );
  return Number(fila!.total);
};

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Apertura completa',
    usuario: 'aperturacompleta',
    modulos: ['terceros', 'libro-de-compras', 'activos-fijos', 'contabilidad'],
  });
  vehiculosId = await claseDe(cuenta, 'Vehículos');
  herramientasId = await claseDe(cuenta, 'Herramientas');
  exigir(await fijarFechaDeInicio(cuenta, '2026-03-01'));
  await cargarSaldo(cuenta, vehiculosId);
  const sinDepreciar = { depreciacionAcumuladaContable: '0.00', depreciacionAcumuladaFiscal: '0.00' };
  porBajar = (await cargarSaldo(cuenta, vehiculosId, { ...sinDepreciar, costo: '60000.00' })).activoId as string;
  const obra = { ...sinDepreciar, enConstruccion: true, fechaDeInicioDeUso: null, costo: '7000.00' };
  await cargarSaldo(cuenta, herramientasId, obra);
  exigir(await propietario().post(rutaDeCarga(cuenta, 'cerrar'), { motivo: 'Lista' }));
  await comprar(herramientasId, '4000.00', '2026-04-10');
  await comprar(herramientasId, '500.00', null);
  conCostoPorAtrasar = await comprar(herramientasId, '100.00', '2026-04-10');
  exigir(await propietario().post('/api/activos-fijos/bajas', baja(porBajar, { fecha: '2026-03-20' })), 201);
  await cerrarMes('2026-03-01');
  await cerrarMes('2026-04-01');
  const inicio = { fecha: INICIO, caso: 'posterior', mascara: '9.9.99.99' };
  exigir(await propietario().put(`${CONTABILIDAD}/inicio`, inicio));
  await crearCuentasYEnlaces();
});

describe('la apertura con el auxiliar completo', () => {
  it('la vista previa separa la carga inicial de lo posterior y avisa del mes sin cerrar', async () => {
    const modulo = await vistaPrevia();

    const porCuenta = new Map(
      modulo.desglose.map((c: { rol: string; llave: string | null }) => [`${c.rol}|${c.llave ?? ''}`, c]),
    );
    expect(porCuenta.get(`activo_fijo|${vehiculosId}`)).toMatchObject({
      cargaInicial: '180000.00',
      movimientosPosteriores: '-60000.00',
      total: '120000.00',
    });
    expect(porCuenta.get('construcciones_en_curso|')).toMatchObject({
      cargaInicial: '7000.00',
      movimientosPosteriores: '500.00',
      total: '7500.00',
    });
    expect(porCuenta.get(`activo_fijo|${herramientasId}`)).toMatchObject({ cargaInicial: '0.00', total: '4100.00' });
    expect(modulo.pendientes).toEqual([expect.stringContaining('La depreciación de 05/2026 no está cerrada.')]);
  });

  it('al armarla, el mayor iguala al auxiliar el día del inicio', async () => {
    exigir(await propietario().post(`${CONTABILIDAD}/inicio/aperturas`, null));

    expect(await saldos()).toEqual({ activo: 12_000_000, herramientas: 410_000, obra: 750_000 });
    expect(await saldoDeLaCuenta(cuentas.acumulada)).toBe(-(5_000_000 + (await depreciadoHasta('2026-04-01'))));
    expect(await diferencias()).toEqual([]);
  });

  it('un mes que recogió la apertura no se reabre, y el mensaje lo dice, aun con Contabilidad apagada', async () => {
    const conContabilidad = await reabrirMes('2026-04-01');
    const modulo = `/api/plataforma/cuentas/${cuenta.cuentaId}/modulos/contabilidad`;
    exigir(await entorno.soporte.delete(modulo));
    const sinContabilidad = await reabrirMes('2026-04-01');
    exigir(await entorno.soporte.put(modulo));

    for (const respuesta of [conContabilidad, sinContabilidad]) {
      exigir(respuesta, 422);
      expect(respuesta.cuerpo.error.codigo).toBe('mes_incluido_en_la_apertura');
      expect(respuesta.cuerpo.error.mensaje).toContain('ya incluye la depreciación de 04/2026');
    }
  });

  it('la base no admite una segunda apertura vigente del mismo módulo', async () => {
    const copiar = comoPropietario(
      `insert into contabilidad.partidas select (jsonb_populate_record(null::contabilidad.partidas,
         to_jsonb(p) || jsonb_build_object('id', gen_random_uuid(), 'estado', 'borrador', 'numero', null,
           'anio_de_numero', null, 'numero_de_diario', null))).*
         from contabilidad.partidas p where p.empresa_id = $1 and p.tipo = 'apertura' limit 1`,
      [cuenta.empresaId],
    );

    await expect(copiar).rejects.toThrow(/partidas_apertura_de_modulo_unica/);
  });
});

describe('un cierre registrado tarde', () => {
  const rearmar = async () => {
    exigir(await propietario().post(rutaDeCarga(cuenta, 'reabrir'), { motivo: 'Rearmar la apertura' }));
    // Al cerrar la carga otra vez, las aperturas se arman solas.
    exigir(await propietario().post(rutaDeCarga(cuenta, 'cerrar'), { motivo: 'Lista otra vez' }));
  };

  it('tiene su partida en el inicio y, al rearmar, la depreciación queda una sola vez', async () => {
    await cerrarMes('2026-05-01');
    expect(await saldoDeLaCuenta(cuentas.acumulada)).toBe(-(5_000_000 + (await depreciadoHasta('2026-05-01'))));

    await rearmar();

    expect(await saldoDeLaCuenta(cuentas.acumulada)).toBe(-(5_000_000 + (await depreciadoHasta('2026-05-01'))));
    expect(await diferencias()).toEqual([]);
    expect((await vistaPrevia()).pendientes).toEqual([]);
  });

  it('con el mes del inicio ya cerrado, la partida movida de mes también se anula al rearmar', async () => {
    // Se rearma sin mayo y se cierra junio en Contabilidad: el cierre tardío de mayo pasa a julio.
    exigir(await propietario().post(rutaDeCarga(cuenta, 'reabrir'), { motivo: 'Quitar mayo' }));
    exigir(await reabrirMes('2026-05-01'));
    exigir(await propietario().post(rutaDeCarga(cuenta, 'cerrar'), { motivo: 'Sin mayo' }));
    // Junio queda cerrado con mayo abierto: un estado que solo se deja sin los disparadores.
    await comoPropietario(
      `set session_replication_role = replica;
       insert into contabilidad.periodos (empresa_id, ejercicio, mes, desde, hasta, estado, cerrado_en)
       values ('${cuenta.empresaId}', 2026, 6, '2026-06-01', '2026-06-30', 'cerrado', now())
       on conflict (empresa_id, ejercicio, mes) do update set estado = 'cerrado', cerrado_en = now()`,
      [],
    );
    await cerrarMes('2026-05-01');
    const vetada = await propietario().post(rutaDeCarga(cuenta, 'reabrir'), { motivo: 'Con junio cerrado' });
    exigir(vetada, 422);
    await comoPropietario(
      `update contabilidad.periodos set estado = 'abierto', cerrado_en = null where empresa_id = $1`,
      [cuenta.empresaId],
    );

    await rearmar();

    expect(await saldoDeLaCuenta(cuentas.acumulada)).toBe(-(5_000_000 + (await depreciadoHasta('2026-05-01'))));
    expect(await diferencias()).toEqual([]);
  });
});

describe('a mitad de mes y los avisos', () => {
  it('la cuadratura no cuenta la cuota de un mes cerrado hasta su último día', async () => {
    await cerrarMes('2026-06-01');

    expect(await diferencias('2026-06-15')).toEqual([]);
    expect(await diferencias('2026-06-30')).toEqual([]);
  });

  it('avisa los activos en uso antes del inicio cuyo costo se capitalizó después', async () => {
    await comoPropietario('update activos_fijos.costos set creado_en = now() where activo_id = $1', [
      conCostoPorAtrasar,
    ]);
    await comoPropietario(
      `update activos_fijos.tramos set creado_en = now() + interval '1 minute' where activo_id = $1`,
      [conCostoPorAtrasar],
    );

    expect((await vistaPrevia()).pendientes).toEqual([
      expect.stringContaining('Hay 1 activo en uso o dado de baja antes del inicio'),
    ]);
  });
});
