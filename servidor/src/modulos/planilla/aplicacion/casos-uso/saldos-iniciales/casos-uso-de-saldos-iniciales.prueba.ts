import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  CargaInicialCerrada,
  PendienteEnCeroSinConfirmar,
  SaldoInicialInvalido,
  SaldoInicialRepetido,
  SaldoInicialSinFechaDeInicio,
  SaldosConRelacionPosterior,
  SinRelacionAnteriorAlCorte,
} from '../../../dominio/errores-de-saldo-inicial.js';
import {
  CargaInicialDePrueba,
  ConfiguracionDeLaCargaDePrueba,
  PermisoDeMontosDePrueba,
  SaldosInicialesEnMemoria,
} from '../../../pruebas/dobles-de-saldos-iniciales.js';
import type { SolicitudDeSaldoInicial } from '../../dto/saldo-inicial.dto.js';
import {
  ListarPersonasParaSaldo,
  ListarSaldosIniciales,
  ObtenerSaldoInicial,
} from './consultas-de-saldos-iniciales.js';
import { CorregirSaldoInicial } from './corregir-saldo-inicial.js';
import { CrearSaldoInicial } from './crear-saldo-inicial.js';
import { EliminarSaldoInicial } from './eliminar-saldo-inicial.js';
import { RevisarCierreDeCargaEnPlanilla } from './revisar-cierre-de-carga-en-planilla.js';
import { ValidarFechaDeInicioEnPlanilla } from './validar-fecha-de-inicio-en-planilla.js';

const operador = operadorDePrueba();
const ANA = randomUUID();
const LUIS = randomUUID();
const SIN_RELACION = randomUUID();

const solicitud = (cambios: Partial<SolicitudDeSaldoInicial> = {}): SolicitudDeSaldoInicial => ({
  trabajadorId: ANA,
  ordinarioDesdeDic: '12000.00',
  ordinarioDesdeJul: '9000.00',
  promedioUltimos6Meses: '2000.00',
  diasDeVacacionesPendientes: '7.50',
  diasSuspendidosDesdeDic: null,
  diasSuspendidosDesdeJul: null,
  diasGozadosACuenta: null,
  provisionAguinaldo: '1000.00',
  provisionBono14: '1000.00',
  provisionVacaciones: '500.00',
  provisionIndemnizacion: '0.00',
  isrRetenidoEnElAnio: '0.00',
  aguinaldoPagadoDelPeriodo: '0.00',
  bono14PagadoDelPeriodo: '0.00',
  promedioDiarioDeVacaciones: '85.00',
  aguinaldoPendientePeriodoAnterior: '0.00',
  bono14PendientePeriodoAnterior: '0.00',
  aguinaldoPendienteEnCeroConfirmado: true,
  bono14PendienteEnCeroConfirmado: true,
  ...cambios,
});

const relacionDe = () => ({
  relacionId: randomUUID(),
  localidadId: randomUUID(),
  grupoDePagoId: null,
  antiguedadDesde: '2020-01-01',
});

let auditoria: AuditoriaEnMemoria;
let registros: SaldosInicialesEnMemoria;
let carga: CargaInicialDePrueba;

