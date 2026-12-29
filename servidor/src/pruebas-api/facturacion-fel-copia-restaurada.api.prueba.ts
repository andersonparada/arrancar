import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { filaDe, MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { CONEXIONES, emitir, fincaDePractica, type FincaDePractica } from './facturacion-fel.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let finca: FincaDePractica;

beforeAll(async () => {
  finca = await fincaDePractica(entorno, { usuario: 'felrespaldo', nit: '1234567-9' });
});

/** Devuelve la fila a como la traería una copia hecha antes de enviarla. */
async function comoEstabaEnLaCopia(solicitudId: string): Promise<void> {
  const tabla = 'facturacion_fel.solicitudes';
  for (const hija of ['intentos', 'respuestas']) {
    await comoPropietario(`delete from facturacion_fel.${hija} where solicitud_id = $1`, [solicitudId]);
  }
  await comoPropietario(`alter table ${tabla} disable trigger user`, []);
  await comoPropietario(
    `update ${tabla} set estado = 'pendiente', intentos = 0, enviada_en = null, autorizacion = null, serie = null,
       numero = null, entregada_al_dueno_en = null, proximo_intento_en = now() where id = $1`,
    [solicitudId],
  );
  await comoPropietario(`alter table ${tabla} enable trigger user`, []);
}

const reanudar = (motivo?: string) => finca.propietario.post(`${CONEXIONES}/${finca.conexionId}/reanudar`, { motivo });

describe('copia restaurada', () => {
  it('no envía nada hasta que se reanude, y lo que ya había salido no sale dos veces', async () => {
    const motor = new MotorDePrueba();
    const { solicitudId } = await emitir(finca);
    await motor.vuelta();
    await motor.vuelta();
    await comoEstabaEnLaCopia(solicitudId);

    await comoPropietario('select facturacion_fel.detener_tras_restaurar()', []);

    expect((await filaDe(solicitudId)).estado).toBe('incierta');
    expect(await motor.tomar()).toEqual([]);
    expect((await reanudar()).estado).toBe(400);
    expect((await reanudar('Comparé con el portal')).estado).toBe(204);
    await motor.vuelta();
    await motor.vuelta();
    expect((await filaDe(solicitudId)).estado).toBe('certificada');
    expect(motor.certificador.emisiones).toEqual([solicitudId]);
    expect((await reanudar('Otra vez')).cuerpo.error.codigo).toBe('conexion_no_disponible');
  });

  it('la restauración a mano de la guía también detiene la facturación antes de abrir la aplicación', () => {
    const guia = readFileSync(new URL('../../../docs/INSTALACION.md', import.meta.url), 'utf8');
    const aMano = guia.slice(guia.indexOf('Si tiene que restaurar a mano'), guia.indexOf('## Límites conocidos'));

    expect(aMano).toContain('-U arrancar_dueno');
    expect(aMano).toContain('select facturacion_fel.detener_tras_restaurar()');
    expect(aMano).toContain('FEL_ENVIO_HABILITADO=false');
  });
});
