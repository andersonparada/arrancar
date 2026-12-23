/**
 * CXC-3: lo que Bancos no puede cambiar de la nota de un cobro vigente (aviso `bancos.movimiento_por_cambiar`) y el
 * reporte «Anticipos con servicio vencido sin factura» (§24.10-F3).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { conceptoGeneral, saldoDe } from './soporte/escenarios-de-bancos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobrosavisosban');
});

async function cobroConDeposito(monto = '1000.00') {
  const factura = await e.facturar(monto);
  const cobro = await e.cobrar({
    forma: 'deposito',
    medio: 'transferencia',
    monto,
    cuentaBancariaId: e.cuentaBancariaId,
    aplicaciones: [{ cargoId: factura.id, monto }],
  });
  expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
  return { factura, cobro: cobro.cuerpo, nota: `/api/bancos/notas/${cobro.cuerpo.movimientoId as string}` };
}

describe('la nota de un cobro vigente no cambia en Bancos', () => {
  it('corregir, eliminar y anular se rechazan y el cobro, el saldo del banco y la factura quedan igual', async () => {
    const { factura, cobro, nota } = await cobroConDeposito();
    expect((await e.propietario.get(nota)).cuerpo).toMatchObject({
      puedeAnular: false,
      ligas: [{ modulo: 'cuentas-por-cobrar', clase: 'origen', situacion: 'vigente', documentos: [] }],
    });
    const saldoAntes = await saldoDe(e.propietario, e.cuentaBancariaId);
    const conceptoId = await conceptoGeneral(e.propietario);
    const datos = {
      cuentaBancariaId: e.cuentaBancariaId,
      tipo: 'credito',
      fecha: HOY,
      monto: '100.00',
      referencia: 'Cambiada',
      beneficiario: 'Distribuidora Quiroa',
      observaciones: null,
      conceptoId,
    };

    const corregida = await e.propietario.put(nota, datos);
    const eliminada = await e.propietario.delete(nota, { motivo: 'Se pidió por error' });
    const anulada = await e.propietario.post(`${nota}/anular`, { motivo: 'Se pidió por error' });

    for (const respuesta of [corregida, eliminada, anulada]) {
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
      expect(respuesta.cuerpo.error.codigo).toBe('movimiento_de_un_cobro');
    }
    expect((await e.propietario.get(`${RUTA}/cobros/${cobro.id}`)).cuerpo).toMatchObject({ estado: 'vigente' });
    expect(await e.documento(factura.id)).toMatchObject({ saldo: '0.00' });
    expect(await saldoDe(e.propietario, e.cuentaBancariaId)).toBe(saldoAntes);
  });

  it('una nota ligada también queda protegida: se rechaza desmarcarla o reclasificarla', async () => {
    const movimientoId = await e.notaMarcada('300.00');
    const factura = await e.facturar('300.00');
    const cobro = await e.cobrar({
      forma: 'nota_ligada',
      medio: 'transferencia',
      movimientoId,
      aplicaciones: [{ cargoId: factura.id, monto: '300.00' }],
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);

    const eliminada = await e.propietario.delete(`/api/bancos/notas/${movimientoId}`, { motivo: 'Por error' });

    expect(eliminada.estado).toBe(422);
    expect(eliminada.cuerpo.error.codigo).toBe('movimiento_de_un_cobro');
    const nota = (await e.propietario.get(`/api/bancos/notas/${movimientoId}`)).cuerpo;
    expect(nota).toMatchObject({
      puedeAnular: false,
      puedeCorregir: false,
      puedeDesmarcar: false,
      puedeEliminar: false,
      puedeReclasificar: false,
      ligas: [
        {
          modulo: 'cuentas-por-cobrar',
          clase: 'cobros',
          situacion: 'vigente',
          documentos: [{ id: cobro.cuerpo.id, numero: cobro.cuerpo.numeroImpreso }],
        },
      ],
    });
    const lista = (await e.propietario.get('/api/bancos/notas')).cuerpo as Array<{ id: string }>;
    expect(lista.find((n) => n.id === movimientoId)).toMatchObject({ puedeEliminar: false, puedeReclasificar: false });
    const [fila] = await comoPropietario<{ estado: string }>(
      'select estado from cuentas_por_cobrar.cobros where id = $1',
      [cobro.cuerpo.id],
    );
    expect(fila?.estado).toBe('vigente');

    const anulacion = await e.propietario.post(`${RUTA}/cobros/${cobro.cuerpo.id as string}/anular`, {
      motivo: 'Mal registrado',
    });
    expect(anulacion.estado, JSON.stringify(anulacion.cuerpo)).toBe(200);
    expect((await e.propietario.get(`/api/bancos/notas/${movimientoId}`)).cuerpo).toMatchObject({
      puedeAnular: true,
      puedeCorregir: true,
      puedeEliminar: false,
      ligas: [{ modulo: 'cuentas-por-cobrar', situacion: 'anulada', documentos: [] }],
    });
  });
});

describe('reporte de anticipos de servicio vencidos', () => {
  const RUTA_REPORTE = `${RUTA}/reportes/anticipos-de-servicio-vencidos`;

  async function anticipo(fechaPactada: string, naturaleza = 'servicio') {
    const respuesta = await e.cobrar({
      forma: 'deposito',
      medio: 'transferencia',
      monto: '250.00',
      cuentaBancariaId: e.cuentaBancariaId,
      anticipo: { naturaleza, fechaPactadaDePrestacion: fechaPactada },
      claseDelSaldoAFavor: 'cobro',
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    return respuesta.cuerpo.id as string;
  }

  it('lista solo los de servicio con fecha pactada pasada y saldo a favor', async () => {
    const vencido = await anticipo(haceDias(10));
    const futuro = await anticipo('2099-01-01');
    const deBien = await anticipo(haceDias(10), 'bien');

    const reporte = await e.propietario.get(RUTA_REPORTE);

    expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
    const ids = reporte.cuerpo.cobros.map((c: { id: string }) => c.id);
    expect(ids).toContain(vencido);
    expect(ids).not.toContain(futuro);
    expect(ids).not.toContain(deBien);
    expect(reporte.cuerpo.hoy).toBe(HOY);
    expect(Number(reporte.cuerpo.totalSinFacturar)).toBeGreaterThanOrEqual(250);
  });

  it('sin el permiso de reportes de cartera no se ve', async () => {
    const lector = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Lector',
      apellidos: 'Cobros',
      permisos: ['cuentas-por-cobrar.cobros.ver'],
    });
    expect((await lector.get(RUTA_REPORTE)).estado).toBe(403);
  });
});
