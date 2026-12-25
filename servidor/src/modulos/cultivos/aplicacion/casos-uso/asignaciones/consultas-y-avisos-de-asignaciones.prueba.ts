import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  DocumentoConAsignaciones,
  LineaConAsignaciones,
  MovimientoConAsignaciones,
} from '../../../dominio/errores-de-asignaciones.js';
import {
  AsignacionesEnMemoria,
  ContadorFijo,
  FechasAbiertasFijas,
  OrigenesEnMemoria,
  PorAsignarFijo,
  ReferenciasDeAsignacionesEnMemoria,
} from '../../../pruebas/dobles-de-asignaciones.js';
import {
  ConfiguracionDeAsignacionesFija,
  FechaDeInicioContableFija,
} from '../../../pruebas/dobles-de-aviso-de-inicio.soporte.js';
import { BolsaFija } from '../../../pruebas/dobles-de-repartos.js';
import { AuxiliarEnMemoria, CiclosEnMemoria, FechaDeInicioFija } from '../../../pruebas/dobles-de-labores.js';
import type { VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import { SinPermisoDeCostos } from '../../errores-de-costos.js';
import { ListarAsignaciones } from './consultar-asignaciones.js';
import type { DependenciasDeAsignaciones } from './dependencias-de-asignaciones.js';
import { ListarPorAsignar } from './listar-por-asignar.js';
import { RechazarConAsignaciones } from './rechazar-con-asignaciones.js';

const operador = operadorDePrueba();
const TODO: VistaDeAsignaciones = { verCostos: true, libro: 'permitido', bancos: 'permitido', contratos: 'permitido' };
let dependencias: DependenciasDeAsignaciones;

beforeEach(() => {
  const asignaciones = new AsignacionesEnMemoria();
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria: new AuditoriaEnMemoria(),
    reloj: { hoy: async () => '2026-06-01' },
    correlativos: new CorrelativosEnMemoria(true),
    publicadorDeEventos: new PublicadorEventosEnMemoria(),
    ciclos: new CiclosEnMemoria([]),
    auxiliar: new AuxiliarEnMemoria(),
    repositorio: asignaciones,
    consultas: asignaciones,
    origenes: new OrigenesEnMemoria([], asignaciones),
    porAsignar: new PorAsignarFijo(),
    contador: new ContadorFijo(),
    fechas: new FechasAbiertasFijas(),
    fechaDeInicio: new FechaDeInicioFija(),
    fechaDeInicioContable: new FechaDeInicioContableFija(null),
    configuracionDeAvisos: new ConfiguracionDeAsignacionesFija(),
    referencias: new ReferenciasDeAsignacionesEnMemoria([], []),
    bolsa: new BolsaFija(),
  };
});

describe('consultas', () => {
  it('listar exige costos', async () => {
    await expect(
      new ListarAsignaciones(dependencias).ejecutar(operador, { filtros: {}, vista: { verCostos: false } }),
    ).rejects.toBeInstanceOf(SinPermisoDeCostos);
  });

  it('la bandeja solo pide lo que se ofrece y dice qué se ofrece', async () => {
    const porAsignar = new PorAsignarFijo();
    const bandeja = new ListarPorAsignar(
      { ...dependencias, porAsignar },
      { configuracion: { meses: async () => 3 }, consultas: { ciclosConSaldo: async () => [] } },
    );

    const conTodo = await bandeja.ejecutar(operador, { filtros: {}, vista: TODO });
    const sinBancos = await bandeja.ejecutar(operador, {
      filtros: {},
      vista: { ...TODO, bancos: 'modulo_apagado', libro: 'sin_permiso' },
    });

    expect(conTodo.ofrece).toEqual({ libro: true, bancos: true });
    expect(conTodo.avisoSinFactura).toContain('Ley del IVA art. 52');
    expect(sinBancos.ofrece).toEqual({ libro: false, bancos: false });
    expect(porAsignar.llamadas).toEqual(['lineas', 'movimientos']);
  });
});

describe('avisos del libro y de Bancos', () => {
  it('rechazan con asignaciones vigentes y no dicen en qué ciclo', async () => {
    const rechazar = new RechazarConAsignaciones({ ...dependencias, contador: new ContadorFijo(2) });

    await expect(rechazar.documento(operador, { documentoId: 'd' })).rejects.toBeInstanceOf(DocumentoConAsignaciones);
    await expect(rechazar.movimiento(operador, { movimientoId: 'm', cambio: 'anular' })).rejects.toBeInstanceOf(
      MovimientoConAsignaciones,
    );
    await expect(rechazar.movimiento(operador, { movimientoId: 'm', cambio: 'desmarcar' })).resolves.toBeUndefined();
    await expect(rechazar.documento(operador, { documentoId: 'd' })).rejects.toThrow(/anule primero la asignación/);
    await expect(rechazar.linea(operador, { lineaId: 'l' })).rejects.toBeInstanceOf(LineaConAsignaciones);
  });

  it('sin asignaciones no hacen nada', async () => {
    const rechazar = new RechazarConAsignaciones(dependencias);

    await expect(rechazar.documento(operador, { documentoId: 'd' })).resolves.toBeUndefined();
    await expect(rechazar.movimiento(operador, { movimientoId: 'm', cambio: 'eliminar' })).resolves.toBeUndefined();
    await expect(rechazar.linea(operador, { lineaId: 'l' })).resolves.toBeUndefined();
  });
});
