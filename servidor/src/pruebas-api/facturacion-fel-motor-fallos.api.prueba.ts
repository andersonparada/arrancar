import { sql } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { transaccionEnCurso } from '../modulos/core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ProcesarSolicitud } from '../modulos/facturacion-fel/aplicacion/motor/procesar-solicitud.js';
import type { ResultadoDeLaConsulta } from '../modulos/facturacion-fel/aplicacion/puertos/certificador-fel.js';
import { ColaDeSolicitudesPostgres } from '../modulos/facturacion-fel/infraestructura/persistencia/cola-de-solicitudes.postgres.js';
import { filaDe, MotorDePrueba, pasaUnaHora, vaciarSolicitudes } from './facturacion-fel-motor.soporte.js';
import { emitir, fincaDePractica, type FincaDePractica } from './facturacion-fel.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let finca: FincaDePractica;
let motor: MotorDePrueba;

beforeAll(async () => {
  finca = await fincaDePractica(entorno, { usuario: 'felfallos', nit: '1234567-9' });
});

beforeEach(async () => {
  await vaciarSolicitudes();
  await reanudar();
  motor = new MotorDePrueba();
});

const reanudar = () =>
  comoPropietario('update facturacion_fel.conexiones set detenida_en = null, motivo_de_detencion = null', []);

const elegir = (respuesta: Parameters<MotorDePrueba['certificador']['elegirRespuesta']>[1]) =>
  motor.certificador.elegirRespuesta(finca.nit, respuesta);

const negada = (resultado: 'rechazado' | 'credenciales_invalidas') => ({
  resultado,
  codigo: resultado === 'rechazado' ? 'SIM-RECHAZO' : 'SIM-CREDENCIAL',
  mensaje: 'No.',
  respuesta: Buffer.from('no'),
});

/** La próxima consulta o emisión contesta esto, sin llegar al simulador. */
function contestaUnaVez(operacion: 'consultar' | 'emitir', respuesta: ResultadoDeLaConsulta): void {
  const certificador = motor.certificador;
  const real = certificador[operacion];
  Object.assign(certificador, {
    [operacion]: async () => {
      Object.assign(certificador, { [operacion]: real });
      return respuesta;
    },
  });
}

const historial = async (id: string) =>
  (
    await comoPropietario<{ numero: number; resultado: string }>(
      'select numero, resultado from facturacion_fel.intentos where solicitud_id = $1 order by numero',
      [id],
    )
  ).map(({ numero, resultado }) => `${numero} ${resultado}`);

const conexionDetenida = async () =>
  (
    await comoPropietario<{ m: string | null }>(
      'select motivo_de_detencion as m from facturacion_fel.conexiones where id = $1',
      [finca.conexionId],
    )
  )[0]!.m;

async function pasadas(cuantas: number): Promise<void> {
  for (let pasada = 0; pasada < cuantas; pasada += 1) {
    await pasaUnaHora();
    await motor.vuelta();
  }
}

describe('después de una credencial rechazada', () => {
  it.each([
    ['con consulta', false],
    ['sin consulta ni original', true],
  ])('se corrige y certifica (%s)', async (_caso, sinConsulta) => {
    const { solicitudId } = await emitir(finca);
    if (sinConsulta) motor.certificador.sinDevolverElOriginal();
    elegir('credencial_mala');
    await motor.vuelta();

    await reanudar();
    await pasadas(2);

    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'certificada', intentos: 1 });
    expect(await historial(solicitudId)).toEqual(['1 credenciales_invalidas', '2 certificado']);
  });

  it('dos veces seguidas: la conexión se detiene las dos', async () => {
    const { solicitudId } = await emitir(finca);
    elegir('credencial_mala');
    await motor.vuelta();
    await reanudar();
    elegir('credencial_mala');

    await pasadas(1);

    expect(await conexionDetenida()).toBe('credencial');
    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'pendiente', intentos: 0 });
    expect(await historial(solicitudId)).toHaveLength(2);
  });

  it('al consultar, se corrige y la consulta siguiente la certifica', async () => {
    const { solicitudId } = await emitir(finca);
    elegir('se_corta_despues_de_certificar');
    await motor.vuelta();
    contestaUnaVez('consultar', negada('credenciales_invalidas'));
    await pasadas(1);
    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'incierta', intentos: 1 });

    await reanudar();
    await pasadas(2);

    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'certificada' });
    expect(motor.certificador.emisiones).toEqual([solicitudId]);
  });

  it('un fallo al escribir el historial no deshace la respuesta ni la autorización', async () => {
    const { solicitudId } = await emitir(finca);
    const reales = motor.dependencias();
    const envio = Object.create(reales.envio) as typeof reales.envio;
    envio.registrarIntento = (id, intento) =>
      reales.envio.registrarIntento(id, { ...intento, accion: 'otra' as never });

    await motor.vuelta({ envio });

    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'certificada' });
    expect(motor.fallos).toHaveLength(1);
  });
});

describe('lo que se le preguntó al certificador', () => {
  it('«no la tiene» queda en el historial antes de reenviar', async () => {
    const { solicitudId } = await emitir(finca);
    elegir('se_corta_antes_de_certificar');
    await motor.vuelta();

    await pasadas(2);

    expect(await historial(solicitudId)).toEqual(['1 incierto', '2 no_existe', '3 certificado']);
  });
});

