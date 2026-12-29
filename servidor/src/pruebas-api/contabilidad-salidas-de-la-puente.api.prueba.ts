/**
 * CT-ORI-g de punta a punta: lo que sale de la puente de compras de activos (descarte, devolución, bien de control, nota
 * sin marca y costos manuales), la cuadratura del mes y los permisos de las rutas nuevas. Las pruebas van en orden y
 * comparten la empresa; cada una deja la puente como la encontró.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { enlazarCostosManuales, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { configurarEmpresa, consultar, HOY, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { datosDeActivo } from './soporte/escenario-de-activos.js';
import { RUTA_BANDEJA } from './soporte/escenario-de-bandeja-de-activos.js';
import {
  anularCosto,
  capitalizarLinea,
  comprar,
  descartar,
  devolver,
  exigir,
  notaDeCredito,
  prepararPuente,
  puente,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'salidaspuente', { sinCompraPrevia: true });
});

const gasto = () => saldoDeLaCuenta(p.cuentas.gasto);
const compraDeHoy = () => comprar(p, { fecha: HOY });

/** Una compra de activo fijo en otra empresa de la misma cuenta; la empresa activa vuelve a ser la de siempre. */
async function compraEnOtraEmpresaDeLaCuenta(): Promise<void> {
  const { propietario, empresaId } = p.e.cuenta;
  const otra = await propietario.post('/api/empresas', { nombre: 'La vecina' });
  exigir(otra, 201);
  exigir(await propietario.put('/api/sesion/empresa-activa', { empresaId: otra.cuerpo.id }));
  const cuenta = { ...p.e.cuenta, empresaId: otra.cuerpo.id as string };
  await configurarEmpresa(cuenta, { regimenIva: 'general', regimenIsr: 'utilidades', agenteDeRetencionIva: 'ninguno' });
  const concepto = await propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
    ...{ nombre: 'Maquinaria', tipoPorOmision: 'bien', activo: true },
    ...{ esProductoAgropecuario: false, esActivoFijo: true },
  });
  exigir(concepto, 201);
  await comprar({ e: { ...p.e, cuenta, conceptoDeActivoId: concepto.cuerpo.id as string } }, { fecha: HOY });
  exigir(await propietario.put('/api/sesion/empresa-activa', { empresaId }));
}

async function diferencias(): Promise<string[]> {
  const [anio, mes] = HOY.split('-').map(Number);
  const revision = await p.e.cuenta.propietario.post(`${deMes(mes!, anio)}/revision`);
  exigir(revision);
  return (revision.cuerpo.hallazgos as { codigo: string; mensaje: string }[])
    .filter(({ codigo }) => codigo === 'cuadratura_con_diferencia')
    .map(({ mensaje }) => mensaje);
}

describe('las salidas de la puente de compras de activos', () => {
  it('las compras de otra empresa de la misma cuenta no cuentan en la cuadratura', async () => {
    await compraEnOtraEmpresaDeLaCuenta();

    expect(await puente(p)).toBe(0);
    expect(await diferencias()).toEqual([]);
  });

  it('descartar la lleva a gasto y devolver la regresa; la cuadratura coincide en los dos momentos', async () => {
    const { lineaId } = await compraDeHoy();
    expect(await puente(p)).toBe(1_000_000);

    await descartar(p, lineaId);
    expect({ puente: await puente(p), gasto: await gasto() }).toEqual({ puente: 0, gasto: 1_000_000 });
    expect(await diferencias()).toEqual([]);

    exigir(await devolver(p, lineaId));
    expect({ puente: await puente(p), gasto: await gasto() }).toEqual({ puente: 1_000_000, gasto: 0 });
    expect(await diferencias()).toEqual([]);

    await descartar(p, lineaId);
  });

  it('un bien de control es gasto del concepto, y anular su costo lo devuelve a la puente', async () => {
    const antes = { puente: await puente(p), gasto: await gasto() };
    const { lineaId } = await compraDeHoy();

    const datos = { lineaId, monto: '10000.00', tipoDeRegistro: 'bien_de_control' as const };
    const { costoId } = await capitalizarLinea(p, datos);
    expect({ puente: await puente(p), gasto: await gasto() }).toEqual({
      puente: antes.puente,
      gasto: antes.gasto + 1_000_000,
    });

    await anularCosto(p, costoId);
    expect(await gasto()).toBe(antes.gasto);
    expect(await diferencias()).toEqual([]);
    await descartar(p, lineaId);
  });

  it('una nota sin marca aplicada a un activo deja la puente como estaba', async () => {
    const antes = await puente(p);
    const factura = await compraDeHoy();
    const { activoId } = await capitalizarLinea(p, { lineaId: factura.lineaId, monto: '10000.00' });
    const nota = await notaDeCredito(p, factura.documentoId, { fecha: HOY, marcada: false });

    await capitalizarLinea(p, { lineaId: nota, monto: '-2000.00', activoId });

    expect(await puente(p)).toBe(antes);
    expect(await diferencias()).toEqual([]);
  });
});

