/**
 * VCJ-15: interés por mora. Apagado de fábrica y sin cambiar nada; al encenderlo, pacto firmado con tope de tasa,
 * cálculo, reserva en el recibo, cobro con documento (que no genera interés) y condonación.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { archivoDeInstalacion } from '../modulos/core/configuracion/infraestructura/archivo-de-instalacion.js';
import { interesDeUnTramo } from '../modulos/cuentas-por-cobrar/dominio/intereses/calculo-de-interes.js';
import { VERSION_DEL_AVISO } from '../modulos/cuentas-por-cobrar/dominio/intereses/aviso.js';
import { diasEntre, sumarDias } from '../modulos/cuentas-por-cobrar/dominio/intereses/fechas.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';

const RUTA = `${RUTA_DE_CARTERA}/intereses`;
const REFERENCIA: Record<string, unknown> = {
  'cuentas-por-cobrar.intereses.promedio_de_referencia': 13.05,
  'cuentas-por-cobrar.intereses.fuente_de_referencia': 'Banco de Guatemala',
  'cuentas-por-cobrar.intereses.fecha_de_referencia': '2026-11-30',
};

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;
let vieja: { id: string };

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'interesespormora');
  vieja = await e.facturar('10000.00', { fechaEmision: sumarDias(HOY, -90) });
});

const calculo = async () => (await e.propietario.get(`${RUTA}/clientes/${e.clienteId}`)).cuerpo;

async function subirPacto(): Promise<string> {
  const subido = await e.propietario.subirImagen('POST', `${RUTA}/pactos/archivos`, await crearImagenPng(80, 60));
  expect(subido.estado, JSON.stringify(subido.cuerpo)).toBe(201);
  return subido.cuerpo.archivoId as string;
}

const pacto = (archivoId: string, cambios: Record<string, unknown> = {}) => ({
  ...{ clienteId: e.clienteId, archivoId, tasaAnual: 18, desde: sumarDias(HOY, -120) },
  ...{ usoDelCliente: 'reventa', justificacionDelUso: 'Revende abarrotes', entregoCopia: true },
  motivoDeLaTasa: 'Costo del dinero',
  ...cambios,
});

const encender = () =>
  e.propietario.post(`${RUTA}/encender`, { motivo: 'Lo pide el dueño', versionDelAviso: VERSION_DEL_AVISO });

const pendienteDe = async (cargoId: string): Promise<string> =>
  (await calculo()).cargos.find((cargo: { cargoId: string }) => cargo.cargoId === cargoId).pendiente;

const reservaDe = async (cobroId: string) => (await e.propietario.get(`${RUTA}/recibos/${cobroId}`)).cuerpo;
/** Los recibos que se vuelven a imprimir más adelante: sin mora y con la reserva de su momento. */
let sinMora: string;
let conReserva: { id: string; reserva: { monto: string; texto: string } };

