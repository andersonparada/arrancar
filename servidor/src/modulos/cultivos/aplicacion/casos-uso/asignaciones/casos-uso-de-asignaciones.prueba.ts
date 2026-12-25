import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  AsignacionInvalida,
  AsignacionMayorQueLaLinea,
  AsignacionYaAnulada,
  ConceptoNoAsignable,
  LineaNoAsignable,
  MovimientoDeJornalesNoAsignable,
  RequiereBancos,
  RequiereLibroDeCompras,
} from '../../../dominio/errores-de-asignaciones.js';
import {
  AsignacionesEnMemoria,
  ContadorFijo,
  FechasAbiertasFijas,
  OrigenesEnMemoria,
  PorAsignarFijo,
  ReferenciasDeAsignacionesEnMemoria,
  lineaDePrueba,
  movimientoDePrueba,
} from '../../../pruebas/dobles-de-asignaciones.js';
import {
  ConfiguracionDeAsignacionesFija,
  FechaDeInicioContableFija,
  cicloDeAsignaciones,
} from '../../../pruebas/dobles-de-aviso-de-inicio.soporte.js';
import { BolsaFija } from '../../../pruebas/dobles-de-repartos.js';
import { AuxiliarEnMemoria, CiclosEnMemoria, FechaDeInicioFija } from '../../../pruebas/dobles-de-labores.js';
import type { SolicitudDeAsignacion, VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import { SinPermisoDeCostos, SinPermisoDelOrigen } from '../../errores-de-costos.js';
import { AnularAsignacion } from './anular-asignacion.js';
import { AsignarCosto } from './asignar-costo.js';
import type { DependenciasDeAsignaciones } from './dependencias-de-asignaciones.js';

const operador = operadorDePrueba();
const RUBRO = '00000000-0000-4000-8000-0000000000b1';
const LOCALIDAD_VISIBLE = '00000000-0000-4000-8000-0000000000f1';
const TODO: VistaDeAsignaciones = { verCostos: true, libro: 'permitido', bancos: 'permitido', contratos: 'permitido' };

const cicloNuevo = () => cicloDeAsignaciones(operador.empresaId);

const LINEA = lineaDePrueba();
const MOVIMIENTO = movimientoDePrueba();
let ciclo: Ciclo;
let asignaciones: AsignacionesEnMemoria;
let auxiliar: AuxiliarEnMemoria;
let auditoria: AuditoriaEnMemoria;
let publicador: PublicadorEventosEnMemoria;
let fechas: FechasAbiertasFijas;
let dependencias: DependenciasDeAsignaciones;
let bolsa: BolsaFija;

function armar(origenes = [LINEA, MOVIMIENTO]): void {
  ciclo = cicloNuevo();
  asignaciones = new AsignacionesEnMemoria();
  auxiliar = new AuxiliarEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  publicador = new PublicadorEventosEnMemoria();
  fechas = new FechasAbiertasFijas();
  bolsa = new BolsaFija();
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: { hoy: async () => '2026-06-01' },
    correlativos: new CorrelativosEnMemoria(true),
    publicadorDeEventos: publicador,
    ciclos: new CiclosEnMemoria([ciclo]),
    auxiliar,
    repositorio: asignaciones,
    consultas: asignaciones,
    origenes: new OrigenesEnMemoria(origenes, asignaciones),
    porAsignar: new PorAsignarFijo(),
    contador: new ContadorFijo(),
    fechas,
    fechaDeInicio: new FechaDeInicioFija(),
    fechaDeInicioContable: new FechaDeInicioContableFija(null),
    configuracionDeAvisos: new ConfiguracionDeAsignacionesFija(),
    referencias: new ReferenciasDeAsignacionesEnMemoria([RUBRO], [LOCALIDAD_VISIBLE]),
    bolsa,
  };
}

beforeEach(() => armar());

const solicitud = (cambios: Partial<SolicitudDeAsignacion> = {}): SolicitudDeAsignacion => ({
  origen: 'linea_de_compra',
  origenId: LINEA.id,
  cicloId: ciclo.id.valor,
  localidadId: null,
  rubroId: RUBRO,
  monto: '400.00',
  observaciones: null,
  ...cambios,
});

const asignar = (cambios: Partial<SolicitudDeAsignacion> = {}, vista: VistaDeAsignaciones = TODO) =>
  new AsignarCosto(dependencias).ejecutar(operador, { solicitud: solicitud(cambios), vista });

