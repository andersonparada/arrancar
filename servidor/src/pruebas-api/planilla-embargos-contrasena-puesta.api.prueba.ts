/** PL-EMB-1, paso 6a (§43.16 G): quien usa la contraseña que otra persona le puso no hace de segunda persona. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { codigoDe, prepararEmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';
import {
  crearAutorizador,
  pedirDevolucion,
  registrarLevantamiento,
  resolverSolicitud,
} from './soporte/devolucion-de-embargo.js';

const entorno = usarEntornoApi();
const BANDEJA = '/api/planilla/autorizaciones-de-embargos';
let base: Awaited<ReturnType<typeof prepararEmbargoRetenido>>;
let autorizadorId: string;
let solicitudId: string;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Contraseña puesta');
  const resolucionId = await registrarLevantamiento(base.cuenta.propietario, base.embargoId);
  const pedida = await pedirDevolucion(base.cuenta.propietario, base.embargoId, { resolucionId, monto: '40.00' });
  solicitudId = pedida.cuerpo.id;
  autorizadorId = (await base.autorizador.get('/api/sesion')).cuerpo.usuario.id;
});

/** Como si otra persona se la hubiera cambiado: el cambio queda auditado con su autor. */
const cambiadaPor = (autorId: string) =>
  comoPropietario(
    `insert into core.auditoria (cuenta_id, recurso, registro_id, accion, usuario_id, anterior)
     values ($1, 'core.usuarios', $2, 'cambiar_contrasena', $3, '{"porSiMismo": false}')`,
    [base.cuenta.cuentaId, autorizadorId, autorId],
  );

describe('autorizar con la contraseña que otro le puso', () => {
  it('no autoriza, pero sí puede rechazar; al cambiarla él, autoriza', async () => {
    await cambiadaPor((await base.cuenta.propietario.get('/api/sesion')).cuerpo.usuario.id);

    const rechazada = await resolverSolicitud(base.autorizador, solicitudId);

    expect(codigoDe(rechazada)).toBe('autorizador_con_contrasena_puesta');
    await cambiadaPor(autorizadorId);
    const autorizada = await resolverSolicitud(base.autorizador, solicitudId);
    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
  });

  it('con la inicial de quien lo creó autoriza, y la bandeja lo señala', async () => {
    const recien = await crearAutorizador(entorno, base.cuenta, 'Recien');
    const quitar = await base.cuenta.propietario.post(`${BANDEJA}/${solicitudId}/quitar`, {
      motivo: 'El juzgado cambió lo ordenado',
    });
    expect(quitar.estado, JSON.stringify(quitar.cuerpo)).toBe(201);

    expect((await resolverSolicitud(recien, quitar.cuerpo.id)).estado).toBe(200);

    const autorizadas = await base.cuenta.propietario.get(`${BANDEJA}?estado=autorizada`);
    expect(autorizadas.cuerpo).toMatchObject([{ id: quitar.cuerpo.id, senaDeContrasena: 'inicial' }]);
    const sinEfecto = await base.cuenta.propietario.get(`${BANDEJA}?estado=sin_efecto`);
    expect(sinEfecto.cuerpo).toMatchObject([{ id: solicitudId, senaDeContrasena: null }]);
  });
});
