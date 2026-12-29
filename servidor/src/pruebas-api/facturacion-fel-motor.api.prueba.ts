import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { filaDe, MotorDePrueba, pasaUnaHora, vaciarSolicitudes } from './facturacion-fel-motor.soporte.js';
import { emitir, fincaDePractica, operadorDeLaFinca, type FincaDePractica } from './facturacion-fel.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let finca: FincaDePractica;
let motor: MotorDePrueba;

beforeAll(async () => {
  finca = await fincaDePractica(entorno, { usuario: 'felmotor', nit: '1234567-9' });
});

beforeEach(async () => {
  await vaciarSolicitudes();
  motor = new MotorDePrueba();
});

const elegir = (respuesta: Parameters<MotorDePrueba['certificador']['elegirRespuesta']>[1]) =>
  motor.certificador.elegirRespuesta(finca.nit, respuesta);

const morir = () => {
  throw new Error('el proceso murió');
};

/** Una sola factura: certificada, una autorización, archivada y entregada una vez. */
async function exigirUnaSolaFactura(solicitudId: string) {
  const fila = await filaDe(solicitudId);
  expect(fila.estado).toBe('certificada');
  expect(new Set(motor.certificador.emisiones)).toEqual(new Set([solicitudId]));
  expect(fila.xml_archivo_id).not.toBeNull();
  expect(fila.entregada_al_dueno_en).not.toBeNull();
  expect(motor.recibidas.map((una) => una.solicitudId)).toEqual([solicitudId]);
}

