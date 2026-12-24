import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { conceptoGeneral, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';

const RUTA_NOTAS = '/api/bancos/notas';
const RUTA_TRANSFERENCIAS = '/api/bancos/transferencias';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let conceptoId = '';
let cuentaBancariaId = '';

const nota = (cambios: Record<string, unknown> = {}) => ({
  cuentaBancariaId,
  conceptoId,
  tipo: 'credito',
  fecha: '2026-02-01',
  monto: '100.00',
  referencia: 'Boleta 1',
  beneficiario: null,
  observaciones: null,
  ...cambios,
});

/** Los eventos de la empresa con ese nombre, del más antiguo al más reciente. */
async function eventos(nombre: string): Promise<Record<string, any>[]> {
  const filas = await comoPropietario<{ datos: Record<string, any> }>(
    `select datos from core.registro_de_eventos where nombre = $1 and datos->>'empresaId' = $2 order by ocurrido_en, id`,
    [nombre, cuenta.empresaId],
  );
  return filas.map((fila) => fila.datos);
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Eventos de movimientos',
    usuario: 'propietarioeventosmov',
    modulos: ['bancos'],
  });
  conceptoId = await conceptoGeneral(cuenta.propietario);
  cuentaBancariaId = await crearCuentaBancaria(cuenta.propietario, 'Cuenta de eventos');
});