/** Registra un costo sin factura en un activo nuevo y devuelve cómo quedó su hecho. */
async function costoManual(contrapartida: string): Promise<{ estado: string; error_codigo: string | null }> {
  const { propietario } = p.e.cuenta;
  const datos = datosDeActivo(p.e.claseVehiculosId, { descripcion: 'Bodega', fechaDeAdquisicion: HOY });
  const activo = await propietario.post('/api/activos-fijos/activos', datos);
  exigir(activo, 201);
  const costo = await propietario.post(`/api/activos-fijos/activos/${activo.cuerpo.id}/costos`, {
    ...{ claseDeCosto: 'adquisicion', fecha: HOY, monto: '500.00', documentoDeSoporte: 'Póliza 1' },
    contrapartida,
  });
  exigir(costo, 201);
  const [hecho] = await consultar<{ estado: string; error_codigo: string | null }>(
    `select estado, error_codigo from contabilidad.hechos where nombre = 'activos-fijos.activo_capitalizado'
      order by procesado_en desc limit 1`,
  );
  return hecho!;
}

describe('los costos sin factura en el libro', () => {
  it('sin cuenta para su procedencia quedan con error; con ella se asientan contra esa cuenta', async () => {
    expect(await costoManual('importacion')).toMatchObject({ estado: 'con_error', error_codigo: 'falta_enlace' });

    const cuentaId = await enlazarCostosManuales(p.e.cuenta.propietario);

    expect(await costoManual('compra_sin_factura')).toMatchObject({ estado: 'contabilizado' });
    expect(await saldoDeLaCuenta(cuentaId)).toBe(-50_000);
  });

  it('no sirve la cuenta que cuadra otro módulo, en ningún sentido', async () => {
    const enlaces = '/api/contabilidad/enlaces';
    const { propietario } = p.e.cuenta;

    const conLaPuente = await propietario.put(`${enlaces}/costos_manuales_de_activos`, {
      llave: 'importacion',
      cuentaId: p.cuentas.puente,
    });

    expect(conLaPuente.cuerpo.error).toMatchObject({ mensaje: expect.stringContaining('la cuadra otro módulo') });
  });
});

describe('quién puede completar lo que falta', () => {
  const RUTA_POR_COMPLETAR = `${RUTA_BANDEJA}/por-completar`;
  const AJENO = '00000000-0000-4000-8000-000000000000';

  it('ver la bandeja no permite completar un descarte ni el concepto de un costo', async () => {
    const soloVer = await crearUsuarioConPermisos(entorno, p.e.cuenta, {
      ...{ nombres: 'Vera', apellidos: 'Bandeja' },
      permisos: ['activos-fijos.bandeja.ver'],
    });

    expect((await soloVer.get(RUTA_POR_COMPLETAR)).estado).toBe(200);
    expect((await soloVer.post(`${RUTA_BANDEJA}/descartes/${AJENO}/completar`, {})).estado).toBe(403);
    const concepto = { conceptoDeGastoId: p.conceptoDeGastoId };
    expect((await soloVer.post(`/api/activos-fijos/costos/${AJENO}/concepto-de-gasto`, concepto)).estado).toBe(403);
  });

  it('otra cuenta no llega a las líneas ni a los descartes de esta empresa', async () => {
    const otra = await darDeAltaCuenta(entorno, {
      nombre: 'Ajena',
      usuario: 'ajenasalidas',
      modulos: ['terceros', 'libro-de-compras', 'activos-fijos'],
    });
    const [descarte] = await consultar<{ id: string; linea_de_documento_id: string }>(
      'select id, linea_de_documento_id from activos_fijos.descartes_de_lineas where vigente limit 1',
    );

    const completar = await otra.propietario.post(`${RUTA_BANDEJA}/descartes/${descarte!.id}/completar`, {});
    const propuesta = await otra.propietario.get(
      `${RUTA_BANDEJA}/${descarte!.linea_de_documento_id}/propuesta-de-gasto`,
    );

    // Para la otra cuenta no existen: la seguridad por filas no le muestra la línea ni el descarte.
    expect([completar.cuerpo.error.codigo, propuesta.cuerpo.error.codigo]).toEqual([
      'descarte_no_vigente',
      'linea_no_capitalizable',
    ]);
  });
});
