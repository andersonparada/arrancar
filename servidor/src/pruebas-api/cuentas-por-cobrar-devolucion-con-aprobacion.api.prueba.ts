import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fijarAprobaciones, NIVELES_DE_PRUEBA, SIN_APROBACIONES } from './soporte/aprobaciones-de-bancos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { CONTRASENA_DE_PRUEBA, crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;
/** Puede aprobar en Bancos; no tiene el permiso de devolver. */
let aprobadora: ClienteApi;
let usuarioAprobador: string;
let cobroId: string;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxcaprobacion');
  aprobadora = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
    nombres: 'Aprobadora',
    apellidos: 'De Bancos',
    permisos: ['bancos.solicitudes.aprobar'],
  });
  usuarioAprobador = (await aprobadora.get('/api/sesion')).cuerpo.usuario.usuario as string;
  const factura = await e.facturar('100.00');
  const cobro = await e.cobrar({
    forma: 'deposito',
    medio: 'transferencia',
    monto: '900.00',
    cuentaBancariaId: e.cuentaBancariaId,
    aplicaciones: [{ cargoId: factura.id, monto: '100.00' }],
  });
  expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
  cobroId = cobro.cuerpo.id as string;
  await fijarAprobaciones(entorno, e.escenario.cuenta.empresaId, {
    notas_de_debito: true,
    niveles: NIVELES_DE_PRUEBA,
  });
});

afterAll(async () => {
  await fijarAprobaciones(entorno, e.escenario.cuenta.empresaId, SIN_APROBACIONES);
});

const devolucion = (monto: string, cambios: Record<string, unknown> = {}) => ({
  clienteId: e.clienteId,
  motivo: 'Sobrante',
  medio: 'nota_de_debito',
  cuentaBancariaId: e.cuentaBancariaId,
  recibidoPor: 'Juan Quiroa',
  origenes: [{ cobroId, monto }],
  ...cambios,
});

async function autorizar(cuerpo: Record<string, unknown>) {
  const caja = await e.propietario.get(`${RUTA}/autorizaciones/caja`);
  return e.propietario.post(`${RUTA}/autorizaciones`, {
    cajaId: caja.cuerpo.cajaId,
    accion: 'devolver_con_aprobacion',
    usuario: usuarioAprobador,
    contrasena: CONTRASENA_DE_PRUEBA,
    devolucion: cuerpo,
  });
}

describe('devolver con cheque o nota de débito cuando Bancos lleva aprobaciones', () => {
  it('bajo el nivel, al cliente y con fecha de hoy la registra una sola persona', async () => {
    const respuesta = await e.propietario.post(`${RUTA}/devoluciones`, devolucion('30.00'));
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });

  it('sobre el nivel o a nombre de otro pide otra persona, y no crea nada', async () => {
    for (const cuerpo of [devolucion('300.00'), devolucion('30.00', { beneficiario: 'Otra Persona' })]) {
      const respuesta = await e.propietario.post(`${RUTA}/devoluciones`, cuerpo);
      expect(respuesta.cuerpo.error.codigo).toBe('devolucion_requiere_otra_persona');
      expect(respuesta.cuerpo.error.detalles.resumen).toContain('Se van a devolver Q');
    }
  });

  it('con la autorización de quien aprueba se registra, y solo lo que ella vio', async () => {
    const concedida = await autorizar(devolucion('300.00'));
    expect(concedida.estado, JSON.stringify(concedida.cuerpo)).toBe(201);
    const { autorizacionId } = concedida.cuerpo;

    const cambiada = await e.propietario.post(
      `${RUTA}/devoluciones`,
      devolucion('300.00', { recibidoPor: 'Otra Persona', autorizacionId }),
    );
    expect(cambiada.cuerpo.error.codigo).toBe('devolucion_requiere_otra_persona');
    const respuesta = await e.propietario.post(`${RUTA}/devoluciones`, devolucion('300.00', { autorizacionId }));
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });

  it('una autorización sirve una sola vez, aunque se use dos veces a la vez', async () => {
    const { autorizacionId } = (await autorizar(devolucion('260.00'))).cuerpo;
    const cuerpo = devolucion('260.00', { autorizacionId });

    const respuestas = await Promise.all([
      e.propietario.post(`${RUTA}/devoluciones`, cuerpo),
      e.propietario.post(`${RUTA}/devoluciones`, cuerpo),
    ]);

    expect(respuestas.filter(({ estado }) => estado === 201)).toHaveLength(1);
  });
});