describe('AsignarCosto', () => {
  it('carga la línea al ciclo: auxiliar, evento, ciclo en curso y la fecha del documento', async () => {
    const asignacion = await asignar();

    expect(asignacion).toMatchObject({ monto: '400.00', fecha: '2026-05-20', fechaDelOrigen: '2026-05-20' });
    expect(auxiliar.filas).toEqual([
      expect.objectContaining({ origen: 'asignacion', montoCentavos: 40_000, esReversa: false }),
    ]);
    expect(publicador.nombres()).toEqual(['cultivos.costo_asignado']);
    expect(ciclo.instantanea().estado).toBe('en_curso');
    expect(asignacion.avisos).toEqual([]);
  });

  it('a la bolsa común no toca el auxiliar de ningún ciclo pero sí avisa', async () => {
    const asignacion = await asignar({ cicloId: null, localidadId: LOCALIDAD_VISIBLE });

    expect(asignacion.cicloId).toBeNull();
    expect(auxiliar.filas).toEqual([]);
    expect(publicador.nombres()).toEqual(['cultivos.costo_asignado']);
  });

  it('a la bolsa necesita una localidad que el operador vea', async () => {
    await expect(asignar({ cicloId: null, localidadId: null })).rejects.toBeInstanceOf(AsignacionInvalida);
    await expect(asignar({ cicloId: null, localidadId: crypto.randomUUID() })).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
  });

  it('si el período de la fecha está cerrado la mueve al primer día abierto y lo avisa', async () => {
    fechas.primerDia = '2026-06-01';

    const asignacion = await asignar();

    expect(asignacion.fecha).toBe('2026-06-01');
    expect(asignacion.fechaDelOrigen).toBe('2026-05-20');
    expect(asignacion.avisos).toEqual([
      expect.objectContaining({ codigo: 'fecha_movida_a_periodo_abierto', fechaOriginal: '2026-05-20' }),
    ]);
  });

  it('manda la fecha real del origen: mover la asignación a un mes abierto no la deja pasar', async () => {
    dependencias = { ...dependencias, fechaDeInicio: new FechaDeInicioFija('2026-06-01') };
    fechas.primerDia = '2026-07-01';

    await expect(asignar()).rejects.toThrow('márquela como ya contada');
    await expect(asignar({ origen: 'movimiento_bancario', origenId: MOVIMIENTO.id })).rejects.toThrow(
      'Su costo va en el saldo inicial del ciclo',
    );
  });

  it('rechaza un costo anterior a la fecha de inicio de la empresa (el saldo inicial ya lo cubre)', async () => {
    dependencias = { ...dependencias, fechaDeInicio: new FechaDeInicioFija('2026-06-01') };

    await expect(asignar()).rejects.toBeInstanceOf(AsignacionInvalida);
    expect(auxiliar.filas).toEqual([]);
  });

  it('un movimiento de Bancos lleva el aviso de deducibilidad', async () => {
    const asignacion = await asignar({ origen: 'movimiento_bancario', origenId: MOVIMIENTO.id, monto: '100' });

    expect(asignacion.conceptoBancarioId).toBe(MOVIMIENTO.conceptoId);
    expect(asignacion.avisos.map((aviso) => aviso.codigo)).toEqual(['costo_sin_factura']);
  });

  it('bloquea el origen antes de leerlo', async () => {
    await asignar();

    expect((dependencias.origenes as OrigenesEnMemoria).bloqueados).toEqual([LINEA.id]);
  });

  it('la suma de lo asignado no pasa de lo que costó la línea', async () => {
    await asignar({ monto: '700' });

    await expect(asignar({ monto: '300.01' })).rejects.toBeInstanceOf(AsignacionMayorQueLaLinea);
    await expect(asignar({ monto: '300' })).resolves.toBeDefined();
    expect(auxiliar.filas).toHaveLength(2);
  });

  it('una asignación anulada devuelve su saldo a la línea', async () => {
    const primera = await asignar({ monto: '1000' });
    await new AnularAsignacion(dependencias).ejecutar(operador, {
      asignacionId: primera.id,
      motivo: 'Error',
      vista: TODO,
    });

    await expect(asignar({ monto: '1000' })).resolves.toBeDefined();
  });

  it('rechaza el pago de jornales, el concepto marcado y lo que no se puede asignar', async () => {
    armar([
      movimientoDePrueba({ pagaJornales: true }),
      lineaDePrueba({ conceptoNoAsignable: true }),
      lineaDePrueba({ id: 'otra', noAsignableMotivo: 'Ya entró a Inventarios.' }),
    ]);
    const [jornales, marcada, inventario] = [movimientoDePrueba().id, LINEA.id, 'otra'];

    await expect(asignar({ origen: 'movimiento_bancario', origenId: jornales, monto: '10' })).rejects.toBeInstanceOf(
      MovimientoDeJornalesNoAsignable,
    );
    await expect(asignar({ origenId: marcada })).rejects.toBeInstanceOf(ConceptoNoAsignable);
    await expect(asignar({ origenId: inventario })).rejects.toBeInstanceOf(LineaNoAsignable);
    expect(auxiliar.filas).toEqual([]);
  });

  it('un origen que no existe o el rubro inactivo son «no encontrado»', async () => {
    await expect(asignar({ origenId: crypto.randomUUID() })).rejects.toBeInstanceOf(RecursoNoEncontrado);
    await expect(asignar({ rubroId: crypto.randomUUID() })).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('exige costos, el permiso del módulo dueño y que ese módulo esté activo', async () => {
    await expect(asignar({}, { ...TODO, verCostos: false })).rejects.toBeInstanceOf(SinPermisoDeCostos);
    await expect(asignar({}, { ...TODO, libro: 'sin_permiso' })).rejects.toBeInstanceOf(SinPermisoDelOrigen);
    await expect(asignar({}, { ...TODO, libro: 'modulo_apagado' })).rejects.toBeInstanceOf(RequiereLibroDeCompras);
    const deBancos = { origen: 'movimiento_bancario' as const, origenId: MOVIMIENTO.id, monto: '10' };
    await expect(asignar(deBancos, { ...TODO, bancos: 'sin_permiso' })).rejects.toBeInstanceOf(SinPermisoDelOrigen);
    await expect(asignar(deBancos, { ...TODO, bancos: 'modulo_apagado' })).rejects.toBeInstanceOf(RequiereBancos);
    expect(asignaciones.guardadas).toEqual([]);
  });
});

describe('AnularAsignacion', () => {
  it('agrega la fila contraria, anuncia la anulación y audita la asignación como estaba', async () => {
    const asignacion = await asignar();

    const anulada = await new AnularAsignacion(dependencias).ejecutar(operador, {
      asignacionId: asignacion.id,
      motivo: ' Se asignó al ciclo equivocado ',
      vista: TODO,
    });

    expect(anulada.estado).toBe('anulada');
    expect(auxiliar.filas.map((fila) => fila.montoCentavos)).toEqual([40_000, -40_000]);
    expect(auxiliar.filas[1]).toMatchObject({ esReversa: true, fecha: '2026-06-01' });
    expect(publicador.nombres()).toEqual(['cultivos.costo_asignado', 'cultivos.asignacion_anulada']);
    expect(auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'cultivos.asignaciones',
        accion: 'anular',
        anterior: expect.objectContaining({ monto: '400.00', estado: 'vigente' }),
      }),
    ]);
  });

  it('no se anula dos veces ni sin permiso de costos', async () => {
    const asignacion = await asignar();
    const anular = (vista = TODO) =>
      new AnularAsignacion(dependencias).ejecutar(operador, { asignacionId: asignacion.id, motivo: 'x', vista });

    await expect(anular({ ...TODO, verCostos: false })).rejects.toBeInstanceOf(SinPermisoDeCostos);
    await anular();
    await expect(anular()).rejects.toBeInstanceOf(AsignacionYaAnulada);
  });

  it('una asignación a la bolsa se anula sin fila en el auxiliar', async () => {
    const asignacion = await asignar({ cicloId: null, localidadId: LOCALIDAD_VISIBLE });

    await new AnularAsignacion(dependencias).ejecutar(operador, {
      asignacionId: asignacion.id,
      motivo: 'x',
      vista: TODO,
    });

    expect(auxiliar.filas).toEqual([]);
    expect(publicador.nombres()).toEqual(['cultivos.costo_asignado', 'cultivos.asignacion_anulada']);
    expect(bolsa.bloqueadas).toEqual([LOCALIDAD_VISIBLE]);
  });
});
