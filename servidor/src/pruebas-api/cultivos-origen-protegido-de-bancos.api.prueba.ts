/**
 * CT-ORI: qué se puede hacer en Bancos con un movimiento que tiene costo asignado, con Cultivos activo y apagado. La
 * referencia, la conciliación y el tercero (CT-TER-B) pasan; marcar, ligar como pago sustituto, corregir lo demás y anular se rechazan.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/bancos.contratos.js';
import { interpretarErrorDePostgres } from '../modulos/core/compartido/infraestructura/errores-de-postgres.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { propietarioDe } from './soporte/escenario-de-asignaciones.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { auditoriaDe } from './soporte/ordenes-de-bancos.js';
import { nuevoOrigen } from './soporte/ordenes-de-cheque-de-apertura.js';
import {
  armarOrigenDeBancos,
  fotoDelMovimiento,
  type EscenarioDeOrigenDeBancos,
} from './soporte/origen-protegido-de-bancos.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const entorno = usarEntornoApi();
let s: EscenarioDeOrigenDeBancos;
let aprobador: ClienteApi;
let marcasDeFebrero = '';
let siguienteCheque = 1;

const propietario = () => propietarioDe(s.e);
const nota = (movimientoId: string) => `/api/bancos/notas/${movimientoId}`;
const cuerpoDeNota = (cambios: Record<string, unknown> = {}) => ({
  ...{ tipo: 'debito', fecha: '2026-02-10', monto: '300.00', referencia: 'Flete', beneficiario: 'Transportista' },
  ...{ observaciones: null, cuentaBancariaId: s.e.cuentaBancariaId, conceptoId: s.e.conceptoBancarioId },
  ...cambios,
});

beforeAll(async () => {
  s = await armarOrigenDeBancos(entorno, 'origendebancos');
  aprobador = await crearUsuarioConPermisos(entorno, s.e.siembras.cuenta, {
    nombres: 'Aprueba',
    apellidos: 'Origen protegido',
    permisos: ['bancos.solicitudes.ver', 'bancos.solicitudes.aprobar'],
  });
  const iniciada = await propietario().post('/api/bancos/conciliaciones', {
    ...{ cuentaBancariaId: s.e.cuentaBancariaId, anio: 2026, mes: 2 },
  });
  expect(iniciada.estado, JSON.stringify(iniciada.cuerpo)).toBe(201);
  marcasDeFebrero = `/api/bancos/conciliaciones/${iniciada.cuerpo.id}/marcas`;
});

/** Una nota pedida y aprobada, que todavía no tiene la referencia del banco. */
async function notaAprobada(beneficiario: string) {
  const empresaId = s.e.siembras.cuenta.empresaId;
  const encendidas = { ...SIN_APROBACIONES, notas_de_debito: true, niveles: NIVELES_DE_PRUEBA };
  await s.dejarCultivos(true);
  await fijarAprobaciones(entorno, empresaId, encendidas);
  const pedida = await propietario().post('/api/bancos/solicitudes', {
    ...cuerpoDeNota({ referencia: null, beneficiario }),
    tipo: 'nota_de_debito',
  });
  expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
  const aprobada = await aprobador.post(`/api/bancos/solicitudes/${pedida.cuerpo.id}/aprobar`);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  await fijarAprobaciones(entorno, empresaId, SIN_APROBACIONES);
  return { solicitudId: pedida.cuerpo.id as string, movimientoId: aprobada.cuerpo.movimientoId as string };
}

async function chequeImpreso() {
  const lista = await propietario().get(`/api/bancos/chequeras/${s.chequeraId}/cheques`);
  const idDe = (numero: number) => lista.cuerpo.find((c: { numero: number }) => c.numero === numero).id as string;
  const [chequeId, destinoId] = [idDe(siguienteCheque), idDe(siguienteCheque + 1)];
  siguienteCheque += 2;
  const emitido = await propietario().post(`/api/bancos/cheques/${chequeId}/emitir`, {
    ...{ fecha: '2026-02-01', monto: '10.00', beneficiario: 'Juan Pérez', noNegociable: true },
    ...{ conceptoId: s.e.conceptoBancarioId, referencia: null, observaciones: null },
  });
  expect(emitido.estado, JSON.stringify(emitido.cuerpo)).toBe(200);
  expect((await propietario().post('/api/bancos/cheques/impresiones', { ids: [chequeId] })).estado).toBe(200);
  return { chequeId, destinoId, movimientoId: emitido.cuerpo.id as string };
}

async function ligarComoPagoSustituto(movimientoId: string) {
  const orden = { origen: nuevoOrigen(), movimientoId, montoEsperadoCentavos: 30000 };
  try {
    await mediador.enviar(s.operador, 'bancos.ligar_pago_sustituto_de_apertura', orden);
  } catch (error) {
    return interpretarErrorDePostgres(error) ?? (error as Error & { codigo?: string });
  }
  return null;
}

