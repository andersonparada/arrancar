/**
 * CXC-3: cobros solo con retenciones, cobro directo (sin caja ni banco, con segunda persona sobre el tope, rastro en la
 * auditoría y su reporte) y los permisos de cobrar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { hashDelCobroDirecto } from '../modulos/cuentas-por-cobrar/dominio/cobros/controles-del-directo.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { CONTRASENA_DE_PRUEBA, crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxcdirectos');
});

describe('cobro solo con retenciones', () => {
  it('descuenta la retención esperada del cargo, sin dinero, y la deja descontada una sola vez', async () => {
    const factura = await e.facturar('11200.00');
    const retencion = factura.retencion!;
    const respuesta = await e.cobrar({ forma: 'solo_retenciones', retenciones: [{ retencionId: retencion.id }] });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      monto: '0.00',
      medio: null,
      retenido: retencion.monto,
      movimientoId: null,
    });
    expect(respuesta.cuerpo.retenciones).toEqual([expect.objectContaining({ monto: retencion.monto })]);
    const esperado = (11200 - Number(retencion.monto)).toFixed(2);
    expect(await e.documento(factura.id)).toMatchObject({ saldo: esperado });
    const otra = await e.cobrar({ forma: 'solo_retenciones', retenciones: [{ retencionId: retencion.id }] });
    expect(otra.cuerpo.error.codigo).toBe('retencion_no_disponible');
    expect((await e.cobrar({ forma: 'solo_retenciones' })).cuerpo.error.codigo).toBe('cobro_sin_nada');
  });

  it('informa una retención nueva al cobrar y la aplica junto con el dinero', async () => {
    const factura = await e.facturar('1000.00');
    const respuesta = await e.cobrar({
      forma: 'deposito',
      medio: 'transferencia',
      monto: '900.00',
      cuentaBancariaId: e.cuentaBancariaId,
      aplicaciones: [{ cargoId: factura.id, monto: '900.00' }],
      retencionesNuevas: [{ cargoId: factura.id, regla: 'iva_otro_agente', base: '892.86', monto: '100.00' }],
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ aplicado: '900.00', retenido: '100.00' });
    expect(await e.documento(factura.id)).toMatchObject({ saldo: '0.00' });
  });

  it('lleva en la respuesta el aviso de Libro de ventas cuando la retención informada es indebida', async () => {
    const factura = await e.facturar('1000.00');
    const respuesta = await e.cobrar({
      forma: 'solo_retenciones',
      retencionesNuevas: [{ cargoId: factura.id, regla: 'iva_pequeno_contribuyente', base: '892.86', monto: '44.64' }],
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.avisos).toEqual([expect.stringContaining('Retención indebida')]);
  });
});

describe('cobro directo con Bancos activo y la caja apagada', () => {
  /** La autorización de una segunda persona (la emite VCJ-3b; aquí se siembra como el dueño de la base). */
  async function autorizar(montoCentavos: number, cargoId: string): Promise<string> {
    const empresaId = e.escenario.cuenta.empresaId;
    const [usuario] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
      e.escenario.cuenta.usuario,
    ]);
    const [caja] = await comoPropietario<{ id: string }>(
      "select id from cuentas_por_cobrar.cajas where empresa_id = $1 and clase = 'directa'",
      [empresaId],
    );
    const hash = hashDelCobroDirecto({
      ...{ clienteId: e.clienteId, montoCentavos, medio: 'efectivo', fecha: HOY },
      documentos: [{ cargoId, montoCentavos }],
    });
    const [fila] = await comoPropietario<{ id: string }>(
      `insert into cuentas_por_cobrar.autorizaciones_de_caja
         (empresa_id, caja_id, accion, hash_de_operacion, monto, solicitada_por, autorizada_por, autoaprobada, expira_en)
       values ($1, $2, 'cobro_directo_sobre_tope', $3, $4, $5, $5, true, now() + interval '2 minutes') returning id`,
      [empresaId, caja!.id, hash, (montoCentavos / 100).toFixed(2), usuario!.id],
    );
    return fila!.id;
  }

  it('solo admite efectivo y, sobre el tope (cero por omisión), pide la autorización de una segunda persona', async () => {
    const factura = await e.facturar('400.00');
    const aplicaciones = [{ cargoId: factura.id, monto: '400.00' }];
    const cuerpo = { forma: 'directo', medio: 'efectivo', monto: '400.00', aplicaciones };
    const cheque = await e.cobrar({ ...cuerpo, medio: 'cheque', referencia: '10', bancoDelCheque: 'Banrural' });
    expect(cheque.cuerpo.error.codigo).toBe('medio_de_cobro_no_admitido');
    expect((await e.cobrar(cuerpo)).cuerpo.error.codigo).toBe('cobro_directo_sin_segunda_persona');
    const autorizacionId = await autorizar(40000, factura.id);
    const cobro = await e.cobrar({ ...cuerpo, autorizacionId });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    expect(cobro.cuerpo).toMatchObject({
      forma: 'directo',
      medio: 'efectivo',
      movimientoId: null,
      saldoAFavor: '0.00',
    });
    expect(await e.documento(factura.id)).toMatchObject({ saldo: '0.00' });
    const otra = await e.facturar('400.00');
    const reusada = await e.cobrar({
      ...cuerpo,
      aplicaciones: [{ cargoId: otra.id, monto: '400.00' }],
      autorizacionId,
    });
    expect(reusada.cuerpo.error.codigo).toBe('cobro_directo_sin_segunda_persona');
    const [rastro] = await comoPropietario<{ accion: string }>(
      "select accion from core.auditoria where recurso = 'cuentas-por-cobrar.cobros' and accion = 'crear' and registro_id = $1",
      [cobro.cuerpo.id],
    );
    expect(rastro).toBeDefined();
    const ficha = await e.propietario.get(`${RUTA}/cobros/${cobro.cuerpo.id}`);
    expect(ficha.cuerpo.autorizacionDelTope).toEqual({ autorizadoPor: expect.any(String), autoaprobada: true });
    // Se autorizó ella misma: el reporte lo dice sin abrir el cobro, y lo suma aparte.
    const reporte = await e.propietario.get(`${RUTA}/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`);
    expect(reporte.cuerpo.cobros[0].autorizacion).toEqual(ficha.cuerpo.autorizacionDelTope);
    expect(reporte.cuerpo.control.cobrosAutoaprobados).toEqual({ cantidad: 1, total: '400.00' });
    // Un cobro anotado antes de que se guardara quién autorizó.
    await comoPropietario(
      "update core.auditoria set anterior = anterior - 'autorizacion' where accion = 'crear' and registro_id = $1",
      [cobro.cuerpo.id],
    );
    const vieja = await e.propietario.get(`${RUTA}/cobros/${cobro.cuerpo.id}`);
    expect(vieja.cuerpo.autorizacionDelTope).toEqual({ autorizadoPor: null, autoaprobada: false });
  });

  it('el reporte «Cobrado sin caja ni banco» suma lo cobrado y el efectivo por depositar', async () => {
    const reporte = await e.propietario.get(`${RUTA}/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`);
    expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
    expect(reporte.cuerpo).toMatchObject({
      valoresPorDepositar: '400.00',
      totalesPorMedio: expect.objectContaining({ efectivo: '400.00' }),
    });
    expect(reporte.cuerpo.cobros).toHaveLength(1);
    expect(reporte.cuerpo.cobros[0]).toMatchObject({ vendedores: [], clases: ['formal'] });
  });

  it('un recibo sin abonos vigentes dice su clase y la suma por clase', async () => {
    await comoPropietario(
      `update cuentas_por_cobrar.aplicaciones_de_cobros set vigente = false
        where cobro_id in (select id from cuentas_por_cobrar.cobros where forma = 'directo' and empresa_id = $1)`,
      [e.escenario.cuenta.empresaId],
    );
    const reporte = await e.propietario.get(`${RUTA}/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`);
    expect(reporte.cuerpo.cobros[0]).toMatchObject({ clases: ['formal'] });
    expect(reporte.cuerpo.totalesPorClase.formal).toMatchObject({ cobros: '400.00' });
  });

  it('el saldo de «Valores por depositar» es a la fecha de corte: sigue en el reporte de un período posterior', async () => {
    await comoPropietario("update cuentas_por_cobrar.cobros set fecha = fecha - 40 where forma = 'directo'", []);
    const reporte = await e.propietario.get(`${RUTA}/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`);
    expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
    expect(reporte.cuerpo).toMatchObject({ valoresPorDepositar: '400.00', efectivoYChequesDelPeriodo: '0.00' });
    expect(reporte.cuerpo.cobros).toHaveLength(0);
  });
});

