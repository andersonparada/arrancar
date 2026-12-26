import { beforeAll, describe, expect, it } from 'vitest';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import {
  afiliadoConSueldoMensual,
  eventosDelRegistro,
  inscribirEnElIgss,
  MES,
  PERMISOS_DE_DECLARACIONES,
  planillaDeMarzo,
  RUTA_DE_DECLARACIONES,
} from './planilla-declaraciones.soporte.js';

/** La cuota mínima del IGSS (PL-IGSS-MIN): el estimado, la boleta del portal y su ajuste. */
const entorno = usarEntornoApi();
let declarante: ClienteApi;
let cuentaBancariaId: string;
let declaracionId: string;
let total: string;
let ajuste: string;

const centavos = (texto: string) => Math.round(Number(texto) * 100);
const sumados = (a: string, b: string) => ((centavos(a) + centavos(b)) / 100).toFixed(2);
const ruta = (accion = '') => `${RUTA_DE_DECLARACIONES}/${declaracionId}${accion}`;

beforeAll(async () => {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Cuota minima',
    usuario: 'propietariocuotaminima',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await inscribirEnElIgss(cuenta);
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De cuota minima',
    permisos: [...PERMISOS_DE_DECLARACIONES, 'planilla.planillas.aprobar'],
  });
  declarante = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Declarante',
    apellidos: 'De cuota minima',
    permisos: [
      ...PERMISOS_DE_DECLARACIONES,
      'planilla.declaraciones.ver',
      'planilla.declaraciones.preparar',
      'planilla.declaraciones.presentar',
      'planilla.declaraciones.pagar',
      'planilla.declaraciones.anular',
    ],
  });
  const escenario = await afiliadoConSueldoMensual(cuenta, { n: 3, numeroDeAfiliacion: '777001', salario: '2000' });
  await planillaDeMarzo(cuenta, { escenario, aprobador });
  cuentaBancariaId = (await cuentaConChequera(cuenta.propietario, 'Cuota mínima', '50000.00')).cuentaBancariaId;
});

describe('la cuota mínima del IGSS', () => {
  it('al preparar estima a quien gana menos que la base y congela el detalle', async () => {
    const preparada = await declarante.post(RUTA_DE_DECLARACIONES, { mes: MES });

    expect(preparada.estado, JSON.stringify(preparada.cuerpo)).toBe(201);
    declaracionId = preparada.cuerpo.id;
    total = preparada.cuerpo.total;
    ajuste = preparada.cuerpo.ajusteEstimado;
    expect(centavos(ajuste)).toBeGreaterThan(0);
    const detalle = await declarante.get(ruta('/cuota-minima'));
    expect(detalle.estado, JSON.stringify(detalle.cuerpo)).toBe(200);
    expect(detalle.cuerpo).toMatchObject({ completo: true, ajuste });
    expect(detalle.cuerpo.personas).toEqual([
      expect.objectContaining({ calculado: true, salario: '2000.00', diasDeRelacion: 31, ajuste }),
    ]);
  });

  it('no se presenta sin la boleta ni con una menor que las cuotas', async () => {
    const sinBoleta = await declarante.post(ruta('/presentada'), { numeroDePlanillaIgss: 'PL-MIN-1' });
    const menor = await declarante.post(ruta('/presentada'), {
      numeroDePlanillaIgss: 'PL-MIN-1',
      totalDeLaBoleta: '1.00',
    });

    expect(sinBoleta.estado).toBe(400);
    expect(menor.cuerpo.error.codigo).toBe('boleta_menor_que_las_cuotas');
  });

  it('presentada, asienta el ajuste; se paga la cifra del portal y anular lo reversa', async () => {
    const boleta = sumados(total, ajuste);
    const presentada = await declarante.post(ruta('/presentada'), {
      numeroDePlanillaIgss: 'PL-MIN-1',
      totalDeLaBoleta: boleta,
    });
    expect(presentada.estado, JSON.stringify(presentada.cuerpo)).toBe(200);
    expect(presentada.cuerpo).toMatchObject({ ajuste, total: boleta, totalDeLaBoleta: boleta });

    const sinMotivo = await declarante.post(ruta('/pagar'), { cuentaBancariaId, recargos: '5.00' });
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_los_recargos_requerido');
    const conMotivo = { cuentaBancariaId, recargos: '5.00', motivoDeLosRecargos: 'Mora al pagar tarde' };
    const pagada = await declarante.post(ruta('/pagar'), conMotivo);
    expect(pagada.estado, JSON.stringify(pagada.cuerpo)).toBe(200);
    const [movimiento] = await comoPropietario<{ monto: string }>(
      'select monto::text as monto from bancos.movimientos where id = $1',
      [pagada.cuerpo.pagoMovimientoId],
    );
    expect(movimiento!.monto).toBe(sumados(boleta, '5.00'));
    const [rastro] = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where registro_id = $1 and accion = 'pagar'`,
      [declaracionId],
    );
    expect(rastro!.motivo).toBe(
      'Se pagaron recargos de Q 5.00 y la boleta presentada traía Q 0.00: Mora al pagar tarde',
    );

    const anulada = await declarante.post(ruta('/anular'), { motivo: 'El portal traía otra cifra' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const [anulado] = await comoPropietario<{ motivo: string }>(
      `select coalesce(motivo_de_reversion, motivo_de_anulacion) as motivo from bancos.movimientos where id = $1`,
      [pagada.cuerpo.pagoMovimientoId],
    );
    // Bancos pone el rótulo: Planilla no lo repite.
    expect(anulado!.motivo).toBe('Anulado desde Planilla: El portal traía otra cifra');
    expect(await eventosDelRegistro('declaracionId', declaracionId)).toEqual([
      'planilla.ajuste_minimo_registrado',
      'planilla.declaracion_pagada',
      'planilla.ajuste_minimo_anulado',
      'planilla.pago_de_declaracion_anulado',
    ]);
  });
});