function casosDeUso() {
  registros = new SaldosInicialesEnMemoria([
    { id: ANA, nombre: 'Ana Pérez', codigo: 'T-0001', relacion: relacionDe(), fechaDeInicio: '2024-05-01' },
    { id: LUIS, nombre: 'Luis Gómez', codigo: 'T-0002', relacion: relacionDe(), fechaDeInicio: '2025-01-10' },
    { id: SIN_RELACION, nombre: 'Rosa Nueva', codigo: 'T-0003', relacion: null, fechaDeInicio: '2026-04-01' },
  ]);
  auditoria = new AuditoriaEnMemoria();
  carga = new CargaInicialDePrueba();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
    cargaInicial: carga,
    configuracion: new ConfiguracionDeLaCargaDePrueba(),
    permisoDeMontos: new PermisoDeMontosDePrueba(),
    trabajadores: { enLaEmpresa: async () => true },
  };
  return {
    listar: new ListarSaldosIniciales(dependencias),
    personas: new ListarPersonasParaSaldo(dependencias),
    obtener: new ObtenerSaldoInicial(dependencias),
    crear: new CrearSaldoInicial(dependencias),
    corregir: new CorregirSaldoInicial(dependencias),
    eliminar: new EliminarSaldoInicial(dependencias),
    revisar: new RevisarCierreDeCargaEnPlanilla(dependencias),
    validarFecha: new ValidarFechaDeInicioEnPlanilla(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('personas que se pueden elegir', () => {
  it('ofrece a quien tenía relación al corte y no a quien no', async () => {
    const personas = await casos.personas.ejecutar(operador);

    expect(personas.map(({ id }) => id)).toEqual([ANA, LUIS]);
  });

  it('sin fecha de inicio de la empresa no hay corte ni personas', async () => {
    carga.estado = { fechaDeInicio: null, cerrada: false };

    expect(await casos.personas.ejecutar(operador)).toEqual([]);
  });
});

describe('cargar el saldo inicial', () => {
  it('guarda el saldo con el día anterior al inicio de la empresa como corte', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    expect(creado).toMatchObject({
      trabajadorNombre: 'Ana Pérez',
      fechaDeCorte: '2026-02-28',
      ordinarioDesdeDic: '12000.00',
    });
    expect(await casos.listar.ejecutar(operador)).toHaveLength(1);
  });

  it('sin fecha de inicio de la empresa no hay día de corte', async () => {
    carga.estado = { fechaDeInicio: null, cerrada: false };

    await expect(casos.crear.ejecutar(operador, solicitud())).rejects.toBeInstanceOf(SaldoInicialSinFechaDeInicio);
  });

  it('con la carga cerrada no se escribe', async () => {
    carga.estado = { fechaDeInicio: '2026-03-01', cerrada: true };

    await expect(casos.crear.ejecutar(operador, solicitud())).rejects.toBeInstanceOf(CargaInicialCerrada);
  });

  it('una persona que no trabajaba al corte no lleva saldo', async () => {
    await expect(casos.crear.ejecutar(operador, solicitud({ trabajadorId: SIN_RELACION }))).rejects.toBeInstanceOf(
      SinRelacionAnteriorAlCorte,
    );
  });

  it('una persona que no existe es «no encontrada»', async () => {
    await expect(casos.crear.ejecutar(operador, solicitud({ trabajadorId: randomUUID() }))).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
  });

  it('no se carga dos veces la misma relación', async () => {
    await casos.crear.ejecutar(operador, solicitud());

    await expect(casos.crear.ejecutar(operador, solicitud())).rejects.toBeInstanceOf(SaldoInicialRepetido);
  });

  it('rechaza montos negativos y más de 999.99 días', async () => {
    await expect(casos.crear.ejecutar(operador, solicitud({ provisionAguinaldo: '-1.00' }))).rejects.toBeInstanceOf(
      SaldoInicialInvalido,
    );
    await expect(
      casos.crear.ejecutar(operador, solicitud({ diasDeVacacionesPendientes: '1000.00' })),
    ).rejects.toBeInstanceOf(SaldoInicialInvalido);
  });
});

describe('pendientes del período anterior en cero', () => {
  it('sin confirmar que se pagaron en su totalidad no se guarda el saldo', async () => {
    const sinConfirmar = solicitud({ aguinaldoPendienteEnCeroConfirmado: false });

    await expect(casos.crear.ejecutar(operador, sinConfirmar)).rejects.toBeInstanceOf(PendienteEnCeroSinConfirmar);
    expect(await casos.listar.ejecutar(operador)).toHaveLength(0);
  });

  it('con un pendiente mayor que cero no hace falta confirmar ese período', async () => {
    const conPendiente = solicitud({
      aguinaldoPendientePeriodoAnterior: '300.00',
      aguinaldoPendienteEnCeroConfirmado: false,
    });

    await expect(casos.crear.ejecutar(operador, conPendiente)).resolves.toBeDefined();
  });

  it('corregir a Q0 también exige la confirmación', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());
    const { trabajadorId: _, ...datos } = solicitud({ bono14PendienteEnCeroConfirmado: false });

    await expect(casos.corregir.ejecutar(operador, { saldoId: creado.id, datos })).rejects.toBeInstanceOf(
      PendienteEnCeroSinConfirmar,
    );
  });
});

