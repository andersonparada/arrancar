/**
 * El ejemplo de §7.1 del cierre anual por la ruta real (cerrar, reabrir, ajustar y volver a cerrar), un fallo a mitad
 * del cierre y una anulación mientras se cierra (§10, casos 7 y 16).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_EJERCICIOS, cerrarAnio, revisarAnio } from './soporte/escenario-de-cierre-del-ejercicio.js';
import { deMes, revisar } from './soporte/escenario-de-cierre-mensual.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { RUTA_DE_ESTADOS, type EscenarioDeEstados } from './soporte/escenario-de-estados-api.js';
import { conFalloAlCerrarEl13, prepararElCasoA } from './soporte/escenario-del-caso-a.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2028-02-20T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let escenario: EscenarioDeEstados;

const propietario = () => escenario.cuenta.propietario;
const empresa = () => escenario.cuenta.empresaId;

beforeAll(async () => {
  escenario = await prepararElCasoA(entorno, 'cierredepuntaapunta');
});

/** Todo lo que un cierre escribe: nada de esto debe quedar si no termina. */
const loEscrito = async () =>
  (
    await consultar<Record<string, string>>(
      `select
         (select count(*) from contabilidad.partidas where empresa_id = $1 and tipo in ('cierre', 'traslado')) as partidas,
         (select count(*) from contabilidad.cierres_de_ejercicio where empresa_id = $1) as constancias,
         (select count(*) from contabilidad.periodos where empresa_id = $1 and mes = 13 and estado <> 'abierto') as cerrados,
         (select count(*) from core.auditoria where empresa_id = $1 and registro_id like '%:2027-13') as auditoria`,
      [empresa()],
    )
  )[0];

const NADA = { partidas: '0', constancias: '0', cerrados: '0', auditoria: '0' };

/** Capital (menos retiros), resultado del ejercicio y total del patrimonio al 31 de diciembre o después. */
async function patrimonioAl(corte: string): Promise<string[]> {
  const balance = (await propietario().get(`${RUTA_DE_ESTADOS}/balance-general?corte=${corte}`)).cuerpo;
  expect(balance.cuadra).toBe(true);
  const secciones = balance.secciones as { clave: string; filas: { clave: string; actual: string }[] }[];
  const { filas } = secciones.find(({ clave }) => clave === 'patrimonio')!;
  const rubros = ['capital', 'resultado_del_ejercicio'];
  return [...rubros.map((r) => filas.find((f) => f.clave === r)?.actual ?? '0.00'), balance.totalPatrimonio.actual];
}

describe('un fallo a mitad del cierre', () => {
  it('no deja partidas, constancia, período cerrado ni auditoría', async () => {
    const respuesta = await conFalloAlCerrarEl13(empresa(), () => cerrarAnio(propietario(), 2027));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(500);
    expect(await loEscrito()).toEqual(NADA);
  });
});

