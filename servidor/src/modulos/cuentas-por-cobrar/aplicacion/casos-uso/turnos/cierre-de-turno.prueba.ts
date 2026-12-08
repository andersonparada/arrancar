import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { AuditoriaEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  ArqueoDesactualizado,
  ArqueoYaAnulado,
  MotivoDeDiferenciaObligatorio,
} from '../../../dominio/errores-de-arqueos.js';
import {
  MotivoObligatorio,
  SoloSeReabreElUltimoTurno,
  TurnoConArqueoPendiente,
  TurnoNoAbierto,
  TurnoNoEstaCerrado,
  AutorizacionRequerida,
} from '../../../dominio/errores-de-turnos.js';
import { Turno } from '../../../dominio/turno.js';
import { TurnosEnMemoria } from '../../../pruebas/dobles-de-cajas.js';
import {
  ArqueosEnMemoria,
  AutorizacionesDeCajaEnMemoria,
  ControlesFijos,
  PartidasEnMemoria,
} from '../../../pruebas/dobles-de-movimientos.js';
import type { DependenciasDeArqueos } from '../../apoyo/arqueos/dependencias-de-arqueos.js';
import { AnularArqueo } from '../arqueos/anular-arqueo.js';
import { RegistrarArqueo } from '../arqueos/registrar-arqueo.js';
import { hashDeAnulacionDeArqueo } from '../../apoyo/movimientos/hash-de-operaciones-de-caja.js';
import { CerrarTurno } from './cerrar-turno.js';
import { ReabrirTurno } from './reabrir-turno.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();
const CAJA = randomUUID();

let turnos: TurnosEnMemoria;
let arqueos: ArqueosEnMemoria;
let partidas: PartidasEnMemoria;
let auditoria: AuditoriaEnMemoria;
let autorizaciones: AutorizacionesDeCajaEnMemoria;
let dependencias: DependenciasDeArqueos;
let turnoId: string;

const arquear = (conteo: [number, number][], cambios: Record<string, unknown> = {}) =>
  new RegistrarArqueo(dependencias).ejecutar(operador, {
    turnoId,
    clase: 'de_cierre',
    conteo: conteo.map(([denominacion, cantidad]) => ({ denominacion: (denominacion / 100).toFixed(2), cantidad })),
    cheques: [],
    otrosMedios: [],
    motivoDeDiferencia: null,
    ...cambios,
  });

function nuevoTurno(fondo: string, numero: number): Turno {
  return Turno.abrir({
    empresaId: Identificador.desde(operador.empresaId),
    cajaId: CAJA,
    responsableId: operador.usuarioId,
    fondoInicial: fondo,
    numero,
    anioDeNumero: 2026,
    fechaDeOperacion: '2026-11-20',
  });
}

beforeEach(async () => {
  turnos = new TurnosEnMemoria();
  arqueos = new ArqueosEnMemoria();
  partidas = new PartidasEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  autorizaciones = new AutorizacionesDeCajaEnMemoria();
  const turno = nuevoTurno('100.00', 1);
  await turnos.agregar(turno);
  turnoId = turno.id.valor;
  dependencias = {
    guardia: guardiaDePrueba(),
    auditoria,
    permisosDeUsuario: { enCuenta: async () => ({ roles: [], directos: [] }) },
    turnos,
    consultasDeTurnos: turnos,
    arqueos,
    consultas: arqueos,
    partidas,
    controles: new ControlesFijos(),
    accesos: { usuariosConAcceso: async () => [] },
    autorizaciones,
  } as unknown as DependenciasDeArqueos;
});

describe('RegistrarArqueo', () => {
  it('recalcula lo esperado con el fondo y lo que entró, y registra el conteo', async () => {
    partidas.partidas = [{ origen: 'pago_de_venta', medioId: 'm', clase: 'efectivo', montoEnCentavos: 5000 }];

    await arquear([
      [10000, 1],
      [5000, 1],
    ]);

    expect(arqueos.registros[0]!.instantanea()).toMatchObject({
      efectivoContadoEnCentavos: 15000,
      efectivoEsperadoEnCentavos: 15000,
    });
  });

  it('con diferencia fuera de la tolerancia pide motivo; no se hace en un turno cerrado', async () => {
    await expect(arquear([[10000, 1]])).resolves.toBeDefined();
    await expect(arquear([[5000, 1]], { clase: 'parcial' })).rejects.toThrow(MotivoDeDiferenciaObligatorio);

    (await turnos.bloquear(turnoId, 'compartir'))!.cerrar();
    await expect(arquear([[10000, 1]])).rejects.toThrow(TurnoNoAbierto);
  });

  it('solo un arqueo de cierre vigente por turno', async () => {
    await arquear([[10000, 1]]);

    await expect(arquear([[10000, 1]])).rejects.toThrow('anúlelo');
  });
});

