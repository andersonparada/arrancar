/**
 * AF-3d: la compra emitida antes del inicio de la empresa se capitaliza desde la bandeja, en activos nuevos o en bienes
 * de control, y lo que cambia por eso: el uso desde el inicio, el alta manual, los movimientos y el cambio de la fecha
 * de inicio. Sin Contabilidad. Con la base real.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  configurarEmpresa,
  haceDias,
  HOY,
  instalarDestinoFalso,
  primerDiaDelMes,
} from './soporte/escenario-de-documentos.js';
import {
  asignacionNueva,
  capitalizar,
  lineaDeActivo,
  prepararBandeja,
  registrarDocumento,
  RUTA_ACTIVOS,
  RUTA_BANDEJA,
  type EscenarioDeBandeja,
} from './soporte/escenario-de-bandeja-de-activos.js';

const FACTURA = haceDias(75);
const INICIO = primerDiaDelMes(-1);
const entorno = usarEntornoApi();
let e: EscenarioDeBandeja;

const exigir = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
const ponerInicio = (escenario: EscenarioDeBandeja, fechaDeInicio: string) =>
  escenario.cuenta.propietario.put(`/api/empresas/${escenario.cuenta.empresaId}/carga-inicial`, { fechaDeInicio });
const ficha = async (escenario: EscenarioDeBandeja, id: string) =>
  (await escenario.cuenta.propietario.get(`${RUTA_ACTIVOS}/${id}`)).cuerpo;
const enUso = (escenario: EscenarioDeBandeja, id: string, fechaDeInicioDeUso: string) =>
  escenario.cuenta.propietario.post(`${RUTA_ACTIVOS}/${id}/poner-en-uso`, { fechaDeInicioDeUso });

async function empresaQueEmpiezaDespues(usuario: string, regimenIva = 'general'): Promise<EscenarioDeBandeja> {
  const escenario = await prepararBandeja(entorno, usuario);
  if (regimenIva !== 'general')
    await configurarEmpresa(escenario.cuenta, { regimenIva, agenteDeRetencionIva: 'ninguno' });
  exigir(await ponerInicio(escenario, INICIO));
  return escenario;
}

const comprar = (escenario: EscenarioDeBandeja, total = '11200.00') =>
  registrarDocumento(escenario, {
    ...{ fechaEmision: FACTURA, fechaRecepcion: FACTURA },
    lineas: [lineaDeActivo(escenario, total)],
  });

/** Capitaliza toda la línea en un activo nuevo (o en varios) y devuelve sus ids. */
async function capitalizarEntera(escenario: EscenarioDeBandeja, lineaId: string, extra: Record<string, unknown> = {}) {
  const respuesta = await capitalizar(escenario, [
    asignacionNueva(escenario, { lineaId, monto: '10000.00', ...extra }),
  ]);
  exigir(respuesta, 201);
  return respuesta.cuerpo as { activos: { id: string; costo: string }[]; altaConjuntaIds: string[] };
}

beforeAll(async () => {
  instalarDestinoFalso();
  e = await empresaQueEmpiezaDespues('afanterior');
});

afterAll(() => vi.restoreAllMocks());