describe('corregir y eliminar', () => {
  it('corregir cambia los montos y deja la auditoría con cómo estaba', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());
    const { trabajadorId, ...datos } = solicitud({ provisionAguinaldo: '1500.00' });

    const corregido = await casos.corregir.ejecutar(operador, { saldoId: creado.id, datos });

    expect(trabajadorId).toBe(ANA);
    expect(corregido.provisionAguinaldo).toBe('1500.00');
    expect(auditoria.acciones()).toEqual(['planilla.saldos-iniciales:corregir']);
    expect(auditoria.entradas[0]?.anterior).toMatchObject({ provisionAguinaldo: '1000.00' });
  });

  it('eliminar deja la auditoría y permite cargar otro', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, creado.id);

    expect(auditoria.acciones()).toEqual(['planilla.saldos-iniciales:eliminar']);
    expect(await casos.listar.ejecutar(operador)).toHaveLength(0);
    await expect(casos.obtener.ejecutar(operador, creado.id)).rejects.toBeInstanceOf(RecursoNoEncontrado);
    await casos.crear.ejecutar(operador, solicitud());
  });

  it('con la carga cerrada no se corrige ni se elimina', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());
    carga.estado = { fechaDeInicio: '2026-03-01', cerrada: true };
    const { trabajadorId: _, ...datos } = solicitud();

    await expect(casos.corregir.ejecutar(operador, { saldoId: creado.id, datos })).rejects.toBeInstanceOf(
      CargaInicialCerrada,
    );
    await expect(casos.eliminar.ejecutar(operador, creado.id)).rejects.toBeInstanceOf(CargaInicialCerrada);
  });
});

describe('revisión del cierre de la carga', () => {
  it('avisa de quien ya trabajaba al corte y no tiene saldo, y cuenta los saldos sin cifras de dinero', async () => {
    await casos.crear.ejecutar(operador, solicitud());

    const revision = (await casos.revisar.ejecutar(operador, { fechaDeInicio: '2026-03-01' }))!;

    expect(revision.nombreDelModulo).toBe('Planilla');
    expect(revision.hallazgos.map(({ codigo, mensaje }) => [codigo, mensaje.includes('Luis Gómez')])).toEqual([
      ['trabajador_sin_saldo_inicial', true],
    ]);
    expect(revision.cifras).toEqual([expect.objectContaining({ clave: 'saldos', tipo: 'cantidad', valor: '1' })]);
  });
});

describe('cambio de la fecha de inicio de la empresa', () => {
  it('rechaza una fecha que deja una relación con saldo iniciada después del corte', async () => {
    await casos.crear.ejecutar(operador, solicitud({ trabajadorId: LUIS }));

    await expect(
      casos.validarFecha.ejecutar(operador, { empresaId: operador.empresaId, fechaDeInicio: '2025-01-10' }),
    ).rejects.toBeInstanceOf(SaldosConRelacionPosterior);
  });

  it('rechaza una fecha que deja el saldo de una relación que ya había terminado antes del corte', async () => {
    registros.terminarRelacion(ANA, '2026-04-10');
    await casos.crear.ejecutar(operador, solicitud());

    await expect(
      casos.validarFecha.ejecutar(operador, { empresaId: operador.empresaId, fechaDeInicio: '2026-06-01' }),
    ).rejects.toBeInstanceOf(SaldosConRelacionPosterior);
    await casos.validarFecha.ejecutar(operador, { empresaId: operador.empresaId, fechaDeInicio: '2026-04-10' });
    expect(registros.corteReubicado).toBe('2026-04-09');
  });

  it('rechaza la fecha que deja planillas aprobadas antes y no mueve el corte', async () => {
    registros.anteriores = { cantidad: 2, primera: '2026-01-15' };

    await expect(
      casos.validarFecha.ejecutar(operador, { empresaId: operador.empresaId, fechaDeInicio: '2026-04-01' }),
    ).rejects.toThrow(
      'Hay 2 planillas aprobadas que terminan antes del 01/04/2026; la más antigua llega hasta el 15/01/2026',
    );
    expect(registros.corteReubicado).toBeNull();
  });

  it('con una fecha válida pone el corte nuevo', async () => {
    await casos.crear.ejecutar(operador, solicitud());

    await casos.validarFecha.ejecutar(operador, { empresaId: operador.empresaId, fechaDeInicio: '2026-04-01' });

    expect(registros.corteReubicado).toBe('2026-03-31');
  });
});
