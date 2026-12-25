import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { DiasNoSePagaAUnAsalariado } from '../../../dominio/errores-de-novedad.js';
import {
  IntervinientesEnMemoria,
  NovedadesEnMemoria,
  OperacionesEnMemoria,
  PlanillasEnMemoria,
  SIN_DESCANSOS,
} from '../../../pruebas/dobles-de-planillas.js';
import type { SolicitudDeNovedad } from '../../dto/novedad.dto.js';
import { RegistrarNovedades } from './registrar-novedades.js';

const operador = operadorDePrueba();
const TRABAJADOR = crypto.randomUUID();
const JORNAL = crypto.randomUUID();
const HORAS = crypto.randomUUID();
const vista = { verMontos: true };

let novedades: NovedadesEnMemoria;
let intervinientes: IntervinientesEnMemoria;
let registrar: RegistrarNovedades;

const dias: SolicitudDeNovedad = {
  trabajadorId: TRABAJADOR,
  fecha: '2026-03-02',
  clase: 'dias',
  conceptoId: JORNAL,
  cantidad: '1',
};
const horas = (cantidad: string): SolicitudDeNovedad => ({
  trabajadorId: TRABAJADOR,
  fecha: '2026-03-02',
  clase: 'horas',
  conceptoId: HORAS,
  cantidad,
});

beforeEach(() => {
  novedades = new NovedadesEnMemoria();
  novedades.condiciones.set(TRABAJADOR, {
    condicionId: crypto.randomUUID(),
    localidadId: crypto.randomUUID(),
    grupoDePagoId: crypto.randomUUID(),
    jornada: 'diurna',
    horasSemanales: null,
    tipoDePago: 'jornal',
  });
  novedades.conceptos.set(JORNAL, { formaDeCalculo: 'por_dia', tipo: 'ingreso', activo: true });
  novedades.conceptos.set(HORAS, { formaDeCalculo: 'por_hora', tipo: 'ingreso', activo: true });
  intervinientes = new IntervinientesEnMemoria();
  registrar = new RegistrarNovedades({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria: new AuditoriaEnMemoria(),
    novedades,
    consultas: novedades,
    planillas: new PlanillasEnMemoria(),
    intervinientes,
    operaciones: new OperacionesEnMemoria(),
    cifras: { parametro: async () => ({ valor: '12.0000' }) as never },
    descansos: SIN_DESCANSOS,
    reloj: new RelojFijo('2027-12-31'),
  });
});

describe('las novedades del celular y la idempotencia', () => {
  it('sin planilla no anota intervinientes', async () => {
    await registrar.ejecutar(operador, { novedades: [dias], planillaId: null, vista });

    expect(intervinientes.anotadas).toEqual([]);
    expect(novedades.registros.size).toBe(1);
  });

  it('con la misma clave un reintento devuelve lo registrado y no lo duplica', async () => {
    const peticion = { novedades: [horas('2')], planillaId: null, vista, claveDeIdempotencia: 'clave-1' };

    const primera = await registrar.ejecutar(operador, peticion);
    const segunda = await registrar.ejecutar(operador, peticion);

    expect(segunda).toEqual(primera);
    expect(novedades.registros.size).toBe(1);
  });

  it('con otra clave, o sin clave, cada envío registra de nuevo', async () => {
    await registrar.ejecutar(operador, { novedades: [horas('2')], planillaId: null, vista, claveDeIdempotencia: 'a' });
    await registrar.ejecutar(operador, { novedades: [horas('2')], planillaId: null, vista, claveDeIdempotencia: 'b' });
    await registrar.ejecutar(operador, { novedades: [horas('2')], planillaId: null, vista });
    expect(novedades.registros.size).toBe(3);
  });
});

describe('días laborados y tipo de pago', () => {
  it('a quien cobra por jornal se le anotan días', async () => {
    await registrar.ejecutar(operador, { novedades: [dias], planillaId: null, vista });
    expect(novedades.registros.size).toBe(1);
  });

  it('a una persona con sueldo no se le anotan días laborados, pero sí sus horas extra', async () => {
    const condicion = novedades.condiciones.get(TRABAJADOR)!;
    novedades.condiciones.set(TRABAJADOR, { ...condicion, tipoDePago: 'sueldo' });

    await expect(registrar.ejecutar(operador, { novedades: [dias], planillaId: null, vista })).rejects.toBeInstanceOf(
      DiasNoSePagaAUnAsalariado,
    );
    await registrar.ejecutar(operador, { novedades: [horas('1')], planillaId: null, vista });
    expect(novedades.registros.size).toBe(1);
  });
});