describe('apagado de fábrica', () => {
  it('no calcula, no reserva, no admite pactos ni se anuncia en la sesión', async () => {
    expect((await e.propietario.get(RUTA)).cuerpo).toMatchObject({ encendido: false, referencia: null });
    expect(await calculo()).toMatchObject({ encendido: false, cargos: [], pendiente: '0.00', documentos: [] });
    const sesion = await e.propietario.get('/api/sesion');
    expect(sesion.cuerpo.configuracion).not.toHaveProperty(['cuentas-por-cobrar.funciones.intereses']);
    const sinPacto = await e.propietario.post(`${RUTA}/pactos`, pacto(e.clienteId));
    expect(sinPacto.cuerpo.error.codigo).toBe('intereses_apagados');
    const cobro = await e.cobrar({
      ...{ forma: 'deposito', medio: 'transferencia', monto: '1000.00', cuentaBancariaId: e.cuentaBancariaId },
      aplicaciones: [{ cargoId: vieja.id, monto: '1000.00' }],
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    sinMora = cobro.cuerpo.id;
    expect(await reservaDe(sinMora)).toEqual({ monto: null, texto: null });
  });

  it('no se enciende sin la tasa de referencia ni sin aceptar el aviso vigente', async () => {
    expect((await encender()).cuerpo.error.codigo).toBe('falta_la_tasa_de_referencia');
    vi.spyOn(archivoDeInstalacion, 'valor').mockImplementation((clave) => REFERENCIA[clave]);
    const sinAviso = await e.propietario.post(`${RUTA}/encender`, { motivo: 'Lo pide él', versionDelAviso: 'vieja' });
    expect(sinAviso.cuerpo.error.codigo).toBe('aviso_de_intereses_sin_aceptar');
  });
});

describe('encendido', () => {
  it('propone el interés legal, anuncia la función y encenderlo no cobra a nadie', async () => {
    const encendido = await encender();
    expect(encendido.estado, JSON.stringify(encendido.cuerpo)).toBe(200);
    expect(encendido.cuerpo).toMatchObject({ encendido: true, referencia: { maxima: 26.1, propuesta: 11.05 } });
    const sesion = await e.propietario.get('/api/sesion');
    expect(sesion.cuerpo.configuracion['cuentas-por-cobrar.funciones.intereses']).toBe(true);
    expect((await calculo()).cargos).toEqual([]);
  });

  it('bloquea la tasa sobre el doble, pide motivo sobre el promedio y registra el pacto', async () => {
    const archivoId = await subirPacto();
    const alta = (cambios: Record<string, unknown>) => e.propietario.post(`${RUTA}/pactos`, pacto(archivoId, cambios));
    expect((await alta({ tasaAnual: 36 })).cuerpo.error.codigo).toBe('tasa_de_mora_bloqueada');
    expect((await alta({ motivoDeLaTasa: null })).cuerpo.error.codigo).toBe('falta_el_motivo_de_la_tasa');
    expect((await alta({})).estado).toBe(201);
    expect((await e.propietario.get(`${RUTA}/pactos`)).cuerpo).toEqual([
      expect.objectContaining({ tasaAnual: 18, diasDeGracia: 0, hasta: null }),
    ]);
  });

  it('calcula sobre el capital que falta desde el vencimiento y lo reserva en el recibo', async () => {
    const [cargo] = (await calculo()).cargos;
    const dias = diasEntre(cargo.vencimiento, HOY);
    // El abono de hoy baja el capital desde mañana: todo lo corrido es sobre los Q10,000 menos lo ya abonado antes.
    expect(cargo).toMatchObject({ cargoId: vieja.id, capitalPendiente: '9000.00', dias, documentado: '0.00' });
    expect(Number(cargo.pendiente)).toBeGreaterThan(0);
    const cobro = await e.cobrar({
      ...{ forma: 'deposito', medio: 'transferencia', monto: '500.00', cuentaBancariaId: e.cuentaBancariaId },
      aplicaciones: [{ cargoId: vieja.id, monto: '500.00' }],
    });
    const reserva = (await e.propietario.get(`${RUTA}/recibos/${cobro.cuerpo.id}`)).cuerpo;
    expect(reserva.texto).toContain('no incluye los intereses por mora pendientes de Q');
    expect(reserva.monto).toBe((await calculo()).cargos[0].pendiente);
    conReserva = { id: cobro.cuerpo.id, reserva };
    // Cobrado con la mora apagada: encenderla después no le agrega la reserva.
    expect(await reservaDe(sinMora)).toEqual({ monto: null, texto: null });
  });

  it('cobra el interés con un documento que no genera interés y condona lo demás', async () => {
    const [antes] = (await calculo()).cargos;
    const mitad = (Math.round(Number(antes.pendiente) * 50) / 100).toFixed(2);
    const papel = await e.facturar(mitad);
    const lineas = (importe: string) => ({
      ...{ clienteId: e.clienteId, documentoId: papel.id },
      lineas: [{ cargoId: vieja.id, importe }],
    });
    const demas = await e.propietario.post(`${RUTA}/documentar`, lineas('999999.00'));
    expect(demas.cuerpo.error.codigo).toBe('interes_excede_lo_pendiente');
    const enCero = await e.propietario.post(`${RUTA}/documentar`, lineas('0.00'));
    expect(enCero.cuerpo.error.codigo).toBe('importe_de_interes_invalido');
    const condonarCero = { clienteId: e.clienteId, cargoId: vieja.id, importe: '0.00', motivo: 'Sin importe' };
    const condonado = await e.propietario.post(`${RUTA}/condonar`, condonarCero);
    expect(JSON.stringify(condonado.cuerpo.error)).toContain('mayor que cero');
    expect((await e.propietario.post(`${RUTA}/documentar`, lineas(mitad))).estado).toBe(204);
    const despues = await calculo();
    expect(despues.cargos).toHaveLength(1);
    expect(despues.documentosDeInteres).toEqual([papel.id]);
    expect(despues.cargos[0]).toMatchObject({ documentado: mitad });
    expect(despues.documentos.map((d: { id: string }) => d.id)).not.toContain(papel.id);
    const otraVez = await e.propietario.post(`${RUTA}/documentar`, lineas(mitad));
    expect(otraVez.cuerpo.error.codigo).toBe('documento_de_interes_invalido');

    const resto = despues.cargos[0].pendiente;
    const condonar = { clienteId: e.clienteId, cargoId: vieja.id, importe: resto, motivo: 'Buen cliente' };
    expect((await e.propietario.post(`${RUTA}/condonar`, condonar)).estado).toBe(204);
    expect((await calculo()).pendiente).toBe('0.00');
    expect(await reservaDe(conReserva.id)).toEqual(conReserva.reserva);
    const rastros = await comoPropietario<{ accion: string }>(
      "select accion from core.auditoria where recurso = 'cuentas-por-cobrar.intereses-liquidados' order by accion",
      [],
    );
    expect(rastros.map((r) => r.accion)).toEqual(['ajustar', 'confirmar']);
  });

  it('da el reporte de lo corrido sin documentar y su Excel', async () => {
    const reporte = await e.propietario.get(`${RUTA}/corridos?hasta=${sumarDias(HOY, 30)}`);
    expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
    const [cargo] = reporte.cuerpo.cargos;
    expect(Number(cargo.interes)).toBeGreaterThanOrEqual(interesDeUnTramo(850_000, 18, 30) / 100);
    expect((await e.propietario.get(`${RUTA}/corridos/exportar`)).estado).toBe(200);
  });

  it('no deja verlo ni cambiarlo sin su permiso', async () => {
    const otro = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Sofía',
      apellidos: 'Cobradora',
      permisos: ['cuentas-por-cobrar.cobros.ver'],
    });
    expect((await otro.get(RUTA)).estado).toBe(403);
    expect((await otro.post(`${RUTA}/apagar`, { motivo: 'porque sí' })).estado).toBe(403);
    expect((await otro.get(`${RUTA}/recibos/${vieja.id}`)).estado).toBe(200);
    const ajeno = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Pedro',
      apellidos: 'Bodeguero',
      permisos: ['cuentas-por-cobrar.documentos.ver'],
    });
    expect((await ajeno.get(`${RUTA}/recibos/${vieja.id}`)).estado).toBe(403);
  });

  it('reserva con lo retenido ya descontado: lo que nunca fue saldo pendiente no genera interés', async () => {
    const otra = await e.facturar('10000.00', { fechaEmision: sumarDias(HOY, -90) });
    // El cliente es agente de retención: la factura ya trae la retención esperada y el cobro la descuenta.
    const cobro = await e.cobrar({
      ...{ forma: 'deposito', medio: 'transferencia', monto: '5000.00', cuentaBancariaId: e.cuentaBancariaId },
      aplicaciones: [{ cargoId: otra.id, monto: '5000.00' }],
      retenciones: [{ retencionId: otra.retencion!.id }],
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    const pendiente = await pendienteDe(otra.id);
    expect(Number(pendiente)).toBeGreaterThan(0);
    expect((await reservaDe(cobro.cuerpo.id)).monto).toBe(pendiente);
  });

  it('no reserva el documento de interés que el mismo cobro deja en cero con retención y diferencia', async () => {
    const otra = await e.facturar('10000.00', { fechaEmision: sumarDias(HOY, -90) });
    const papel = await e.facturar('100.00');
    const documentado = await e.propietario.post(`${RUTA}/documentar`, {
      ...{ clienteId: e.clienteId, documentoId: papel.id },
      lineas: [{ cargoId: otra.id, importe: '100.00' }],
    });
    expect(documentado.estado, JSON.stringify(documentado.cuerpo)).toBe(204);
    const cobro = await e.cobrar({
      ...{ forma: 'deposito', medio: 'transferencia', monto: '589.50', cuentaBancariaId: e.cuentaBancariaId },
      aplicaciones: [
        { cargoId: otra.id, monto: '500.00' },
        { cargoId: papel.id, monto: '89.50' },
      ],
      retencionesNuevas: [{ cargoId: papel.id, regla: 'iva_otro_agente', base: '89.29', monto: '10.00' }],
      diferenciasMenores: [{ cargoId: papel.id, monto: '0.50' }],
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    expect((await e.documento(papel.id)).saldo).toBe('0.00');
    expect((await reservaDe(cobro.cuerpo.id)).monto).toBe(await pendienteDe(otra.id));
  });

  it('al apagarlo deja de calcular y lo cobrado sigue en la cartera', async () => {
    const apagado = await e.propietario.post(`${RUTA}/apagar`, { motivo: 'Ya no se cobrará' });
    expect(apagado.cuerpo).toMatchObject({ encendido: false });
    expect(await calculo()).toMatchObject({ encendido: false, cargos: [] });
    // El recibo entregado no se reescribe: ni al apagar la mora ni escribiendo encima desde otra transacción.
    await comoPropietario('update cuentas_por_cobrar.cobros set texto_de_reserva = null where id = $1', [
      conReserva.id,
    ]);
    expect(await reservaDe(conReserva.id)).toEqual(conReserva.reserva);
  });
});
