/**
 * CT-ORI-r1: lo que un anticipo deja sin liquidar como «renta del trabajo» no se registra solo. El pendiente se puede
 * marcar como resuelto y, al reabrir el anticipo, queda a la vista que se reverse la partida hecha a mano.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { darPorArmadaLaApertura, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { MODULOS_CON_CUENTAS_POR_LIQUIDAR, RUTA_DE_ANTICIPOS } from './soporte/cuentas-por-liquidar-anticipos.js';
import { EscenarioDeGastos } from './soporte/cuentas-por-liquidar-gastos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, type EscenarioDeDocumentos } from './soporte/escenario-de-documentos.js';
import { iniciarContabilidad, RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeGastos;

const exigir = (respuesta: { estado: number; cuerpo: any }): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
};

interface Pendiente {
  eventoId: string;
  nombre: string;
  errorCodigo: string;
  motivo?: string;
}

/** Los pendientes de liquidar y reabrir, que son los que interesan aquí. */
async function pendientes(escenario = e): Promise<Pendiente[]> {
  const { elementos } = exigir(await escenario.propietario().get(`${RUTA_DE_HECHOS}?estado=con_error`));
  return (elementos as Pendiente[]).filter(({ nombre }) => /anticipo_(liquidado|reabierto)$/.test(nombre));
}

const resolver = async ({ eventoId }: Pendiente, escenario = e) =>
  exigir(
    await escenario
      .propietario()
      .post(`${RUTA_DE_HECHOS}/${eventoId}/resolver`, { motivo: 'Se hizo la partida a mano' }),
  );

async function liquidadoComoRenta(escenario = e, fechas: { entrega?: string; fecha?: string } = {}): Promise<string> {
  const e = escenario;
  const anticipoId = await e.anticipo('1000.00', fechas.entrega);
  exigir(
    await e.propietario().post(`${RUTA_DE_ANTICIPOS}/${anticipoId}/liquidar`, {
      ...{ devuelto: '0.00', noLiquidado: '1000.00', destinoDeNoLiquidado: 'renta_del_trabajo' },
      motivoDeNoLiquidado: 'No entregó facturas',
      ...(fechas.fecha ? { fecha: fechas.fecha } : {}),
    }),
  );
  return anticipoId;
}

const reabrir = async (anticipoId: string, escenario = e) =>
  exigir(await escenario.propietario().post(`${RUTA_DE_ANTICIPOS}/${anticipoId}/reabrir`, { motivo: 'Faltaba algo' }));

/** La empresa empieza hace 30 días y su contabilidad, `inicioContable` días atrás. */
async function prepararEmpresa(usuario: string, inicioContable: number): Promise<EscenarioDeGastos> {
  const escenario = await EscenarioDeGastos.preparar(entorno, usuario, [
    ...MODULOS_CON_CUENTAS_POR_LIQUIDAR,
    'contabilidad',
  ]);
  const libro = { cuenta: escenario.anticipos.cuenta } as EscenarioDeDocumentos;
  await fijarElInicioDeLaEmpresa(libro.cuenta, haceDias(30));
  const caso = inicioContable === 30 ? 'desde_la_carga' : 'posterior';
  if (caso === 'posterior') {
    const ruta = `/api/empresas/${libro.cuenta.empresaId}/carga-inicial/cerrar`;
    exigir(await libro.cuenta.propietario.post(ruta, { motivo: 'Saldos revisados' }));
  }
  await iniciarContabilidad(libro, haceDias(inicioContable), caso);
  return escenario;
}

beforeAll(async () => {
  e = await prepararEmpresa('rentadeltrabajo', 30);
});

describe('lo no liquidado como renta del trabajo', () => {
  it('queda pendiente y se puede marcar como resuelto; al reabrir avisa que se reverse la partida', async () => {
    const anticipoId = await liquidadoComoRenta();
    const [liquidacion] = await pendientes();
    expect(liquidacion).toMatchObject({ errorCodigo: 'destino_de_lo_no_liquidado_sin_regla' });

    await resolver(liquidacion!);
    expect(await pendientes()).toEqual([]);

    await reabrir(anticipoId);
    const [reapertura, ...otros] = await pendientes();
    expect(otros).toEqual([]);
    expect(reapertura).toMatchObject({ errorCodigo: 'sin_regla_contable' });
    expect(JSON.stringify(reapertura)).toContain('revérsela');

    await resolver(reapertura!);
    expect(await pendientes()).toEqual([]);
  });

  it('reabrir sin haberlo resuelto deja los dos a la vista y los dos se pueden resolver', async () => {
    await reabrir(await liquidadoComoRenta());

    const quedan = await pendientes();
    expect(quedan).toHaveLength(2);
    for (const pendiente of quedan) await resolver(pendiente);
    expect(await pendientes()).toEqual([]);
  });
});

describe('la contabilidad empieza después que la empresa', () => {
  const ANTES_DEL_INICIO = { entrega: haceDias(10), fecha: haceDias(8) };
  let despues: EscenarioDeGastos;

  beforeAll(async () => {
    despues = await prepararEmpresa('rentaantesdelinicio', 5);
  });

  it('reabrir desde el inicio antes de armar la apertura no pide partida', async () => {
    const anticipoId = await liquidadoComoRenta(despues, ANTES_DEL_INICIO);

    await reabrir(anticipoId, despues);

    expect(await pendientes(despues)).toEqual([]);
  });

  it('la liquidación anterior al inicio no pide partida; reabierta tras armar, pide la que la quite', async () => {
    const anticipoId = await liquidadoComoRenta(despues, ANTES_DEL_INICIO);
    expect(await pendientes(despues)).toEqual([]);

    await darPorArmadaLaApertura(despues.anticipos.cuenta);
    await reabrir(anticipoId, despues);

    const [reapertura, ...otros] = await pendientes(despues);
    expect(otros).toEqual([]);
    expect(reapertura).toMatchObject({ errorCodigo: 'sin_regla_contable' });
    expect(JSON.stringify(reapertura)).toContain('La apertura ya incluía la liquidación');
    await resolver(reapertura!, despues);
  });

  it('registrada con la apertura ya armada, que no la trae, sí pide la partida', async () => {
    await darPorArmadaLaApertura(despues.anticipos.cuenta);

    await liquidadoComoRenta(despues, ANTES_DEL_INICIO);

    const [liquidacion, ...otros] = await pendientes(despues);
    expect(otros).toEqual([]);
    expect(liquidacion).toMatchObject({ errorCodigo: 'destino_de_lo_no_liquidado_sin_regla' });
  });
});
