import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { PlanillaNoEditable } from '../../../dominio/errores-de-planilla.js';
import {
  ConceptoNoEsDePrestacion,
  NovedadDeOtroGrupo,
  NovedadFueraDelPeriodo,
  NovedadInvalida,
  PagoDePrestacionRepetido,
  PagoDeUnaPlanillaCerrada,
  PagoYaRegistradoEnPlanilla,
} from '../../../dominio/errores-de-novedad.js';
import { Planilla } from '../../../dominio/planilla.js';
import {
  IntervinientesEnMemoria,
  NovedadesEnMemoria,
  OperacionesEnMemoria,
  PlanillasEnMemoria,
  SIN_DESCANSOS,
} from '../../../pruebas/dobles-de-planillas.js';
import { AvisosDePagoDePrestacion } from '../../avisos-de-pago-de-prestacion.js';
import type { LoDebidoDeUnPeriodo } from '../../lo-debido-de-la-prestacion.js';
import type { PagoDePrestacionBuscado } from '../../puertos/puertos-de-pagos-de-prestacion.js';
import {
  RegistrarNovedadDePrestacion,
  type SolicitudDeNovedadDePrestacion,
} from './registrar-novedad-de-prestacion.js';
import { RegistrarNovedades } from './registrar-novedades.js';

const operador = operadorDePrueba();
const vista = { verMontos: true };
const TRABAJADOR = crypto.randomUUID();
const GRUPO = crypto.randomUUID();
const AGUINALDO = crypto.randomUUID();
const BONO_14 = crypto.randomUUID();
const BONO_VOLUNTARIO = crypto.randomUUID();

/** Los pagos que ya hay, para que el doble de las consultas conteste lo que haría la base de datos. */
class PagosEnMemoria {
  readonly existentes: PagoDePrestacionBuscado[] = [];
  pendientes = 0;

  async existeIgual(pago: PagoDePrestacionBuscado): Promise<boolean> {
    return this.existentes.some((otro) => JSON.stringify(otro) === JSON.stringify(pago));
  }

  async pendientesDelPeriodo(): Promise<number> {
    return this.pendientes;
  }
}

let novedades: NovedadesEnMemoria;
let planillas: PlanillasEnMemoria;
let pagos: PagosEnMemoria;
let loDebido: LoDebidoDeUnPeriodo | null;
let planillaId: string;
let registrar: RegistrarNovedadDePrestacion;

const pago = (cambios: Partial<SolicitudDeNovedadDePrestacion> = {}): SolicitudDeNovedadDePrestacion => ({
  trabajadorId: TRABAJADOR,
  conceptoId: AGUINALDO,
  fecha: '2026-12-15',
  monto: '1500',
  ...cambios,
});

const periodoGuardado = () => [...novedades.registros.values()].map((n) => n.instantanea().periodoDePrestacion);
const registrarPago = (cambios: Partial<SolicitudDeNovedadDePrestacion> = {}) =>
  registrar.ejecutar(operador, { solicitud: pago(cambios), vista, planillaId });

beforeEach(async () => {
  novedades = new NovedadesEnMemoria();
  planillas = new PlanillasEnMemoria();
  pagos = new PagosEnMemoria();
  loDebido = null;
  novedades.condiciones.set(TRABAJADOR, {
    condicionId: crypto.randomUUID(),
    localidadId: crypto.randomUUID(),
    grupoDePagoId: GRUPO,
    jornada: 'diurna',
    horasSemanales: null,
    tipoDePago: 'sueldo',
  });
  const base = { formaDeCalculo: 'monto_fijo', tipo: 'ingreso', activo: true } as const;
  novedades.conceptos.set(AGUINALDO, { ...base, naturaleza: 'aguinaldo' });
  novedades.conceptos.set(BONO_14, { ...base, naturaleza: 'bono_14' });
  novedades.conceptos.set(BONO_VOLUNTARIO, { ...base, naturaleza: 'bonificacion_voluntaria' });
  const planilla = Planilla.crear(Identificador.desde(operador.empresaId), {
    datos: {
      grupoDePagoId: GRUPO,
      tipo: 'ordinaria',
      complementaA: null,
      desde: '2026-12-01',
      hasta: '2026-12-31',
      fechaDePago: '2026-12-31',
      fechaDeDevengo: '2026-12-31',
      mesDeSeguridadSocial: '2026-12-01',
      localidadId: null,
    },
    numeracion: { numero: 12, anio: 2026 },
  });
  await planillas.agregar(planilla);
  planillaId = planilla.id.valor;
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria: new AuditoriaEnMemoria(),
    novedades,
    consultas: novedades,
    planillas,
    intervinientes: new IntervinientesEnMemoria(),
    operaciones: new OperacionesEnMemoria(),
    cifras: { parametro: async () => ({ valor: '12.0000' }) as never },
    descansos: SIN_DESCANSOS,
    reloj: new RelojFijo('2027-12-31'),
  };
  registrar = new RegistrarNovedadDePrestacion({
    consultas: novedades,
    pagos,
    avisos: new AvisosDePagoDePrestacion({
      pagos,
      loDebido: { ejecutar: async () => loDebido },
      politica: { toleranciaDeMas: async () => 1 },
      historial: { nombres: async () => new Map() },
      devengo: { de: async () => null },
    }),
    registrar: new RegistrarNovedades(dependencias),
  });
});

