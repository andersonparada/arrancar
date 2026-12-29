import { beforeAll, describe, expect, it } from 'vitest';
import { filaDe, MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { CONEXIONES, fincaDePractica, type FincaDePractica } from './facturacion-fel.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let deOperacion: FincaDePractica;
let dePruebas: FincaDePractica;

beforeAll(async () => {
  deOperacion = await fincaDePractica(entorno, { usuario: 'felopera', nit: '1234567-9' });
  dePruebas = await fincaDePractica(entorno, { usuario: 'felprueba', nit: '7654321-8', uso: 'pruebas' });
});

const enviar = (finca: FincaDePractica) =>
  finca.propietario.post(`${CONEXIONES}/${finca.conexionId}/factura-de-prueba`, {});

describe('factura de prueba', () => {
  it('la lista de conexiones dice cuál la admite', async () => {
    const admite = async (finca: FincaDePractica) =>
      (await finca.propietario.get(CONEXIONES)).cuerpo[0].admiteFacturaDePrueba;

    expect([await admite(dePruebas), await admite(deOperacion)]).toEqual([true, false]);
  });

  it('no sale por una conexión de operación', async () => {
    const respuesta = await enviar(deOperacion);

    expect(respuesta.cuerpo.error.codigo).toBe('conexion_no_disponible');
  });

  it('se certifica y no deja nada más: ni entrega ni dueño', async () => {
    const respuesta = await enviar(dePruebas);
    expect(respuesta.estado).toBe(201);
    const { solicitudId } = respuesta.cuerpo;
    const motor = new MotorDePrueba();

    await motor.vuelta();
    await motor.vuelta();

    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'certificada', clase: 'prueba', recurso_dueno: null });
    expect(motor.recibidas).toEqual([]);
    const efectos = await comoPropietario('select 1 from libro_de_ventas.documentos where empresa_id = $1', [
      dePruebas.empresaId,
    ]);
    expect(efectos).toEqual([]);
  });
});
