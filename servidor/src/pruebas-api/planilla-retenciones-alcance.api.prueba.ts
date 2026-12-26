/** PL-EMB-1, paso 5b: un pago que junta localidades no lo toca ni lo suma quien no ve todas sus líneas. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { codigoDe } from './planilla-embargos-reintegro.soporte.js';
import { darDeAltaLaSegundaLocalidad, planillaDeDosLocalidades } from './planilla-pagos-alcance.soporte.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';
import { lineasPorPagar, pagarPorApi, porTransferencia } from './planilla-retenciones-pago.soporte.js';
import { RUTA_DE_PAGOS_DE_RETENCIONES as PAGOS, RUTA_DE_RETENCIONES } from './planilla-retenciones-pago.soporte.js';
import { prepararEscenario } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let sinGrupo: ClienteApi;
let pago: { id: string; monto: string; incompleto: boolean; movimientoId: string };

const DE_RETENCIONES = ['ver', 'pagar', 'anular'].map((accion) => `planilla.retenciones.${accion}`);

/** Solo la localidad A y los grupos de pago que se le asignen. */
async function encargadoDeUnaLocalidad(
  localidadId: string,
  { nombres, grupoIds }: { nombres: string; grupoIds: string[] },
): Promise<ClienteApi> {
  const cliente = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres,
    apellidos: 'De la finca',
    permisos: [...DE_RETENCIONES, 'planilla.montos.ver', 'empresas.localidades.ver'],
  });
  const usuarioId = (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
  const accesos = [
    await cuenta.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: [localidadId] }),
    await cuenta.propietario.put(`/api/planilla/grupos-de-pago/accesos/${usuarioId}`, { grupoIds }),
  ];
  for (const acceso of accesos) expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);
  return cliente;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Alcance de retenciones',
    usuario: 'propietarioalcanceretenciones',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  const escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  const otra = await prepararEscenario(cuenta);
  const dos = await darDeAltaLaSegundaLocalidad(cuenta, { escenario, localidadB: otra.localidadId });
  const sindicato = await crearTerceroDePrueba(cuenta.propietario, 'Sindicato de prueba');
  for (const trabajadorId of [dos.trabajadorA, dos.trabajadorB]) {
    const cuota = { trabajadorId, clase: 'cuota_sindical', beneficiarioTerceroId: sindicato, cuota: '15.00' };
    await crearDescuento(cuenta.propietario, prestamoDe(escenario, cuota));
  }
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De planillas',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  await planillaDeDosLocalidades(cuenta, { dos, semana: 0, aprobador });
  const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, 'Retenciones', '50000.00');
  const lineas = (await lineasPorPagar(cuenta.propietario)).map(({ lineaId }) => lineaId);
  pago = await pagarPorApi(cuenta.propietario, porTransferencia({ cuentaBancariaId }, lineas));
  const grupoIds = [escenario.grupoDePagoId];
  encargado = await encargadoDeUnaLocalidad(dos.localidadA, { nombres: 'Encargado', grupoIds });
  sinGrupo = await encargadoDeUnaLocalidad(dos.localidadA, { nombres: 'Vecino', grupoIds: [] });
});

describe('un pago con líneas de dos localidades', () => {
  it('quien ve las dos lo ve con su total', async () => {
    const completo = await cuenta.propietario.get(`${PAGOS}/${pago.id}`);

    expect(completo.cuerpo).toMatchObject({ monto: '30.00', incompleto: false });
    expect(completo.cuerpo.lineas).toHaveLength(2);
  });

  it('quien ve una sola no ve el total y sabe que está incompleto', async () => {
    const parcial = await encargado.get(`${PAGOS}/${pago.id}`);

    expect(parcial.cuerpo).toMatchObject({ monto: null, incompleto: true });
    expect(parcial.cuerpo.lineas).toEqual([expect.objectContaining({ monto: '15.00' })]);
  });

  it('en la lista de pagos sin comprobante tampoco sale el total, y sin ninguna línea no sale', async () => {
    const sinComprobanteDe = async (cliente: ClienteApi) =>
      (await cliente.get(RUTA_DE_RETENCIONES)).cuerpo.sinComprobante;

    expect(await sinComprobanteDe(cuenta.propietario)).toEqual([
      expect.objectContaining({ pagoId: pago.id, monto: '30.00', incompleto: false }),
    ]);
    expect(await sinComprobanteDe(encargado)).toEqual([
      expect.objectContaining({ pagoId: pago.id, monto: null, incompleto: true }),
    ]);
    expect(await sinComprobanteDe(sinGrupo)).toEqual([]);
  });

  it('ni lo anula ni le anota el comprobante, y en Bancos no cambia nada', async () => {
    const anular = await encargado.post(`${PAGOS}/${pago.id}/anular`, { motivo: 'Se anotó por equivocación' });
    const anotar = await encargado.put(`${PAGOS}/${pago.id}/comprobante`, { numero: 'R-1', fecha: '2026-03-20' });

    expect([codigoDe(anular), codigoDe(anotar)]).toEqual(['pago_fuera_de_alcance', 'pago_fuera_de_alcance']);
    const [fila] = await comoPropietario(
      `select g.estado, g.comprobante_numero, coalesce(m.anulado_en, m.revertido_en) as anulado
         from planilla.pagos_de_retenciones g join bancos.movimientos m on m.id = g.movimiento_id where g.id = $1`,
      [pago.id],
    );
    expect(fila).toEqual({ estado: 'vigente', comprobante_numero: null, anulado: null });
  });
});