describe('motor de envío', () => {
  it('certifica, archiva el XML, suelta los bytes de la respuesta y entrega en la pasada siguiente', async () => {
    const { solicitudId } = await emitir(finca);

    await motor.vuelta();
    await motor.vuelta();

    await exigirUnaSolaFactura(solicitudId);
    expect(motor.recibidas[0]).toMatchObject({ resultado: 'certificada', captura: 'automatica' });
    const bytes = await comoPropietario('select 1 from facturacion_fel.respuestas where bytes is not null', []);
    expect(bytes).toHaveLength(0);
    const estado = await mediador.enviar(operadorDeLaFinca(finca), 'facturacion-fel.estado', { solicitudId });
    expect(estado).toMatchObject({ estado: 'certificada' });
  });

  it('un rechazo se entrega como rechazo y deja pedir otra', async () => {
    const primera = await emitir(finca);
    elegir('rechaza');

    await motor.vuelta();
    await motor.vuelta();

    expect((await filaDe(primera.solicitudId)).estado).toBe('rechazada');
    expect(motor.recibidas[0]).toMatchObject({ resultado: 'rechazada', codigoDeRechazo: 'SIM-RECHAZO' });
    expect((await emitir(finca, primera)).solicitudId).not.toBe(primera.solicitudId);
  });

  it('respuesta perdida después de certificar: consulta y no vuelve a emitir', async () => {
    const { solicitudId } = await emitir(finca);
    elegir('se_corta_despues_de_certificar');

    await motor.vuelta();
    expect((await filaDe(solicitudId)).estado).toBe('incierta');
    await pasaUnaHora();
    await motor.vuelta();
    await motor.vuelta();

    await exigirUnaSolaFactura(solicitudId);
    expect(motor.certificador.emisiones).toEqual([solicitudId]);
    expect(motor.certificador.consultas).toEqual([solicitudId]);
  });

  it('corte antes de certificar o lentitud: espera el margen y repite con la misma referencia', async () => {
    const { solicitudId } = await emitir(finca);
    elegir('tarda');
    await motor.vuelta();
    await comoPropietario('update facturacion_fel.solicitudes set proximo_intento_en = now()', []);

    await motor.vuelta();
    expect(motor.certificador.emisiones).toHaveLength(1);
    await pasaUnaHora();
    await motor.vuelta();
    await motor.vuelta();

    await exigirUnaSolaFactura(solicitudId);
    expect(motor.certificador.emisiones).toEqual([solicitudId, solicitudId]);
  });

  it.each([
    ['al tomarla, antes de enviar', 'al_tomar'],
    ['después de anotar que sale, antes de llamar', 'antes_de_llamar'],
    ['certificada, antes de guardar la respuesta', 'antes_de_guardar'],
    ['respuesta guardada, antes de archivar', 'antes_de_archivar'],
    ['archivada, mientras el dueño la registra', 'al_entregar'],
  ])('matar el proceso %s: siempre una factura', async (_caso, punto) => {
    const { solicitudId } = await emitir(finca);
    const reales = motor.dependencias();
    const envio = Object.create(reales.envio) as typeof reales.envio;
    if (punto === 'al_tomar') await motor.tomar();
    else {
      if (punto === 'antes_de_llamar') motor.certificador.antes = async () => morir();
      if (punto === 'antes_de_guardar') envio.guardarRespuesta = async () => morir();
      const archivos = punto === 'antes_de_archivar' ? { guardar: morir, leer: reales.archivos.leer } : reales.archivos;
      const dueno = punto === 'al_entregar' ? { avisar: async () => morir() } : reales.dueno;
      const fallida = async () => {
        await motor.vuelta({ envio, archivos, dueno });
        await motor.vuelta({ envio, archivos, dueno });
      };
      await fallida().catch((error: Error) => expect(error.message).toBe('el proceso murió'));
    }

    for (let pasada = 0; pasada < 4; pasada += 1) {
      await pasaUnaHora();
      await motor.vuelta();
    }

    await exigirUnaSolaFactura(solicitudId);
    expect(motor.certificador.emisiones).toEqual([solicitudId]);
  });

  it('un trabajador lento con el turno vencido no pisa al que la retomó', async () => {
    const { solicitudId } = await emitir(finca);
    motor.certificador.despues = async () => {
      await pasaUnaHora();
      await motor.vuelta();
    };

    await motor.vuelta();
    await motor.vuelta();

    await exigirUnaSolaFactura(solicitudId);
    expect(motor.certificador.emisiones).toEqual([solicitudId]);
  });

  it('dos trabajadores a la vez no envían dos veces lo mismo', async () => {
    const pedidas = [await emitir(finca), await emitir(finca), await emitir(finca), await emitir(finca)];

    await Promise.all([motor.vuelta(), motor.vuelta()]);

    expect([...motor.certificador.emisiones].sort()).toEqual(pedidas.map((una) => una.solicitudId).sort());
  });

  it('sin consulta ni original al repetir, decide una persona', async () => {
    const { solicitudId } = await emitir(finca);
    motor.certificador.sinDevolverElOriginal();
    elegir('se_corta_antes_de_certificar');

    await motor.vuelta();
    await pasaUnaHora();
    await motor.vuelta();

    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'en_revision', motivo_de_revision: 'sin_respuesta' });
    expect(motor.certificador.emisiones).toHaveLength(1);
  });

  it.each([
    ['xml_distinto', 'no_coincide'],
    ['xml_ilegible', 'ilegible'],
  ] as const)('%s: no se entrega ni se vuelve a enviar', async (respuesta, motivo) => {
    const { solicitudId } = await emitir(finca);
    elegir(respuesta);

    await motor.vuelta();
    await pasaUnaHora();
    await motor.vuelta();

    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'en_revision', motivo_de_revision: motivo });
    expect(motor.certificador.emisiones).toHaveLength(1);
    expect(motor.recibidas).toHaveLength(0);
  });

  it('anula por la conexión de origen y marca la factura', async () => {
    const pedido = await emitir(finca);
    await motor.vuelta();
    await motor.vuelta();

    const anulacion = await mediador.enviar(operadorDeLaFinca(finca), 'facturacion-fel.solicitar_anulacion', {
      recurso: pedido.recurso,
      documentoId: pedido.documentoId,
      solicitudId: pedido.solicitudId,
      anuladoEn: '2027-01-05T09:00:00-06:00',
      motivo: 'Venta anulada',
    });
    await motor.vuelta();
    await motor.vuelta();

    expect((await filaDe(anulacion.solicitudId)).estado).toBe('certificada');
    expect((await filaDe(pedido.solicitudId)).anulado_en).not.toBeNull();
    expect(motor.recibidas.at(-1)).toMatchObject({ operacion: 'anular', resultado: 'certificada' });
  });

  it('si nadie acusa recibo, queda sin entregar y se vuelve a avisar', async () => {
    const { solicitudId } = await emitir(finca);
    const nadie = { avisar: async () => undefined };

    await motor.vuelta({ dueno: nadie });
    await motor.vuelta({ dueno: nadie });
    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'certificada', entregada_al_dueno_en: null });
    await pasaUnaHora();
    await motor.vuelta();

    await exigirUnaSolaFactura(solicitudId);
  });

  it('credencial mala o NIT cambiado detienen la conexión sin enviar de más ni gastar intentos', async () => {
    const { solicitudId } = await emitir(finca);
    const motivo = async () =>
      (
        await comoPropietario<{ m: string }>(
          'select motivo_de_detencion as m from facturacion_fel.conexiones where id = $1',
          [finca.conexionId],
        )
      )[0]!.m;
    const reanudar = () =>
      comoPropietario('update facturacion_fel.conexiones set detenida_en = null, motivo_de_detencion = null', []);
    elegir('credencial_mala');

    await motor.vuelta();
    expect(await motivo()).toBe('credencial');
    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'pendiente', intentos: 0 });
    expect(await motor.tomar()).toEqual([]);

    await reanudar();
    await comoPropietario('update core.empresas set nit = $1 where id = $2', ['76543218', finca.empresaId]);
    await motor.vuelta();
    expect(await motivo()).toBe('nit');
    expect(motor.certificador.emisiones).toHaveLength(1);
    await comoPropietario('update core.empresas set nit = $1 where id = $2', [finca.nit, finca.empresaId]);
    await reanudar();
  });

  it('con facturas sin terminar no se cierra la conexión', async () => {
    await emitir(finca);

    const cierre = await finca.propietario.post(`/api/facturacion-fel/conexiones/${finca.conexionId}/cerrar`, {});

    expect(cierre.cuerpo.error.codigo).toBe('conexion_con_solicitudes_sin_resolver');
  });
});