describe('rechazo después de un envío que pudo haber llegado', () => {
  /** El primer envío certifica y se corta; la consulta aún no lo ve y el reenvío sale rechazado. */
  async function cortarYRechazar(): Promise<string> {
    const { solicitudId } = await emitir(finca);
    elegir('se_corta_despues_de_certificar');
    await motor.vuelta();
    contestaUnaVez('consultar', { resultado: 'no_existe' });
    contestaUnaVez('emitir', negada('rechazado'));
    await pasadas(1);
    return solicitudId;
  }

  it('no se da por final: la consulta siguiente encuentra la factura y no nace otra', async () => {
    const solicitudId = await cortarYRechazar();
    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'incierta', codigo_de_rechazo: 'SIM-RECHAZO' });
    expect(motor.recibidas).toHaveLength(0);

    await pasadas(2);

    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'certificada', codigo_de_rechazo: null });
    expect(motor.recibidas.map((una) => una.resultado)).toEqual(['certificada']);
  });

  it('si la consulta tampoco la encuentra, queda rechazada sin volver a enviarla', async () => {
    const solicitudId = await cortarYRechazar();
    contestaUnaVez('consultar', { resultado: 'no_existe' });

    await pasadas(2);

    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'rechazada', codigo_de_rechazo: 'SIM-RECHAZO' });
    expect(motor.recibidas.map((una) => una.resultado)).toEqual(['rechazada']);
    expect(motor.certificador.emisiones).toEqual([solicitudId]);
  });

  it('«Reintentar» antes del margen no confirma el rechazo: se espera y la factura aparece', async () => {
    const solicitudId = await cortarYRechazar();
    contestaUnaVez('consultar', { resultado: 'no_existe' });
    // Lo que hace «Reintentar»: adelanta la consulta sin que pase el tiempo desde el envío.
    await comoPropietario('update facturacion_fel.solicitudes set proximo_intento_en = now() where id = $1', [
      solicitudId,
    ]);

    await motor.vuelta();

    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'incierta', codigo_de_rechazo: 'SIM-RECHAZO' });
    expect(motor.recibidas).toHaveLength(0);

    await pasadas(2);

    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'certificada', codigo_de_rechazo: null });
    expect(motor.certificador.emisiones).toEqual([solicitudId]);
  });

  it('sin poder consultar, la revisa una persona', async () => {
    const { solicitudId } = await emitir(finca);
    const certificador = motor.certificador;
    Object.assign(certificador, {
      capacidades: { ...certificador.capacidades, consultaPorReferencia: false },
    });
    elegir('se_corta_despues_de_certificar');
    await motor.vuelta();
    contestaUnaVez('emitir', negada('rechazado'));

    await pasadas(3);

    expect(await filaDe(solicitudId)).toMatchObject({
      estado: 'en_revision',
      motivo_de_revision: 'sin_respuesta',
      codigo_de_rechazo: 'SIM-RECHAZO',
    });
    expect(motor.recibidas).toHaveLength(0);
  });
});

describe('fallos inesperados', () => {
  it('dos solicitudes que siempre fallan no le quitan el cupo a una tercera de la misma empresa', async () => {
    const malas = [(await emitir(finca)).solicitudId, (await emitir(finca)).solicitudId];
    const buena = (await emitir(finca)).solicitudId;
    const emitirReal = motor.certificador.emitir.bind(motor.certificador);
    motor.certificador.emitir = async (envio, acceso) => {
      if (malas.includes(envio.referencia)) throw new Error('fallo del programa');
      return emitirReal(envio, acceso);
    };
    const cola = new ColaDeSolicitudesPostgres();
    const procesar = new ProcesarSolicitud(motor.dependencias());

    for (let pasada = 0; pasada < 2; pasada += 1) {
      await cola.vencer();
      const tomadas = await cola.tomar({ limite: 4, segundos: 60, porEmpresa: 2, pausados: [] });
      await Promise.allSettled(tomadas.map((tomada) => procesar.ejecutar(tomada)));
    }

    expect((await filaDe(buena)).estado).toBe('certificada');
    expect((await filaDe(malas[0]!)).estado).toBe('incierta');
  });

  it('si registrar falla por la base, la bandeja no muestra SQL ni datos y el error queda en el registro', async () => {
    const { solicitudId } = await emitir(finca);
    const dueno = {
      avisar: async () => {
        await transaccionEnCurso().execute(sql`select ${'76543218'}::int / 0`);
      },
    };

    await motor.vuelta({ dueno });
    await motor.vuelta({ dueno });

    const fila = await filaDe(solicitudId);
    expect(fila.error_de_entrega).toBe(
      'La factura ya está certificada, pero falta registrarla; se volverá a intentar sola.',
    );
    expect(String((motor.fallos[0] as Error).message)).toContain('76543218');
  });

  it('el motivo previsto sí se muestra', async () => {
    const { solicitudId } = await emitir(finca);
    const dueno = { avisar: async () => undefined };

    await motor.vuelta({ dueno });
    await motor.vuelta({ dueno });

    expect((await filaDe(solicitudId)).error_de_entrega).toBe('Ningún módulo activo registró la factura.');
    expect(motor.fallos).toHaveLength(0);
  });
});
