/** COMP-3: el acuerdo firmado de una compensación se sube una sola vez, se abre por su ruta y no se reemplaza. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCompensaciones, exito, RUTA_DE_COMPENSACIONES } from './soporte/escenario-de-compensaciones.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCompensaciones;
let id = '';

beforeAll(async () => {
  e = await EscenarioDeCompensaciones.preparar(entorno, 'compensararchivo');
  const [cobrar, pagar] = [await e.porCobrar(), await e.porPagar()];
  const cuerpo = e.cuerpo([[cobrar, '1120.00']], [[pagar, '1120.00']]);
  id = exito(await e.compensar(cuerpo), 201).id;
});

const ruta = () => `${RUTA_DE_COMPENSACIONES}/${id}/archivo`;
const subir = async () => e.propietario.subirImagen('POST', ruta(), await crearImagenPng());

describe('el acuerdo firmado', () => {
  it('sin archivo no hay qué abrir; se sube una vez y queda en la ficha, con su rastro', async () => {
    expect((await e.propietario.get(ruta())).cuerpo.error.codigo).toBe('documento_adjunto_inexistente');
    expect(exito(await subir()).tieneArchivo).toBe(true);
    expect((await e.propietario.get(ruta())).estado).toBe(200);
    expect((await subir()).cuerpo.error.codigo).toBe('archivo_de_compensacion_ya_puesto');
    const rastros = await comoPropietario<{ accion: string }>(
      "select accion from core.auditoria where registro_id = $1 and accion = 'adjuntar'",
      [id],
    );
    expect(rastros).toHaveLength(1);
  });

  it('cada ruta pide su permiso', async () => {
    const soloVer = await crearUsuarioConPermisos(entorno, e.cobros.escenario.cuenta, {
      nombres: 'Solo',
      apellidos: 'Mira',
      permisos: ['cuentas-por-cobrar.compensaciones.ver'],
    });
    expect((await soloVer.get(ruta())).estado).toBe(200);
    expect((await soloVer.subirImagen('POST', ruta(), await crearImagenPng())).estado).toBe(403);
  });

  it('a una anulada no se le sube nada y la ficha dice con quién fue', async () => {
    const [cobrar, pagar] = [await e.porCobrar(), await e.porPagar()];
    const otra = exito(await e.compensar(e.cuerpo([[cobrar, '1120.00']], [[pagar, '1120.00']])), 201);
    exito(await e.anular(otra.id));
    const respuesta = await e.propietario.subirImagen(
      'POST',
      `${RUTA_DE_COMPENSACIONES}/${otra.id}/archivo`,
      await crearImagenPng(),
    );
    expect(respuesta.cuerpo.error.codigo).toBe('compensacion_ya_anulada');
    expect(exito(await e.propietario.get(`${RUTA_DE_COMPENSACIONES}/${otra.id}`)).nit).toBeTruthy();
  });
});