describe.each([
  { estado: 'activo', activo: true, mensaje: 'El movimiento tiene costos asignados en Cultivos' },
  { estado: 'apagado', activo: false, mensaje: 'Este movimiento tiene un costo asignado a un cultivo' },
])('un movimiento con costo asignado y Cultivos $estado', ({ activo, mensaje }) => {
  it('recibe la referencia del banco de su nota aprobada, y se la puede cambiar', async () => {
    const { solicitudId, movimientoId } = await notaAprobada(`Banca ${activo}`);
    await s.asignar(movimientoId, activo);

    for (const referencia of ['BANCA-001', 'BANCA-002']) {
      const respuesta = await propietario().post(`/api/bancos/solicitudes/${solicitudId}/referencia`, { referencia });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    }
    const [fila] = await comoPropietario('select referencia from bancos.movimientos where id = $1', [movimientoId]);
    expect(fila).toEqual({ referencia: 'BANCA-002' });
  });

  it('su cheque impreso se pasa a otro formulario', async () => {
    await s.dejarCultivos(true);
    const { chequeId, destinoId, movimientoId } = await chequeImpreso();
    await s.asignar(movimientoId, activo);

    const respuesta = await propietario().post(`/api/bancos/cheques/${chequeId}/cambiar-formulario`, {
      ...{ chequeDestinoId: destinoId, motivo: 'Se arrugó', enCustodia: true, papelConservado: true },
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.destino).toMatchObject({ movimientoId });
  });

  it('se concilia y se quita de la conciliación', async () => {
    const movimientoId = await s.notaAsignada(activo);

    for (const movimientoIds of [[movimientoId], []]) {
      const respuesta = await propietario().put(marcasDeFebrero, { movimientoIds });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    }
  });

  it('se le indica y se le quita de quién es, sin tocar su costo (CT-TER-B)', async () => {
    const movimientoId = await s.notaAsignada(activo);

    for (const terceroId of [s.e.documentos.terceroId, null]) {
      const respuesta = await propietario().post('/api/bancos/notas/asignar-tercero', {
        asignaciones: [{ movimientoId, terceroId }],
      });

      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
      expect(respuesta.cuerpo).toEqual({ asignados: 1, sinCambio: 0 });
      const [fila] = await comoPropietario('select tercero_id from bancos.movimientos where id = $1', [movimientoId]);
      expect(fila).toEqual({ tercero_id: terceroId });
    }
  });

  it('no se marca para Cuentas por pagar ni se liga como pago sustituto', async () => {
    const movimientoId = await s.notaAsignada(activo);
    const antes = await fotoDelMovimiento(s, movimientoId);

    const marcado = await propietario().post(`${nota(movimientoId)}/marcar`, {});
    const ligado = await ligarComoPagoSustituto(movimientoId);

    expect(marcado.estado, JSON.stringify(marcado.cuerpo)).toBe(422);
    expect(marcado.cuerpo.error.codigo).toBe('movimiento_con_asignaciones');
    expect(marcado.cuerpo.error.mensaje).toContain(mensaje);
    expect(ligado).toMatchObject({ codigo: 'movimiento_con_asignaciones' });
    expect(ligado?.message).toContain(mensaje);
    expect(await fotoDelMovimiento(s, movimientoId)).toEqual(antes);
  });

  it('no se corrige su monto, fecha o concepto, ni se anula', async () => {
    const movimientoId = await s.notaAsignada(activo);
    const concepto = await propietario().post('/api/bancos/conceptos', {
      ...{ nombre: `Otro gasto ${activo}`, aplicaA: 'ambos', actividadDeFlujo: 'operacion', grupoDeFlujo: null },
      ...{ esCargoBancario: false, pideDatosDeIntereses: false, admiteFactura: false, activo: true },
    });
    const antes = await fotoDelMovimiento(s, movimientoId);

    const respuestas = [];
    for (const cambios of [{ monto: '350.00' }, { fecha: '2026-02-12' }, { conceptoId: concepto.cuerpo.id }]) {
      respuestas.push(await propietario().put(nota(movimientoId), cuerpoDeNota(cambios)));
    }
    const anulacion = { motivo: 'Error', fecha: '2026-02-11' };
    respuestas.push(await propietario().post(`${nota(movimientoId)}/anular`, anulacion));

    for (const respuesta of respuestas) {
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
      expect(respuesta.cuerpo.error.codigo).toBe('movimiento_con_asignaciones');
    }
    expect(await fotoDelMovimiento(s, movimientoId)).toEqual(antes);
  });

  it(activo ? 'no se corrige ni solo la referencia' : 'se le corrige solo la referencia, con auditoría', async () => {
    const movimientoId = await s.notaAsignada(activo);
    const antes = await fotoDelMovimiento(s, movimientoId);

    const respuesta = await propietario().put(nota(movimientoId), cuerpoDeNota({ referencia: 'Otra' }));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(activo ? 422 : 200);
    if (activo) expect(await fotoDelMovimiento(s, movimientoId)).toEqual(antes);
    else expect(await auditoriaDe(movimientoId)).toEqual([expect.objectContaining({ accion: 'corregir' })]);
  });
});
