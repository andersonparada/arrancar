/**
 * CT-FI con Caja chica: la compra emitida antes de la fecha de inicio entra ese día, la apertura lleva lo ya asignado a
 * un fondo, quien no ve todos los fondos no informa esa línea, y con partidas la fecha de la empresa ya no se mueve. Las
 * pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { EscenarioDeComprobantes } from './soporte/caja-chica-comprobantes.js';
import { MODULOS_DE_CAJA_CHICA, RUTA_DE_ACCESOS } from './soporte/caja-chica-fondos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { enlazarRol, iniciarContabilidad, RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const EMISION = haceDias(30);
const INICIO = haceDias(10);
const ANTES_DEL_INICIO = haceDias(11);

const entorno = usarEntornoApi();
let e: EscenarioDeComprobantes;
let parcial: ClienteApi;
const cuentas = {} as Record<'sinAsignar' | 'caja', string>;

const esperar = (respuesta: { estado: number; cuerpo: any }, estado = 200): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};

const carga = (parte: string) => `/api/empresas/${e.caja.cuenta.empresaId}/carga-inicial${parte}`;
const fechar = (fechaDeInicio: string) => e.propietario().put(carga(''), { fechaDeInicio });

const cuadratura = async (cliente: ClienteApi, corte: string) =>
  esperar(await cliente.get(`/api/contabilidad/reportes/cuadraturas?corte=${corte}`));

const diferenciaDe = async (cliente: ClienteApi, corte: string, cuentaId: string) =>
  (await cuadratura(cliente, corte)).diferencias.find((d: { cuentaId: string }) => d.cuentaId === cuentaId);

const avisosDeCaja = async (cliente: ClienteApi) =>
  (await cuadratura(cliente, ANTES_DEL_INICIO)).pendientes
    .filter(({ modulo }: { modulo: string }) => modulo === 'Caja chica')
    .map(({ mensaje }: { mensaje: string }) => mensaje)
    .join(' ');

async function crearCuentas(): Promise<void> {
  const cliente = e.propietario();
  const enlazar = async (rol: string, codigo: string, llave: string | null = null) => {
    const cuentaId = await crearCuentaDeDetalle(cliente, { codigo, nombre: `Cuenta de ${rol}` });
    await enlazarRol(e.libro, { rol, llave, cuentaId });
    return cuentaId;
  };
  await enlazar('cuenta_bancaria', '1.4', e.caja.cuentaBancariaId);
  cuentas.caja = await enlazar('caja_chica', '1.5');
  cuentas.sinAsignar = await enlazar('documentos_por_asignar', '1.6');
  await enlazar('puente_de_apertura', '1.7');
}

async function usuarioQueVeSolo(fondoId: string): Promise<ClienteApi> {
  const usuario = await crearUsuarioConPermisos(entorno, e.caja.cuenta, {
    nombres: 'Parcial',
    apellidos: 'Fondos',
    permisos: [
      'contabilidad.reportes.ver',
      'contabilidad.inicio.ver',
      'contabilidad.inicio.editar',
      'empresas.carga-inicial.cerrar',
      'caja-chica.fondos.ver',
    ],
  });
  const [fila] = await comoPropietario<{ id: string }>(
    `select u.id from core.usuarios u join core.empresa_usuarios eu on eu.usuario_id = u.id
      where u.nombres = 'Parcial' and eu.empresa_id = $1`,
    [e.caja.cuenta.empresaId],
  );
  esperar(await e.propietario().put(`${RUTA_DE_ACCESOS}/${fila!.id}`, { fondoIds: [fondoId] }));
  return usuario;
}

beforeAll(async () => {
  e = await EscenarioDeComprobantes.preparar(entorno, 'ctficaja', [...MODULOS_DE_CAJA_CHICA, 'contabilidad']);
  await fijarElInicioDeLaEmpresa(e.caja.cuenta, haceDias(60));
  const uno = await e.abrirFondo('Fondo uno', { monto: '3000.00' });
  const dos = await e.abrirFondo('Fondo dos', { monto: '3000.00' });
  // Los fondos se abren hoy: se les atrasa la apertura para poder asignarles compras de hace un mes.
  await comoPropietario('update caja_chica.fondos set fecha_de_apertura = $2 where empresa_id = $1', [
    e.caja.cuenta.empresaId,
    haceDias(45),
  ]);
  for (const fondoId of [uno.id, dos.id, null]) {
    const { documentoId } = await e.registrarEnElLibro({ fechaEmision: EMISION });
    if (fondoId) await e.asignarBien(fondoId, [{ comprobanteId: (await e.enLaBandeja(documentoId)).id }]);
  }
  await fijarElInicioDeLaEmpresa(e.caja.cuenta, INICIO);
  await iniciarContabilidad(e.libro, INICIO);
  await crearCuentas();
  esperar(await e.propietario().post(carga('/cerrar'), { motivo: 'Lista' }));
  esperar(await e.propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {}));
  parcial = await usuarioQueVeSolo(uno.id);
});

describe('compras emitidas antes de la fecha de inicio, con Caja chica', () => {
  it('cada compra entra el día del inicio vigente, no el que guardó al registrarse', async () => {
    const fechas = await comoPropietario<{ fecha: string }>(
      `select distinct fecha::text from contabilidad.partidas
        where empresa_id = $1 and origen_modulo = 'libro-de-compras.documentos' and estado = 'contabilizada'`,
      [e.caja.cuenta.empresaId],
    );

    expect(fechas).toEqual([{ fecha: INICIO }]);
  });

  it('en «documentos por asignar» queda solo lo sin asignar y cuadra', async () => {
    expect(await saldoDeLaCuenta(cuentas.sinAsignar)).toBe(-112_000);
    expect(await diferenciaDe(e.propietario(), HOY, cuentas.sinAsignar)).toBeUndefined();
  });

  it('el saldo de los fondos en el mayor es el de su auxiliar: lo asignado ya no está en la caja', async () => {
    expect(await saldoDeLaCuenta(cuentas.caja)).toBe(376_000);
    expect(await diferenciaDe(e.propietario(), HOY, cuentas.caja)).toBeUndefined();
  });

  it('antes del inicio, quien ve todos los fondos informa lo ya asignado', async () => {
    expect(await diferenciaDe(e.propietario(), ANTES_DEL_INICIO, cuentas.sinAsignar)).toMatchObject({
      auxiliares: '2240.00',
    });
    expect(await avisosDeCaja(e.propietario())).not.toContain('alcance total');
  });

  it('antes del inicio, quien ve un fondo de dos no informa esa línea y se le dice', async () => {
    expect(await diferenciaDe(parcial, ANTES_DEL_INICIO, cuentas.sinAsignar)).toBeUndefined();
    expect(await avisosDeCaja(parcial)).toContain('asignados a un fondo antes del inicio de la empresa');
  });
});

describe('cambiar la fecha de la empresa con partidas contabilizadas', () => {
  it('se rechaza con la salida y sin cambiar nada; la misma fecha se acepta', async () => {
    esperar(await e.propietario().post(carga('/reabrir'), { motivo: 'Corregir' }));

    const rechazo = esperar(await fechar(haceDias(5)), 422);

    expect(rechazo.error.codigo).toBe('fecha_de_inicio_con_contabilidad_empezada');
    expect(rechazo.error.mensaje).toContain('No anule nada en los demás módulos');
    esperar(await fechar(INICIO));
  });
});

describe('armar la apertura sin ver todos los fondos (van después: la carga quedó reabierta)', () => {
  const inicioContable = () => e.propietario().get('/api/contabilidad/inicio');

  it('cerrar la carga se rechaza, dice quién puede y no cambia nada', async () => {
    const rechazo = esperar(await parcial.post(carga('/cerrar'), { motivo: 'Lista' }), 422);

    expect(rechazo.error.codigo).toBe('apertura_sin_alcance_total');
    expect(rechazo.error.mensaje).toContain('un usuario que vea todos los fondos');
    expect(rechazo.error.mensaje).not.toMatch(/Fondo dos|\d/);
    expect(esperar(await inicioContable()).iniciadaEn).toBeNull();
  });

  it('quien ve todos los fondos sí la arma, con los dos', async () => {
    esperar(await e.propietario().post(carga('/cerrar'), { motivo: 'Lista' }));

    expect(await saldoDeLaCuenta(cuentas.caja)).toBe(376_000);
  });
});