describe('CerrarTurno', () => {
  it('exige un arqueo de cierre vigente', async () => {
    await expect(new CerrarTurno(dependencias).ejecutar(operador, turnoId)).rejects.toThrow(TurnoConArqueoPendiente);
    await arquear([[10000, 1]], { clase: 'parcial' });
    await expect(new CerrarTurno(dependencias).ejecutar(operador, turnoId)).rejects.toThrow(TurnoConArqueoPendiente);
  });

  it('cierra con la foto de los totales, la deja en la auditoría y toma el bloqueo para actualizar', async () => {
    await arquear([[10000, 1]]);

    await new CerrarTurno(dependencias).ejecutar(operador, turnoId);

    expect((await turnos.bloquear(turnoId, 'actualizar'))!.instantanea().estado).toBe('cerrado');
    expect(turnos.fotos.get(turnoId)).toMatchObject({
      efectivoEsperado: '100.00',
      efectivoContado: '100.00',
      diferencia: '0.00',
    });
    expect(auditoria.acciones()).toEqual(['cuentas-por-cobrar.turnos:cerrar']);
    expect(turnos.bloqueos).toContain('actualizar');
  });

  it('si el turno cambió después del arqueo, hay que contar otra vez', async () => {
    await arquear([[10000, 1]]);
    partidas.partidas = [{ origen: 'ingreso', medioId: 'm', clase: 'efectivo', montoEnCentavos: 100 }];

    await expect(new CerrarTurno(dependencias).ejecutar(operador, turnoId)).rejects.toThrow(ArqueoDesactualizado);
  });

  it('un turno cerrado no se cierra otra vez', async () => {
    await arquear([[10000, 1]]);
    await new CerrarTurno(dependencias).ejecutar(operador, turnoId);

    await expect(new CerrarTurno(dependencias).ejecutar(operador, turnoId)).rejects.toThrow(TurnoNoAbierto);
  });
});

describe('ReabrirTurno', () => {
  async function turnoCerrado(): Promise<void> {
    await arquear([[10000, 1]]);
    await new CerrarTurno(dependencias).ejecutar(operador, turnoId);
    auditoria.entradas.length = 0;
  }

  it('reabre el último turno, anula su arqueo de cierre y audita las dos cosas con el motivo', async () => {
    await turnoCerrado();

    await new ReabrirTurno(dependencias).ejecutar(operador, { turnoId, solicitud: { motivo: 'Faltó una venta' } });

    expect((await turnos.bloquear(turnoId, 'actualizar'))!.instantanea().estado).toBe('abierto');
    expect(turnos.fotos.has(turnoId)).toBe(false);
    expect(arqueos.registros[0]!.instantanea().estado).toBe('anulada');
    expect(auditoria.acciones()).toEqual(['cuentas-por-cobrar.arqueos:anular', 'cuentas-por-cobrar.turnos:reabrir']);
    expect(auditoria.entradas.at(-1)).toMatchObject({ motivo: 'Faltó una venta' });
  });

  it('exige motivo y que el turno esté cerrado', async () => {
    await turnoCerrado();

    await expect(
      new ReabrirTurno(dependencias).ejecutar(operador, { turnoId, solicitud: { motivo: '  ' } }),
    ).rejects.toThrow(MotivoObligatorio);
    await new ReabrirTurno(dependencias).ejecutar(operador, { turnoId, solicitud: { motivo: 'x' } });
    await expect(
      new ReabrirTurno(dependencias).ejecutar(operador, { turnoId, solicitud: { motivo: 'x' } }),
    ).rejects.toThrow(TurnoNoEstaCerrado);
  });

  it('solo se reabre el último turno de la caja', async () => {
    await turnoCerrado();
    await turnos.agregar(nuevoTurno('0', 2));

    await expect(
      new ReabrirTurno(dependencias).ejecutar(operador, { turnoId, solicitud: { motivo: 'x' } }),
    ).rejects.toThrow(SoloSeReabreElUltimoTurno);
  });
});

describe('AnularArqueo', () => {
  it('lo anula otra persona: sin su autorización no se anula, con ella queda anulado y auditado', async () => {
    await arquear([[10000, 1]]);
    const arqueoId = arqueos.registros[0]!.id.valor;
    const anular = (autorizacionId: string | null) =>
      new AnularArqueo(dependencias).ejecutar(operador, {
        arqueoId,
        solicitud: { motivo: 'Conté mal', autorizacionId },
      });
    await expect(anular(null)).rejects.toThrow(AutorizacionRequerida);

    const autorizacionId = randomUUID();
    autorizaciones.conceder({
      autorizacionId,
      accion: 'anular_arqueo',
      cajaId: CAJA,
      solicitadaPor: operador.usuarioId,
      monto: null,
      hashDeOperacion: hashDeAnulacionDeArqueo(CAJA, arqueoId),
    });
    await anular(autorizacionId);

    expect(arqueos.registros[0]!.instantanea().estado).toBe('anulada');
    expect(auditoria.acciones()).toEqual(['cuentas-por-cobrar.arqueos:anular']);
    await expect(anular(autorizacionId)).rejects.toThrow(ArqueoYaAnulado);
  });
});
