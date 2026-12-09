import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  CorrelativosEnMemoria,
  RelojFijo,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Caja } from '../../../dominio/caja.js';
import { CajaInactiva } from '../../../dominio/errores-de-cajas.js';
import {
  AutorizacionInvalida,
  AutorizacionRequerida,
  CajaSinTurnos,
  ResponsableSinAccesoALaCaja,
  TurnoInvalido,
  TurnoYaAbierto,
} from '../../../dominio/errores-de-turnos.js';
import {
  AccesosACajasEnMemoria,
  AutorizacionesEnMemoria,
  CajasEnMemoria,
  TurnosEnMemoria,
} from '../../../pruebas/dobles-de-cajas.js';
import type { SolicitudDeTurno } from '../../dto/turno.dto.js';
import { AbrirTurno } from './abrir-turno.js';
import { hashDeAceptacionDeTurno } from '../../apoyo/turnos/dependencias-de-turnos.js';
import { FuncionesEnMemoria, guardiaDePrueba, TODO_ENCENDIDO } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();
const OTRO = randomUUID();

const solicitud = (cajaId: string, cambios: Partial<SolicitudDeTurno> = {}): SolicitudDeTurno => ({
  cajaId,
  fondoInicial: '100.00',
  responsableId: null,
  autorizacionId: null,
  ...cambios,
});

let cajas: CajasEnMemoria;
let turnos: TurnosEnMemoria;
let accesos: AccesosACajasEnMemoria;
let autorizaciones: AutorizacionesEnMemoria;
let permisos: { veTodas: boolean };
let abrir: AbrirTurno;
let conCaja = true;
let funcionesDeLaEmpresa: FuncionesEnMemoria;

async function nuevaCaja(cambios: { activa?: boolean; directa?: boolean } = {}): Promise<string> {
  const base = Caja.crear(Identificador.desde(operador.empresaId), {
    nombre: 'Caja',
    localidadId: null,
    bodegaId: null,
    activa: cambios.activa ?? true,
  }).instantanea();
  const caja = Caja.reconstruir({ ...base, clase: cambios.directa ? 'directa' : 'con_turno' });
  await cajas.agregar(caja);
  return caja.id.valor;
}

beforeEach(() => {
  conCaja = true;
  funcionesDeLaEmpresa = new FuncionesEnMemoria(TODO_ENCENDIDO);
  cajas = new CajasEnMemoria();
  turnos = new TurnosEnMemoria();
  accesos = new AccesosACajasEnMemoria();
  autorizaciones = new AutorizacionesEnMemoria();
  permisos = { veTodas: false };
  abrir = new AbrirTurno({
    guardia: guardiaDePrueba(undefined, funcionesDeLaEmpresa),
    cajas,
    turnos,
    consultas: turnos,
    accesos,
    autorizaciones,
    funciones: { cajaEncendida: async () => conCaja },
    permisosDeUsuario: {
      enCuenta: async () => ({
        roles: [{ rolId: 'r', nombre: 'Rol', accesoTotal: permisos.veTodas, permisos: [] }],
        directos: [],
      }),
    },
    reloj: new RelojFijo('2026-11-20'),
    correlativos: new CorrelativosEnMemoria(true),
  });
});

describe('AbrirTurno: quien abre responde', () => {
  it('abre el turno con su número, la fecha de la empresa y el fondo; bloquea la caja para compartir', async () => {
    const cajaId = await nuevaCaja();

    const turno = await abrir.ejecutar(operador, solicitud(cajaId, { fondoInicial: '250.50' }));

    expect(turno).toMatchObject({
      cajaId,
      numero: 1,
      anioDeNumero: 2026,
      fechaDeOperacion: '2026-11-20',
      estado: 'abierto',
    });
    expect(turno.responsableId).toBe(operador.usuarioId);
    expect(turno.fondoInicial).toBe('250.5');
    expect(cajas.bloqueos).toEqual(['compartir']);
  });

  it('numera correlativamente los turnos de distintas cajas', async () => {
    const primero = await abrir.ejecutar(operador, solicitud(await nuevaCaja()));
    const segundo = await abrir.ejecutar(operador, solicitud(await nuevaCaja()));

    expect([primero.numero, segundo.numero]).toEqual([1, 2]);
  });

  it('no abre turnos si la empresa no tiene encendida la caja', async () => {
    conCaja = false;
    funcionesDeLaEmpresa.actuales = { ...TODO_ENCENDIDO, caja: false };
    const cajaId = await nuevaCaja();

    await expect(abrir.ejecutar(operador, solicitud(cajaId))).rejects.toMatchObject({
      codigo: 'caja_no_disponible',
    });
  });

  it('no abre un segundo turno en la misma caja', async () => {
    const cajaId = await nuevaCaja();
    await abrir.ejecutar(operador, solicitud(cajaId));

    await expect(abrir.ejecutar(operador, solicitud(cajaId))).rejects.toThrow(TurnoYaAbierto);
  });

  it('no abre turnos en la caja directa ni en una caja inactiva, y no encuentra una inexistente', async () => {
    await expect(abrir.ejecutar(operador, solicitud(await nuevaCaja({ directa: true })))).rejects.toThrow(
      CajaSinTurnos,
    );
    await expect(abrir.ejecutar(operador, solicitud(await nuevaCaja({ activa: false })))).rejects.toThrow(CajaInactiva);
    await expect(abrir.ejecutar(operador, solicitud(randomUUID()))).rejects.toThrow(RecursoNoEncontrado);
  });

  it('rechaza un fondo inválido sin abrir nada', async () => {
    await expect(abrir.ejecutar(operador, solicitud(await nuevaCaja(), { fondoInicial: '-5' }))).rejects.toThrow(
      TurnoInvalido,
    );
    expect(turnos.registros).toEqual([]);
  });
});

