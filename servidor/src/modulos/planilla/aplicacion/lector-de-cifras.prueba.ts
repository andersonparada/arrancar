import { describe, expect, it } from 'vitest';
import type {
  CircunscripcionDeDepartamento,
  EscalonDeSuspension,
  ParametroLegal,
  SalarioMinimo,
} from '../dominio/cifras.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import { CifrasEnMemoria } from './casos-uso/cifras-en-memoria.soporte.js';
import { LectorDeCifras } from './lector-de-cifras.js';

const misma = <F extends { vigenteDesde: string }>(a: F, b: F) => JSON.stringify(a) === JSON.stringify(b);

async function lectorConDatos() {
  const parametros = new CifrasEnMemoria<ParametroLegal>(misma);
  const salarios = new CifrasEnMemoria<SalarioMinimo>(misma);
  const circunscripciones = new CifrasEnMemoria<CircunscripcionDeDepartamento>(misma);
  const escala = new CifrasEnMemoria<EscalonDeSuspension>(misma);
  const fuente = 'prueba';
  await parametros.agregar({ clave: 'igss_laboral_pct', vigenteDesde: '2026-01-01', valor: '4.8300', fuente });
  await parametros.agregar({ clave: 'igss_laboral_pct', vigenteDesde: '2027-01-01', valor: '5.0000', fuente });
  await salarios.agregar({
    actividad: 'agricola',
    circunscripcion: 2,
    vigenteDesde: '2026-01-01',
    diario: '119.21',
    mensual: '3625.89',
    fuente,
  });
  await circunscripciones.agregar({ departamentoCodigo: '01', circunscripcion: 1, vigenteDesde: '2026-01-01', fuente });
  for (const [meses, cubiertos] of [
    [2, 1],
    [6, 2],
    [9, 4],
  ] as const) {
    await escala.agregar({
      antiguedadMinimaMeses: meses,
      comparacion: 'mayor_o_igual',
      mesesCubiertos: cubiertos,
      porcentaje: '50.0000',
      vigenteDesde: '2026-01-01',
      fuente,
    });
  }
  await escala.agregar({
    antiguedadMinimaMeses: 6,
    comparacion: 'mayor_o_igual',
    mesesCubiertos: 3,
    porcentaje: '50.0000',
    vigenteDesde: '2027-01-01',
    fuente,
  });
  return new LectorDeCifras({ parametros, salarios, circunscripciones, escala });
}

describe('LectorDeCifras', () => {
  it('lee cada parámetro según la fecha del período, no la de hoy', async () => {
    const lector = await lectorConDatos();

    expect((await lector.parametro('igss_laboral_pct', '2026-12-31')).valor).toBe('4.8300');
    expect((await lector.parametro('igss_laboral_pct', '2027-01-01')).valor).toBe('5.0000');
  });

  it('sin cifra vigente falla con un error esperado en vez de inventar una', async () => {
    const lector = await lectorConDatos();

    await expect(lector.parametro('igss_laboral_pct', '2025-12-31')).rejects.toThrow(ParametroSinVigencia);
    await expect(lector.parametro('irtra_pct', '2026-06-01')).rejects.toThrow(ParametroSinVigencia);
    await expect(lector.salarioMinimo('no_agricola', 1, '2026-06-01')).rejects.toThrow(ParametroSinVigencia);
  });

  it('lee el salario mínimo por actividad y circunscripción', async () => {
    const lector = await lectorConDatos();

    expect(await lector.salarioMinimo('agricola', 2, '2026-06-01')).toMatchObject({
      diario: '119.21',
      mensual: '3625.89',
    });
  });

  it('la circunscripción de un departamento sin dato es null (no se adivina)', async () => {
    const lector = await lectorConDatos();

    expect((await lector.circunscripcionDe('01', '2026-06-01'))?.circunscripcion).toBe(1);
    expect(await lector.circunscripcionDe('05', '2026-06-01')).toBeNull();
  });

  it('la escala trae un escalón vigente por antigüedad mínima', async () => {
    const lector = await lectorConDatos();

    const escala = await lector.escalaDeSuspension('2026-06-01');

    expect(escala.map((escalon) => escalon.antiguedadMinimaMeses).sort((a, b) => a - b)).toEqual([2, 6, 9]);
    expect(await lector.escalaDeSuspension('2025-06-01')).toEqual([]);
  });

  it('una vigencia nueva de la escala la reemplaza entera: el escalón que no trae deja de regir', async () => {
    const lector = await lectorConDatos();

    const escala = await lector.escalaDeSuspension('2027-06-01');

    expect(escala.map((escalon) => [escalon.antiguedadMinimaMeses, escalon.mesesCubiertos])).toEqual([[6, 3]]);
  });
});
