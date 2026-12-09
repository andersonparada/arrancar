import { describe, expect, it } from 'vitest';
import { AccesoDenegado } from '../../../core/compartido/aplicacion/errores.js';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../../core/compartido/pruebas/dobles-compartidos.js';
import type { AsuetoLaboral, EscalonDeSuspension, ParametroLegal, SalarioMinimo } from '../../dominio/cifras.js';
import { ParametroLegalInvalido } from '../../dominio/errores.js';
import { AgregarAsuetoLaboral } from './agregar-asueto-laboral.js';
import { AgregarEscalonDeSuspension } from './agregar-escalon-de-suspension.js';
import { AgregarParametroLegal } from './agregar-parametro-legal.js';
import { AgregarSalarioMinimo } from './agregar-salario-minimo.js';
import { BitacoraDeCifrasEnMemoria, CifrasEnMemoria } from './cifras-en-memoria.soporte.js';

const soporte = operadorDePrueba({ esSuperacceso: true });
const base = { fuente: 'Acuerdo de prueba' };

function escenarioDeParametros() {
  const repositorio = new CifrasEnMemoria<ParametroLegal>(
    (a, b) => a.clave === b.clave && a.vigenteDesde === b.vigenteDesde,
  );
  const bitacora = new BitacoraDeCifrasEnMemoria();
  const caso = new AgregarParametroLegal({ unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), repositorio, bitacora });
  return { repositorio, bitacora, caso };
}

const tasa = (valor: string, vigenteDesde = '2027-01-01') => ({
  ...base,
  clave: 'igss_laboral_pct' as const,
  vigenteDesde,
  valor,
});

describe('AgregarParametroLegal', () => {
  it('agrega la cifra con versión 1 y la anota en la bitácora de superacceso', async () => {
    const { caso, bitacora } = escenarioDeParametros();

    const creada = await caso.ejecutar(soporte, tasa('5.0000'));

    expect(creada).toMatchObject({ clave: 'igss_laboral_pct', version: 1, valor: '5.0000' });
    expect(bitacora.entradas).toEqual([
      {
        usuarioId: soporte.usuarioId,
        detalle: {
          tabla: 'planilla.parametros_legales',
          clave: 'igss_laboral_pct',
          vigenteDesde: '2027-01-01',
          version: 1,
          valor: '5.0000',
          anterior: null,
        },
      },
    ]);
  });

  it('una corrección con la misma vigencia lleva versión 2 y la bitácora guarda el valor anterior', async () => {
    const { caso, bitacora } = escenarioDeParametros();
    await caso.ejecutar(soporte, tasa('5.0000'));

    const corregida = await caso.ejecutar(soporte, tasa('4.9000'));

    expect(corregida.version).toBe(2);
    expect(bitacora.entradas[1]?.detalle).toMatchObject({
      version: 2,
      valor: '4.9000',
      anterior: { version: 1, valor: '5.0000' },
    });
  });

  it('una vigencia nueva toma como anterior la que regía antes', async () => {
    const { caso, bitacora } = escenarioDeParametros();
    await caso.ejecutar(soporte, tasa('5.0000', '2027-01-01'));

    await caso.ejecutar(soporte, tasa('5.5000', '2028-01-01'));

    expect(bitacora.entradas[1]?.detalle).toMatchObject({ version: 1, anterior: { vigenteDesde: '2027-01-01' } });
  });

  it('quien no es de soporte no agrega nada ni deja rastro', async () => {
    const { caso, repositorio, bitacora } = escenarioDeParametros();

    await expect(caso.ejecutar(operadorDePrueba({ esSuperacceso: false }), tasa('5.0000'))).rejects.toThrow(
      AccesoDenegado,
    );

    expect(repositorio.filas).toEqual([]);
    expect(bitacora.entradas).toEqual([]);
  });

  it('una cifra inválida no se guarda', async () => {
    const { caso, repositorio } = escenarioDeParametros();

    await expect(caso.ejecutar(soporte, tasa('-5'))).rejects.toThrow(ParametroLegalInvalido);

    expect(repositorio.filas).toEqual([]);
  });
});

describe('las otras cuatro tablas', () => {
  it('salario mínimo: la corrección se identifica por actividad, circunscripción y vigencia', async () => {
    const repositorio = new CifrasEnMemoria<SalarioMinimo>(
      (a, b) =>
        a.actividad === b.actividad && a.circunscripcion === b.circunscripcion && a.vigenteDesde === b.vigenteDesde,
    );
    const caso = new AgregarSalarioMinimo({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      repositorio,
      bitacora: new BitacoraDeCifrasEnMemoria(),
    });
    const minimo = {
      ...base,
      actividad: 'agricola' as const,
      vigenteDesde: '2027-01-01',
      diario: '130.00',
      mensual: '3954.17',
    };

    await caso.ejecutar(soporte, { ...minimo, circunscripcion: 1 });
    const otraCircunscripcion = await caso.ejecutar(soporte, { ...minimo, circunscripcion: 2 });
    const corregida = await caso.ejecutar(soporte, { ...minimo, circunscripcion: 1, diario: '130.50' });

    expect(otraCircunscripcion.version).toBe(1);
    expect(corregida.version).toBe(2);
  });

  it('escala de suspensión: valida el porcentaje', async () => {
    const caso = new AgregarEscalonDeSuspension({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      repositorio: new CifrasEnMemoria<EscalonDeSuspension>(
        (a, b) => a.antiguedadMinimaMeses === b.antiguedadMinimaMeses && a.vigenteDesde === b.vigenteDesde,
      ),
      bitacora: new BitacoraDeCifrasEnMemoria(),
    });
    const escalon = {
      ...base,
      comparacion: 'mayor_o_igual' as const,
      antiguedadMinimaMeses: 12,
      mesesCubiertos: 6,
      vigenteDesde: '2027-01-01',
    };

    await expect(caso.ejecutar(soporte, { ...escalon, porcentaje: '150' })).rejects.toThrow(ParametroLegalInvalido);
    expect((await caso.ejecutar(soporte, { ...escalon, porcentaje: '50' })).version).toBe(1);
  });

  it('asuetos laborales: la bitácora anota el efecto y lo que valía antes', async () => {
    const bitacora = new BitacoraDeCifrasEnMemoria();
    const caso = new AgregarAsuetoLaboral({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      repositorio: new CifrasEnMemoria<AsuetoLaboral>((a, b) => a.fecha === b.fecha),
      bitacora,
    });
    const asueto = {
      ...base,
      fecha: '2027-03-08',
      nombre: 'Día de la Mujer',
      medioDia: false,
      aplicaA: 'todos' as const,
    };

    await caso.ejecutar(soporte, { ...asueto, efecto: 'agrega' });
    await caso.ejecutar(soporte, { ...asueto, efecto: 'quita' });

    expect(bitacora.entradas[1]?.detalle).toMatchObject({
      tabla: 'planilla.asuetos_laborales',
      efecto: 'quita',
      version: 2,
      anterior: { efecto: 'agrega', version: 1 },
    });
  });
});