describe('AbrirTurno: abrir a nombre de otra persona', () => {
  const aceptar = (cajaId: string) => ({
    autorizacionId: randomUUID(),
    cajaId,
    autorizadaPor: OTRO,
    solicitadaPor: operador.usuarioId,
    hashDeOperacion: hashDeAceptacionDeTurno({ cajaId, responsableId: OTRO, fondoInicial: '100.00' }),
  });

  it('exige que el responsable use la caja', async () => {
    const cajaId = await nuevaCaja();

    await expect(abrir.ejecutar(operador, solicitud(cajaId, { responsableId: OTRO }))).rejects.toThrow(
      ResponsableSinAccesoALaCaja,
    );
  });

  it('exige su aceptación', async () => {
    const cajaId = await nuevaCaja();
    accesos.dar(cajaId, { usuarioId: OTRO, usuario: 'otro' });

    await expect(abrir.ejecutar(operador, solicitud(cajaId, { responsableId: OTRO }))).rejects.toThrow(
      AutorizacionRequerida,
    );
  });

  it('abre con la aceptación y la gasta: no sirve dos veces', async () => {
    const cajaId = await nuevaCaja();
    accesos.dar(cajaId, { usuarioId: OTRO, usuario: 'otro' });
    const aceptacion = aceptar(cajaId);
    autorizaciones.vigentes.push(aceptacion);
    const pedido = solicitud(cajaId, { responsableId: OTRO, autorizacionId: aceptacion.autorizacionId });

    const turno = await abrir.ejecutar(operador, pedido);

    expect(turno.responsableId).toBe(OTRO);
    turnos.registros.length = 0;
    await expect(abrir.ejecutar(operador, pedido)).rejects.toThrow(AutorizacionInvalida);
  });

  it('una aceptación para otro fondo no sirve', async () => {
    const cajaId = await nuevaCaja();
    accesos.dar(cajaId, { usuarioId: OTRO, usuario: 'otro' });
    const aceptacion = aceptar(cajaId);
    autorizaciones.vigentes.push(aceptacion);

    await expect(
      abrir.ejecutar(
        operador,
        solicitud(cajaId, { responsableId: OTRO, autorizacionId: aceptacion.autorizacionId, fondoInicial: '999.00' }),
      ),
    ).rejects.toThrow(AutorizacionInvalida);
  });

  it('quien ve todas las cajas puede responder aunque no la tenga asignada', async () => {
    const cajaId = await nuevaCaja();
    accesos.miembros.add(OTRO);
    permisos.veTodas = true;
    const aceptacion = aceptar(cajaId);
    autorizaciones.vigentes.push(aceptacion);

    const turno = await abrir.ejecutar(
      operador,
      solicitud(cajaId, { responsableId: OTRO, autorizacionId: aceptacion.autorizacionId }),
    );

    expect(turno.responsableId).toBe(OTRO);
  });

  it('quien no trabaja en la empresa no puede responder', async () => {
    const cajaId = await nuevaCaja();
    permisos.veTodas = true;

    await expect(abrir.ejecutar(operador, solicitud(cajaId, { responsableId: OTRO }))).rejects.toThrow(
      ResponsableSinAccesoALaCaja,
    );
  });
});

describe('hashDeAceptacionDeTurno', () => {
  it('es un sha-256 que cambia con la caja, el responsable o el fondo, pero no con ceros de más', () => {
    const base = { cajaId: 'c', responsableId: 'r', fondoInicial: '100' };

    expect(hashDeAceptacionDeTurno(base)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashDeAceptacionDeTurno({ ...base, fondoInicial: '100.00' })).toBe(hashDeAceptacionDeTurno(base));
    expect(hashDeAceptacionDeTurno({ ...base, fondoInicial: '101' })).not.toBe(hashDeAceptacionDeTurno(base));
    expect(hashDeAceptacionDeTurno({ ...base, cajaId: 'd' })).not.toBe(hashDeAceptacionDeTurno(base));
    expect(hashDeAceptacionDeTurno({ ...base, responsableId: 's' })).not.toBe(hashDeAceptacionDeTurno(base));
  });
});