describe('capitalizar una compra anterior al inicio de la empresa', () => {
  it('en varias unidades, con la fecha de la factura, y luego su nota de crédito con marca', async () => {
    const factura = await comprar(e);
    const creado = await capitalizarEntera(e, factura.lineaIds[0]!, { unidades: 2 });
    const nota = await registrarDocumento(e, {
      ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: factura.documentoId },
      ...{ fechaEmision: FACTURA, fechaRecepcion: FACTURA },
      lineas: [lineaDeActivo(e, '2240.00')],
    });

    const aplicada = await capitalizar(e, [
      { lineaId: nota.lineaIds[0], monto: '-2000.00', altaConjuntaId: creado.altaConjuntaIds[0] },
    ]);

    exigir(aplicada, 201);
    expect(await ficha(e, creado.activos[0]!.id)).toMatchObject({
      estado: 'en_construccion',
      fechaDeAdquisicion: FACTURA,
      fechaDeInicioDeUso: null,
    });
  });

  it('en un bien de control, que se usa desde el inicio', async () => {
    const { lineaIds } = await comprar(e);

    const creado = await capitalizarEntera(e, lineaIds[0]!, { tipoDeRegistro: 'bien_de_control' });

    expect(await ficha(e, creado.activos[0]!.id)).toMatchObject({
      fechaDeAdquisicion: FACTURA,
      fechaDeInicioDeUso: INICIO,
    });
  });

  it('el alta a mano con esa fecha sigue rechazada y dice por dónde va', async () => {
    const respuesta = await e.cuenta.propietario.post(RUTA_ACTIVOS, {
      ...{ descripcion: 'Camión', claseId: e.claseVehiculosId, tipoDeRegistro: 'activo', origen: 'compra' },
      fechaDeAdquisicion: FACTURA,
    });

    expect(respuesta.cuerpo.error).toMatchObject({
      codigo: 'fecha_anterior_al_inicio',
      mensaje: expect.stringContaining('capitalícela desde «Por capitalizar»'),
    });
  });

  it('el uso y las mejoras no empiezan antes del inicio', async () => {
    const { lineaIds } = await comprar(e);
    const [activo] = (await capitalizarEntera(e, lineaIds[0]!)).activos;
    const antes = haceDias(1, INICIO);

    expect((await enUso(e, activo!.id, antes)).cuerpo.error).toMatchObject({
      codigo: 'fecha_de_uso_invalida',
      mensaje: expect.stringContaining('no puede ser anterior al inicio de la empresa'),
    });
    exigir(await enUso(e, activo!.id, INICIO));
    const mejora = await e.cuenta.propietario.post('/api/activos-fijos/mejoras', {
      ...{ activoId: activo!.id, clase: 'mejora', fecha: antes, descripcion: 'Motor', lineas: [] },
      costosManuales: [
        {
          ...{ claseDeCosto: 'adquisicion', monto: '100.00', documentoDeSoporte: 'R-1' },
          ...{ aplicaAlLibroFiscal: true, contrapartida: 'otra' },
        },
      ],
    });
    expect(mejora.estado).toBeGreaterThanOrEqual(400);
    expect(mejora.cuerpo.error.codigo).toBe('mejora_invalida');
  });

  it('los movimientos la informan desde el inicio y dicen la fecha de la factura', async () => {
    const reporte = await e.cuenta.propietario.get(
      `/api/activos-fijos/reportes/movimientos-del-periodo?desde=${INICIO}&hasta=${HOY}&tipo=alta`,
    );

    exigir(reporte);
    const [anio, mes, dia] = FACTURA.split('-');
    expect(reporte.cuerpo.filas[0]).toMatchObject({
      fecha: INICIO,
      detalle: `Alta del activo (factura del ${dia}/${mes}/${anio}, anterior al inicio de la empresa)`,
    });
  });

  it('sin crédito fiscal el costo lleva el IVA', async () => {
    const sinCredito = await empresaQueEmpiezaDespues('afanteriorsincredito', 'pequeno_contribuyente');
    const { lineaIds } = await comprar(sinCredito);
    const bandeja = (await sinCredito.cuenta.propietario.get(RUTA_BANDEJA)).cuerpo;

    const creado = await capitalizarEntera(sinCredito, lineaIds[0]!, { monto: '11200.00' });

    expect(bandeja.lineas[0]).toMatchObject({ costo: '11200.00', anteriorALaFechaDeInicio: true });
    expect(creado.activos[0]!.costo).toBe('11200.00');
  });
});

describe('cambiar la fecha de inicio con compras anteriores capitalizadas', () => {
  const RECHAZO = 'activos_con_fecha_fuera_de_la_carga';

  it('sin uso se permite moverla; en uso desde antes de la fecha nueva, no', async () => {
    const otra = await empresaQueEmpiezaDespues('afanteriorfecha');
    const { lineaIds } = await comprar(otra);
    const [activo] = (await capitalizarEntera(otra, lineaIds[0]!)).activos;

    exigir(await ponerInicio(otra, primerDiaDelMes(0)));
    exigir(await ponerInicio(otra, INICIO));
    exigir(await enUso(otra, activo!.id, INICIO));
    const rechazo = await ponerInicio(otra, primerDiaDelMes(0));

    expect(rechazo.cuerpo.error).toMatchObject({
      codigo: RECHAZO,
      mensaje: expect.stringContaining('están en uso desde antes'),
    });
    exigir(await ponerInicio(otra, primerDiaDelMes(-2)));
  });

  it('un activo sin compra que lo respalde sigue sin poder quedar antes del inicio', async () => {
    const otra = await empresaQueEmpiezaDespues('afanteriormanual');
    exigir(
      await otra.cuenta.propietario.post(RUTA_ACTIVOS, {
        ...{ descripcion: 'Camión', claseId: otra.claseVehiculosId, tipoDeRegistro: 'activo', origen: 'compra' },
        fechaDeAdquisicion: INICIO,
      }),
      201,
    );

    const rechazo = await ponerInicio(otra, primerDiaDelMes(0));

    expect(rechazo.cuerpo.error).toMatchObject({
      codigo: RECHAZO,
      mensaje: expect.stringContaining('tienen adquisición anterior'),
    });
  });
});