describe('permisos', () => {
  it('cobrar directo exige su permiso propio, y cobrar y ver los suyos', async () => {
    const cuenta = e.escenario.cuenta;
    const sinDirecto = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Cajera',
      apellidos: 'Sin directo',
      permisos: ['cuentas-por-cobrar.cobros.crear', 'cuentas-por-cobrar.cobros.ver'],
    });
    const cuerpo = {
      clienteId: e.clienteId,
      forma: 'directo',
      medio: 'efectivo',
      monto: '10.00',
      anticipo: { naturaleza: 'bien' },
      claseDelSaldoAFavor: 'cobro',
    };
    expect((await sinDirecto.post(`${RUTA}/cobros`, cuerpo)).estado).toBe(403);
    const soloVer = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lectora',
      apellidos: 'De cobros',
      permisos: ['cuentas-por-cobrar.cobros.ver'],
    });
    expect((await soloVer.post(`${RUTA}/cobros`, cuerpo)).estado).toBe(403);
    expect((await soloVer.get(`${RUTA}/cobros`)).estado).toBe(200);
  });
});

describe('cobro directo desde «Cobrar»: autorización calculada por el servidor y reintento', () => {
  it('autoriza el cobro tal como se va a registrar y un reintento con la misma clave no crea otro recibo', async () => {
    const factura = await e.facturar('250.00');
    const cuerpo = {
      ...{ forma: 'directo', medio: 'efectivo', monto: '250.00', claveDeIdempotencia: crypto.randomUUID() },
      aplicaciones: [{ cargoId: factura.id, monto: '250.00' }],
    };
    expect((await e.cobrar(cuerpo)).cuerpo.error.codigo).toBe('cobro_directo_sin_segunda_persona');
    const caja = await e.propietario.get(`${RUTA}/autorizaciones/caja`);
    const cobroDirecto = {
      clienteId: e.clienteId,
      monto: '250.00',
      medio: 'efectivo',
      documentos: cuerpo.aplicaciones,
    };
    const autorizacion = await e.propietario.post(`${RUTA}/autorizaciones`, {
      ...{ cajaId: caja.cuerpo.cajaId, accion: 'cobro_directo_sobre_tope', cobroDirecto },
      ...{ usuario: e.escenario.cuenta.usuario, contrasena: CONTRASENA_DE_PRUEBA },
      // La huella y el monto del navegador se ignoran: los calcula el servidor.
      ...{ monto: '1.00', hashDeOperacion: 'a'.repeat(64) },
    });
    expect(autorizacion.estado, JSON.stringify(autorizacion.cuerpo)).toBe(201);
    const autorizacionId = autorizacion.cuerpo.autorizacionId;
    const cobro = await e.cobrar({ ...cuerpo, autorizacionId });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    const reintento = await e.cobrar({ ...cuerpo, autorizacionId });
    expect(reintento.cuerpo.id).toBe(cobro.cuerpo.id);
    const otroContenido = await e.cobrar({ ...cuerpo, referencia: 'Otra' });
    expect(otroContenido.cuerpo.error.codigo).toBe('clave_de_idempotencia_reutilizada');
    const filas = await comoPropietario('select id from cuentas_por_cobrar.cobros where clave_de_idempotencia = $1', [
      cuerpo.claveDeIdempotencia,
    ]);
    expect(filas).toHaveLength(1);
  });

  it('una autorización pedida con la huella y el monto del navegador no sirve para «Cobrar»', async () => {
    const factura = await e.facturar('40000.00');
    const aplicaciones = [{ cargoId: factura.id, monto: '40000.00' }];
    const caja = await e.propietario.get(`${RUTA}/autorizaciones/caja`);
    const hashDeOperacion = hashDelCobroDirecto({
      ...{ clienteId: e.clienteId, montoCentavos: 4_000_000, medio: 'efectivo', fecha: HOY },
      documentos: [{ cargoId: factura.id, montoCentavos: 4_000_000 }],
    });
    const autorizacion = await e.propietario.post(`${RUTA}/autorizaciones`, {
      ...{ cajaId: caja.cuerpo.cajaId, accion: 'cobro_directo_sobre_tope', monto: '1.00', hashDeOperacion },
      ...{ usuario: e.escenario.cuenta.usuario, contrasena: CONTRASENA_DE_PRUEBA },
    });
    expect(autorizacion.estado, JSON.stringify(autorizacion.cuerpo)).toBe(201);
    const cobro = await e.cobrar({
      ...{ forma: 'directo', medio: 'efectivo', monto: '40000.00', aplicaciones },
      autorizacionId: autorizacion.cuerpo.autorizacionId,
    });
    expect(cobro.cuerpo.error?.codigo).toBe('cobro_directo_sin_segunda_persona');
    expect(await e.documento(factura.id)).toMatchObject({ saldo: '40000.00' });
  });
});