describe('anular mientras se cierra', () => {
  it('termina en uno de los dos órdenes, nunca a medias', async () => {
    const creada = await propietario().post('/api/contabilidad/partidas', {
      tipo: 'ajuste',
      fecha: '2027-12-31',
      periodo13: true,
      glosa: 'Ajuste que se va a anular',
      referenciaDeRespaldo: 'Hoja de trabajo del contador',
      lineas: [
        { cuentaId: escenario.cuentas['4.2'], debe: '100.00', haber: '0' },
        { cuentaId: escenario.cuentas['2.3'], debe: '0', haber: '100.00' },
      ],
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    const ruta = `/api/contabilidad/partidas/${creada.cuerpo.id}`;
    expect((await propietario().post(`${ruta}/contabilizar`, {})).estado).toBe(200);
    const { huella } = await revisarAnio(propietario(), 2027);

    const [cierre, anulacion] = await Promise.all([
      propietario().post(`${RUTA_DE_EJERCICIOS}/2027/cerrar`, { huella, motivo: 'A la vez' }),
      propietario().post(`${ruta}/anular`, { motivo: 'A la vez' }),
    ]);

    const detalle = JSON.stringify([cierre.cuerpo, anulacion.cuerpo]);
    // Solo uno gana: o se cerró con el ajuste dentro, o se anuló y la revisión que se vio ya no vale.
    expect(
      [cierre.estado, anulacion.estado].filter((estado) => estado === 200),
      detalle,
    ).toHaveLength(1);
    if (cierre.estado !== 200) {
      expect(await loEscrito(), detalle).toEqual(NADA);
      return;
    }
    expect(await loEscrito()).toMatchObject({ partidas: '2', constancias: '1', cerrados: '1' });
    expect((await propietario().post(`${RUTA_DE_EJERCICIOS}/2027/reabrir`, { motivo: 'Seguir' })).estado).toBe(200);
    expect((await propietario().post(`${ruta}/anular`, { motivo: 'Seguir' })).estado).toBe(200);
  });
});

describe('el ejemplo de §7.1', () => {
  it('cierra con enero de 2028 ya cerrado: patrimonio de 561,000', async () => {
    const enero = await revisar(propietario(), 1, 2028);
    await propietario().post(`${deMes(1, 2028)}/cerrar`, { huella: enero.huella, motivo: 'Listo' });
    const respuesta = await cerrarAnio(propietario(), 2027);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ resultado: '141000.00', destino: 'capital' });
    expect(await patrimonioAl('2028-02-01')).toEqual(['561000.00', '0.00', '561000.00']);
  });

  it('reabre mes a mes, ajusta 5,000 y vuelve a cerrar: patrimonio de 556,000', async () => {
    const reabrirAnio = () => propietario().post(`${RUTA_DE_EJERCICIOS}/2027/reabrir`, { motivo: 'Gasto de 5,000' });
    expect((await reabrirAnio()).cuerpo.error.codigo).toBe('solo_se_reabre_el_ultimo');
    await propietario().post(`${deMes(1, 2028)}/reabrir`, { motivo: 'Para corregir 2027' });
    expect((await reabrirAnio()).estado).toBe(200);
    const ajuste = await propietario().post('/api/contabilidad/partidas', {
      tipo: 'ajuste',
      fecha: '2027-12-31',
      periodo13: true,
      glosa: 'Gasto de 2027 que apareció después',
      referenciaDeRespaldo: 'Factura',
      lineas: [
        { cuentaId: escenario.cuentas['4.2'], debe: '5000.00', haber: '0' },
        { cuentaId: escenario.cuentas['2.3'], debe: '0', haber: '5000.00' },
      ],
    });
    expect((await propietario().post(`/api/contabilidad/partidas/${ajuste.cuerpo.id}/contabilizar`, {})).estado).toBe(
      200,
    );

    const otra = await cerrarAnio(propietario(), 2027);

    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(200);
    expect(otra.cuerpo).toMatchObject({ resultado: '136000.00' });
    expect(await patrimonioAl('2027-12-31')).toEqual(['420000.00', '136000.00', '556000.00']);
    expect(await patrimonioAl('2028-01-01')).toEqual(['556000.00', '0.00', '556000.00']);
    const constancias = await consultar<{ resultado: string; anulada: boolean }>(
      `select resultado, motivo_de_anulacion is not null as anulada from contabilidad.cierres_de_ejercicio
        where empresa_id = $1 and resultado in (141000, 136000)`,
      [empresa()],
    );
    expect(constancias).toContainEqual({ resultado: '136000.00', anulada: false });
    expect(constancias).toContainEqual({ resultado: '141000.00', anulada: true });
  });
});

describe('lo registrado en el año siguiente', () => {
  const reversar = async (partidaId: string, fecha: string): Promise<string> => {
    const respuesta = await propietario().post(`/api/contabilidad/partidas/${partidaId}/reversar`, {
      motivo: 'Prueba de la reversa',
      fecha,
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
    return respuesta.cuerpo.id as string;
  };
  const avisados = async () =>
    ((await revisarAnio(propietario(), 2027)).hallazgos as { codigo: string; mensaje: string }[])
      .filter(({ codigo }) => codigo === 'registrado_en_el_anio_siguiente')
      .map(({ mensaje }) => mensaje.split(' ')[0]);
  let reversa: string;

  it('cuenta la reversa de una partida del año, y no la cuenta cuando ella misma se reversa', async () => {
    await propietario().post(`${RUTA_DE_EJERCICIOS}/2027/reabrir`, { motivo: 'Probar la reversa' });
    const ajuste = await propietario().post('/api/contabilidad/partidas', {
      tipo: 'ajuste',
      fecha: '2027-12-31',
      periodo13: true,
      glosa: 'Contra ajustes de ejercicios anteriores',
      referenciaDeRespaldo: 'Hoja de trabajo',
      lineas: [
        { cuentaId: escenario.cuentas['3.3'], debe: '10.00', haber: '0' },
        { cuentaId: escenario.cuentas['2.3'], debe: '0', haber: '10.00' },
      ],
    });
    await propietario().post(`/api/contabilidad/partidas/${ajuste.cuerpo.id}/contabilizar`, {});
    reversa = await reversar(ajuste.cuerpo.id as string, '2028-01-15');

    expect(await avisados()).toEqual(['1']);
  });

  it('las reversas salen sin glosa ni montos a quien no ve partidas ni reportes', async () => {
    const usuario = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Mario',
      apellidos: 'Lopez',
      permisos: ['contabilidad.ejercicios.reabrir'],
    });
    const reabrirCon = async (cliente: typeof usuario) => {
      expect((await cerrarAnio(propietario(), 2027)).estado).toBe(200);
      const respuesta = await cliente.post(`${RUTA_DE_EJERCICIOS}/2027/reabrir`, { motivo: 'Ver las reversas' });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
      return respuesta.cuerpo.reversasEnAjustes;
    };

    expect(await reabrirCon(usuario)).toEqual([expect.objectContaining({ glosa: null, total: null })]);
    expect(await reabrirCon(propietario())).toEqual([
      expect.objectContaining({ glosa: expect.stringContaining('Reversa'), total: '10.00' }),
    ]);
  });

  it('una reversa y la que la deshace no se cuentan', async () => {
    await reversar(reversa, '2028-01-16');

    expect(await avisados()).toEqual([]);
  });
});
