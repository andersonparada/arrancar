/**
 * DEMO-6j (2O3): lo asentado en otra fecha (una factura de un mes cerrado, su anulación) no es una diferencia en las
 * Cuadraturas ni pide motivo al cerrar; lo que sobra sí. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes, reabrirMes, revisar } from './soporte/escenario-de-cierre-mensual.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { prepararEscenarioDeHechos, type EscenarioDeHechos } from './soporte/escenario-de-hechos-api.js';
import { partidaManual } from './soporte/escenario-de-reportes.js';

const entorno = usarEntornoApi();
const ENERO_AL_CIERRE = '2026-01-31';
let escenario: EscenarioDeHechos;
let documentos: DocumentosPorPagarDePrueba;
let tardia: string;

const propietario = () => escenario.cuenta.propietario;

function exigir<T>(respuesta: { estado: number; cuerpo: T }, estado = 200): T {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
}

interface Comparada {
  cuenta: string;
  auxiliares: string;
  mayor: string;
  conciliatorias: string;
  sinExplicar: string;
  documentos: Array<{ tipo: string; descripcion: string; fecha: string; fechaDelHecho: string }>;
}

async function proveedores(corte: string): Promise<{ cuadra: boolean; cuenta: Comparada }> {
  const respuesta = await propietario().get(`/api/contabilidad/reportes/cuadraturas?corte=${corte}`);
  const cuerpo = exigir(respuesta) as { cuadra: boolean; comparadas: Comparada[] };
  return { cuadra: cuerpo.cuadra, cuenta: cuerpo.comparadas.find(({ cuenta }) => cuenta === '1.1 Proveedores')! };
}

const hallazgosDeEnero = async () =>
  (await revisar(propietario(), 1)).hallazgos as Array<{ codigo: string; nivel: string; mensaje: string }>;

const anular = async (documentoId: string, causa: string) =>
  exigir(
    await propietario().post(`/api/libro-de-compras/documentos/${documentoId}/anular`, { causa, motivo: 'Prueba' }),
  );

beforeAll(async () => {
  escenario = await prepararEscenarioDeHechos(entorno, 'conciliatorias');
  documentos = new DocumentosPorPagarDePrueba(escenario, '2026-01-15');
  exigir(await cerrarMes(propietario(), 1, { motivo: 'Enero sin movimiento' }));
  tardia = await documentos.registrar({ fechaRecepcion: '2026-01-15' });
});

describe('una factura de un mes cerrado registrada después', () => {
  it('cuadra contando la partida asentada el primer día abierto', async () => {
    const { cuadra, cuenta } = await proveedores(ENERO_AL_CIERRE);

    expect(cuadra).toBe(true);
    expect(cuenta).toMatchObject({
      auxiliares: '-1120.00',
      mayor: '0.00',
      conciliatorias: '-1120.00',
      sinExplicar: '0.00',
    });
    expect(cuenta.documentos).toMatchObject([
      { tipo: 'asentada_despues', fechaDelHecho: '2026-01-15', fecha: '2026-02-01' },
    ]);
    expect((await proveedores('2026-02-28')).cuenta).toMatchObject({ conciliatorias: '0.00', sinExplicar: '0.00' });
  });

  it('el cierre del mes solo avisa, sin pedir motivo', async () => {
    exigir(await reabrirMes(propietario(), 1));

    const hallazgos = await hallazgosDeEnero();

    expect(hallazgos.filter(({ codigo }) => codigo === 'cuadratura_con_diferencia')).toEqual([]);
    const aviso = hallazgos.find(({ codigo }) => codigo === 'cuadratura_con_conciliatorias')!;
    expect(aviso.nivel).toBe('aviso');
    expect(aviso.mensaje).toContain('por Q 1,120.00, se asentó el 01/02/2026 porque enero estaba cerrado.');
  });

  it('anulada por error de captura, enero sigue cuadrando y hoy ya no la cuenta nadie', async () => {
    await anular(tardia, 'error_de_captura');

    const enero = await proveedores(ENERO_AL_CIERRE);

    expect(enero.cuadra).toBe(true);
    expect(enero.cuenta.documentos).toMatchObject([{ tipo: 'anulada_despues' }]);
    expect((await proveedores(HOY)).cuenta).toMatchObject({ mayor: '0.00', sinExplicar: '0.00', documentos: [] });
  });

  it('anulada por el emisor, la partida y su reversa se cuentan cada una en su fecha', async () => {
    const otra = await documentos.registrar({ fechaRecepcion: '2026-01-15' });
    await anular(otra, 'fel_anulada_por_el_emisor');

    expect((await proveedores(ENERO_AL_CIERRE)).cuenta).toMatchObject({ sinExplicar: '0.00' });
    expect((await proveedores(HOY)).cuenta).toMatchObject({ sinExplicar: '0.00', conciliatorias: '0.00' });
  });
});

describe('lo que de verdad no cuadra', () => {
  it('pide motivo solo por el resto, igual en las Cuadraturas y en el cierre', async () => {
    const { cuentas, terceroId } = escenario;
    await documentos.registrar({ fechaRecepcion: '2026-01-15' });
    await partidaManual(escenario, {
      tipo: 'diario',
      fecha: ENERO_AL_CIERRE,
      glosa: 'Ajuste a mano en proveedores',
      referenciaDeRespaldo: 'Hoja de trabajo',
      lineas: [
        { cuentaId: cuentas.proveedores, debe: '50.00', haber: '0', terceroId },
        { cuentaId: cuentas.gasto, debe: '0', haber: '50.00' },
      ],
    });

    expect((await proveedores(ENERO_AL_CIERRE)).cuenta).toMatchObject({ sinExplicar: '50.00' });
    const diferencia = (await hallazgosDeEnero()).find(({ codigo }) => codigo === 'cuadratura_con_diferencia')!;
    expect(diferencia.nivel).toBe('pide_motivo');
    expect(diferencia.mensaje).toContain('quedan Q 50.00 sin explicar');
  });
});