describe('RegistrarNovedadDePrestacion', () => {
  it('sin período propone el de la regla de la ley según la fecha y el concepto', async () => {
    await registrarPago();
    await registrarPago({ fecha: '2026-12-16', conceptoId: BONO_14, periodoDePrestacion: '2026-07-01' });

    expect(periodoGuardado()).toEqual(['2025-12-01', '2026-07-01']);
  });

  it('con período lo respeta y la fila queda en la planilla de la ficha', async () => {
    const { novedad } = await registrarPago({ periodoDePrestacion: '2024-12-01' });

    expect(novedad.periodoDePrestacion).toBe('2024-12-01');
    expect(novedad.monto).toBe('1500.00');
    expect(novedad.fecha).toBe('2026-12-15');
  });

  it('un período que no es del concepto se rechaza con las reglas de siempre', async () => {
    await expect(registrarPago({ periodoDePrestacion: '2025-07-01' })).rejects.toBeInstanceOf(NovedadInvalida);
  });

  it('un concepto que no es de aguinaldo ni de Bono 14 no sirve', async () => {
    await expect(registrarPago({ conceptoId: BONO_VOLUNTARIO })).rejects.toBeInstanceOf(ConceptoNoEsDePrestacion);
    expect(novedades.registros.size).toBe(0);
  });

  it('un concepto que no existe se informa como no encontrado', async () => {
    await expect(registrarPago({ conceptoId: crypto.randomUUID() })).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('una persona de otro grupo se rechaza', async () => {
    novedades.condiciones.set(TRABAJADOR, {
      ...novedades.condiciones.get(TRABAJADOR)!,
      grupoDePagoId: crypto.randomUUID(),
    });

    await expect(registrarPago()).rejects.toBeInstanceOf(NovedadDeOtroGrupo);
  });

  it('una fecha anterior a la planilla remite a la complementaria y al saldo inicial', async () => {
    const error = await registrarPago({ fecha: '2026-11-20' }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(PagoDeUnaPlanillaCerrada);
    expect((error as Error).message).toContain('complementaria');
    expect((error as Error).message).toContain('aguinaldo_pagado_del_periodo');
  });

  it('una fecha posterior a la planilla se rechaza con el mensaje general', async () => {
    const error = await registrarPago({ fecha: '2027-01-05' }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(NovedadFueraDelPeriodo);
    expect(error).not.toBeInstanceOf(PagoDeUnaPlanillaCerrada);
  });

  it('una planilla que no es un borrador no admite pagos', async () => {
    const calculada = Planilla.reconstruir({
      ...planillas.registros.get(planillaId)!.instantanea(),
      estado: 'calculada',
    });
    planillas.registros.set(planillaId, calculada);

    await expect(registrarPago()).rejects.toBeInstanceOf(PlanillaNoEditable);
  });

  it('un pago igual a uno ya registrado se rechaza, pero otra fecha del mismo período se acepta', async () => {
    pagos.existentes.push({
      trabajadorId: TRABAJADOR,
      conceptoId: AGUINALDO,
      fecha: '2026-12-15',
      monto: '1500',
      periodoDePrestacion: '2025-12-01',
    });

    await expect(registrarPago()).rejects.toBeInstanceOf(PagoDePrestacionRepetido);
    await expect(registrarPago({ fecha: '2026-12-20' })).resolves.toBeDefined();
  });

  it('una fila con el número de una planilla ya está registrada', async () => {
    await expect(registrarPago({ planilla: 7 })).rejects.toBeInstanceOf(PagoYaRegistradoEnPlanilla);
    expect(novedades.registros.size).toBe(0);
  });
});

describe('los avisos de un pago de prestación', () => {
  it('un pago del período cerrado no avisa nada', async () => {
    const { avisos } = await registrarPago();

    expect(avisos).toEqual([]);
  });

  it('un anticipo, un pago tardío y un período antiguo dan cada uno su aviso en la columna del período', async () => {
    const anticipo = await registrarPago({ fecha: '2026-12-15', periodoDePrestacion: '2026-12-01' });
    const tardio = await registrarPago({ fecha: '2026-12-16', periodoDePrestacion: '2024-12-01' });

    expect(anticipo.avisos.map((a) => [a.campo, a.codigo])).toEqual([
      ['periodoDePrestacion', 'anticipo_de_prestacion'],
    ]);
    expect(tardio.avisos.map((a) => a.codigo)).toEqual(['pago_tardio_de_prestacion', 'periodo_de_prestacion_antiguo']);
  });

  it('avisa el exceso sobre lo que corresponde sumando lo ya pagado y lo pendiente, sin bloquear', async () => {
    loDebido = { corresponde: 200000, yaPagado: 100000, abierto: false, finDelPeriodo: '2026-11-30' };
    pagos.pendientes = 150000;

    const { avisos, novedad } = await registrarPago();

    expect(novedad.id).toBeDefined();
    expect(avisos).toEqual([
      expect.objectContaining({ campo: 'monto', codigo: 'pago_de_prestacion_excede_lo_debido' }),
    ]);
  });

  it('no avisa exceso si lo pagado no pasa de lo que corresponde o no se pudo calcular', async () => {
    loDebido = { corresponde: 200000, yaPagado: 100000, abierto: false, finDelPeriodo: '2026-11-30' };
    pagos.pendientes = 100000;
    expect((await registrarPago()).avisos).toEqual([]);

    loDebido = null;
    pagos.pendientes = 900000;
    expect((await registrarPago({ fecha: '2026-12-16' })).avisos).toEqual([]);
  });
});
