import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { ConceptoNoEsDePrestacion, NovedadInvalida } from '../../../dominio/errores-de-novedad.js';
import {
  IntervinientesEnMemoria,
  NovedadesEnMemoria,
  OperacionesEnMemoria,
  PlanillasEnMemoria,
} from '../../../pruebas/dobles-de-planillas.js';
import {
  RegistrarNovedadDePrestacion,
  type SolicitudDeNovedadDePrestacion,
} from './registrar-novedad-de-prestacion.js';
import { RegistrarNovedades } from './registrar-novedades.js';

const operador = operadorDePrueba();
const vista = { verMontos: true };
const TRABAJADOR = crypto.randomUUID();
const AGUINALDO = crypto.randomUUID();
const BONO_14 = crypto.randomUUID();
const BONO_VOLUNTARIO = crypto.randomUUID();

let novedades: NovedadesEnMemoria;
let registrar: RegistrarNovedadDePrestacion;

const pago = (cambios: Partial<SolicitudDeNovedadDePrestacion> = {}): SolicitudDeNovedadDePrestacion => ({
  trabajadorId: TRABAJADOR,
  conceptoId: AGUINALDO,
  fecha: '2026-12-15',
  monto: '1500',
  ...cambios,
});

const periodoGuardado = () => [...novedades.registros.values()].map((n) => n.instantanea().periodoDePrestacion);

beforeEach(() => {
  novedades = new NovedadesEnMemoria();
  novedades.condiciones.set(TRABAJADOR, {
    condicionId: crypto.randomUUID(),
    localidadId: crypto.randomUUID(),
    grupoDePagoId: crypto.randomUUID(),
    jornada: 'diurna',
    horasSemanales: null,
    tipoDePago: 'sueldo',
  });
  const base = { formaDeCalculo: 'monto_fijo', tipo: 'ingreso', activo: true } as const;
  novedades.conceptos.set(AGUINALDO, { ...base, naturaleza: 'aguinaldo' });
  novedades.conceptos.set(BONO_14, { ...base, naturaleza: 'bono_14' });
  novedades.conceptos.set(BONO_VOLUNTARIO, { ...base, naturaleza: 'bonificacion_voluntaria' });
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria: new AuditoriaEnMemoria(),
    novedades,
    consultas: novedades,
    planillas: new PlanillasEnMemoria(),
    intervinientes: new IntervinientesEnMemoria(),
    operaciones: new OperacionesEnMemoria(),
    cifras: { parametro: async () => ({ valor: '12.0000' }) as never },
  };
  registrar = new RegistrarNovedadDePrestacion({
    consultas: novedades,
    registrar: new RegistrarNovedades(dependencias),
  });
});

describe('RegistrarNovedadDePrestacion', () => {
  it('sin período propone el de la regla de la ley según la fecha y el concepto', async () => {
    await registrar.ejecutar(operador, { solicitud: pago(), vista });
    await registrar.ejecutar(operador, { solicitud: pago({ fecha: '2027-01-10' }), vista });
    await registrar.ejecutar(operador, { solicitud: pago({ conceptoId: BONO_14, fecha: '2026-07-10' }), vista });

    expect(periodoGuardado()).toEqual(['2025-12-01', '2025-12-01', '2025-07-01']);
  });

  it('con período lo respeta', async () => {
    const creada = await registrar.ejecutar(operador, {
      solicitud: pago({ periodoDePrestacion: '2024-12-01' }),
      vista,
    });

    expect(creada.periodoDePrestacion).toBe('2024-12-01');
    expect(creada.monto).toBe('1500.00');
    expect(creada.planillaId).toBeNull();
  });

  it('un período que no es del concepto se rechaza con las reglas de siempre', async () => {
    await expect(
      registrar.ejecutar(operador, { solicitud: pago({ periodoDePrestacion: '2025-07-01' }), vista }),
    ).rejects.toBeInstanceOf(NovedadInvalida);
  });

  it('un concepto que no es de aguinaldo ni de Bono 14 no sirve', async () => {
    await expect(
      registrar.ejecutar(operador, { solicitud: pago({ conceptoId: BONO_VOLUNTARIO }), vista }),
    ).rejects.toBeInstanceOf(ConceptoNoEsDePrestacion);
    expect(novedades.registros.size).toBe(0);
  });

  it('un concepto que no existe se informa como no encontrado', async () => {
    await expect(
      registrar.ejecutar(operador, { solicitud: pago({ conceptoId: crypto.randomUUID() }), vista }),
    ).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });
});