describe('eventos de movimientos de Bancos, por API', () => {
  it('una nota registrada, corregida, reclasificada, anulada y eliminada deja sus eventos en el registro', async () => {
    const creada = await cuenta.propietario.post(RUTA_NOTAS, nota());
    await cuenta.propietario.put(`${RUTA_NOTAS}/${creada.cuerpo.id}`, nota({ monto: '120.00' }));
    await cuenta.propietario.post(`${RUTA_NOTAS}/${creada.cuerpo.id}/anular`, { motivo: 'Error', fecha: '2026-02-10' });
    const otra = await cuenta.propietario.post(RUTA_NOTAS, nota({ referencia: 'Boleta 2' }));
    await cuenta.propietario.delete(`${RUTA_NOTAS}/${otra.cuerpo.id}`, { motivo: 'Duplicada' });

    const registrados = await eventos('bancos.movimiento_registrado');
    expect(registrados.find((e) => e.movimientoId === creada.cuerpo.id)).toMatchObject({
      cuentaBancariaId,
      tipo: 'credito',
      montoCentavos: 10000,
      conceptos: [{ conceptoId, claveDeSistema: null, actividadDeFlujo: expect.any(String), montoCentavos: 10000 }],
    });
    expect((await eventos('bancos.movimiento_corregido'))[0]).toMatchObject({
      movimientoId: creada.cuerpo.id,
      antes: { montoCentavos: 10000 },
      despues: { montoCentavos: 12000 },
    });
    expect((await eventos('bancos.movimiento_anulado'))[0]).toMatchObject({
      movimientoId: creada.cuerpo.id,
      forma: 'con_inverso',
      fecha: '2026-02-10',
      fechaOriginal: '2026-02-01',
      inversoId: expect.any(String),
    });
    expect((await eventos('bancos.movimiento_eliminado'))[0]).toMatchObject({
      movimientoId: otra.cuerpo.id,
      causa: 'eliminacion',
      motivo: 'Duplicada',
    });
  });

  it('un cheque publica su registro y su anulación sin inverso con la fecha de hoy', async () => {
    await cuenta.propietario.post(`/api/bancos/cuentas-bancarias/${cuentaBancariaId}/chequeras`, {
      serie: null,
      desde: 1,
      hasta: 5,
    });
    const siguiente = await cuenta.propietario.get(
      `/api/bancos/cuentas-bancarias/${cuentaBancariaId}/siguiente-cheque`,
    );
    const emitido = await cuenta.propietario.post(`/api/bancos/cheques/${siguiente.cuerpo.id}/emitir`, {
      fecha: '2026-02-05',
      monto: '40.00',
      beneficiario: 'Proveedor',
      noNegociable: true,
      conceptoId,
      referencia: null,
      observaciones: null,
    });

    await cuenta.propietario.post(`/api/bancos/cheques/${siguiente.cuerpo.id}/anular`, { motivo: 'Error' });

    const registrado = (await eventos('bancos.movimiento_registrado')).find(
      (e) => e.movimientoId === emitido.cuerpo.id,
    );
    expect(registrado).toMatchObject({
      tipo: 'cheque',
      montoCentavos: 4000,
      numero: expect.any(Number),
      chequeId: siguiente.cuerpo.id,
    });
    const anulado = (await eventos('bancos.movimiento_anulado')).find((e) => e.movimientoId === emitido.cuerpo.id);
    expect(anulado).toMatchObject({ forma: 'sin_inverso', inversoId: null, fechaOriginal: '2026-02-05' });
    expect(anulado!.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('una transferencia publica un solo evento al registrarse, otro al anularse y uno por nota al eliminarse', async () => {
    const destino = await crearCuentaBancaria(cuenta.propietario, 'Destino de eventos');
    const datos = { cuentaOrigenId: cuentaBancariaId, cuentaDestinoId: destino, fecha: '2026-02-01', monto: '30.00' };
    const anulada = await cuenta.propietario.post(RUTA_TRANSFERENCIAS, {
      ...datos,
      referencia: 'A',
      observaciones: null,
    });
    const borrada = await cuenta.propietario.post(RUTA_TRANSFERENCIAS, {
      ...datos,
      referencia: 'B',
      observaciones: null,
    });
    await cuenta.propietario.post(`${RUTA_TRANSFERENCIAS}/${anulada.cuerpo.id}/anular`, {
      motivo: 'Error',
      fecha: '2026-02-12',
    });
    await cuenta.propietario.delete(`${RUTA_TRANSFERENCIAS}/${borrada.cuerpo.id}`, { motivo: 'Duplicada' });

    const registradas = await eventos('bancos.transferencia_registrada');
    expect(registradas.find((e) => e.transferenciaId === anulada.cuerpo.id)).toMatchObject({
      montoCentavos: 3000,
      origen: { cuentaBancariaId, movimientoId: anulada.cuerpo.movimientoOrigenId },
      destino: { cuentaBancariaId: destino, movimientoId: anulada.cuerpo.movimientoDestinoId },
    });
    const notas = (await eventos('bancos.movimiento_registrado')).filter((e) => e.transferenciaId !== null);
    expect(notas).toEqual([]);
    expect((await eventos('bancos.transferencia_anulada'))[0]).toMatchObject({
      transferenciaId: anulada.cuerpo.id,
      forma: 'con_inverso',
      fecha: '2026-02-12',
      inversoOrigenId: expect.any(String),
      inversoDestinoId: expect.any(String),
    });
    const eliminados = (await eventos('bancos.movimiento_eliminado')).filter(
      (e) => e.transferenciaId === borrada.cuerpo.id,
    );
    expect(eliminados.map((e) => e.causa)).toEqual(['transferencia_eliminada', 'transferencia_eliminada']);
  });

  it('un movimiento reclasificado trae el concepto de antes y el de después', async () => {
    const creada = await cuenta.propietario.post(RUTA_NOTAS, nota({ tipo: 'debito', referencia: 'Recl' }));
    const otroConcepto = await cuenta.propietario.post('/api/bancos/conceptos', {
      nombre: 'Comisiones de eventos',
      aplicaA: 'debito',
      actividadDeFlujo: 'financiamiento',
      grupoDeFlujo: null,
      esCargoBancario: false,
      pideDatosDeIntereses: false,
      admiteFactura: false,
      activo: true,
    });

    await cuenta.propietario.post(`${RUTA_NOTAS}/reclasificar`, {
      movimientoIds: [creada.cuerpo.id],
      conceptoId: otroConcepto.cuerpo.id,
    });

    const reclasificado = (await eventos('bancos.movimiento_reclasificado')).find(
      (e) => e.movimientoId === creada.cuerpo.id,
    );
    expect(reclasificado).toMatchObject({
      conceptosAntes: [{ conceptoId }],
      conceptosDespues: [
        { conceptoId: otroConcepto.cuerpo.id, nombre: 'Comisiones de eventos', actividadDeFlujo: 'financiamiento' },
      ],
    });
  });
});
