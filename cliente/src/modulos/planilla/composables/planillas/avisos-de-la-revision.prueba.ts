import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { PersonaSinAnotar, RevisionDeLaPlanilla } from '../../servicios/revision.api';
import { aprobacionCerrada, datosDeAprobacion, motivosPedidos, problemasDeAprobacion } from './aprobacion-de-planilla';
import {
  avisosDeDias,
  textoDeLabores,
  textoDeLoTolerado,
  textoDeLocalidad,
  textosDePrestacionesDeMas,
} from './avisos-de-la-revision';

const persona = (nombre: string, fechas: string[], tipoDePago = 'jornal') => ({
  ...{ trabajadorId: nombre, nombre, cuadrillaId: 'c1', tipoDePago, fechas },
});

const revision = (personas: PersonaSinAnotar[]): RevisionDeLaPlanilla => ({
  diasSinAnotar: {
    cuadrillas: [{ cuadrillaId: 'c1', nombre: 'Cuadrilla de Mario', fechas: ['2026-12-23', '2026-12-26'] }],
    personas,
  },
  exigeMotivoDeDias: true,
  laboresSinDestino: [],
  personasSinIgss: [],
  exigeMotivoSinIgss: true,
  localidadesSinDepartamento: [],
});

describe('los avisos antes de aprobar', () => {
  it('dice los días de la cuadrilla y no los repite en cada persona', () => {
    const avisos = avisosDeDias(revision([persona('Pedro', ['2026-12-23', '2026-12-24', '2026-12-26'])]));

    expect(avisos.map((a) => a.texto)).toEqual([
      'Cuadrilla de Mario: nada anotado el miércoles 23 y el sábado 26.',
      'Pedro no tiene nada anotado el jueves 24. Ese día no se le está pagando y puede bajarle el séptimo.',
    ]);
    expect(avisos[1]!.fecha).toBe('2026-12-24');
  });

  it('al de sueldo mixto le dice que se está pagando completo', () => {
    const [, aviso] = avisosDeDias(revision([persona('Ana', ['2026-12-23', '2026-12-26'], 'mixto')]));

    expect(aviso!.texto).toBe(
      'Ana tiene 2 días sin trabajo ni ausencia anotados. Su sueldo se está pagando completo: si faltó, registre la ausencia.',
    );
  });

  it('dice que no se sabe la cuadrilla, sin dar día que abrir a ninguna', () => {
    const suelto = { ...persona('Beto', ['2026-12-24']), cuadrillaId: null };

    const [, aviso] = avisosDeDias(revision([suelto]));

    expect(aviso).toMatchObject({
      cuadrillaId: null,
      texto:
        'Beto no tiene nada anotado el jueves 24 y no se sabe con qué cuadrilla trabaja. Ese día no se le está pagando y puede bajarle el séptimo.',
    });
  });

  it('quien cambió de cuadrilla sale una vez por cada una, con clave propia', () => {
    const antes = persona('Ana', ['2026-12-21']);
    const despues = { ...persona('Ana', ['2026-12-24']), cuadrillaId: null };

    const claves = avisosDeDias(revision([antes, despues])).map((a) => a.clave);

    expect(new Set(claves).size).toBe(claves.length);
    expect(claves).toHaveLength(3);
  });

  it('nombra las labores que no van a ninguna siembra y la localidad que detiene', () => {
    expect(textoDeLabores([])).toBeNull();
    expect(textoDeLabores(['Chapeo', 'Corte'])).toBe(
      'Chapeo y Corte no van a ninguna siembra: su costo no llegará al cultivo.',
    );
    expect(textoDeLocalidad({ nombre: 'La Vega', personas: 3 })).toContain('le toca a 3 personas');
  });
});

describe('aguinaldo o Bono 14 de más (PL-20b)', () => {
  const revision = {
    diasSinAnotar: { cuadrillas: [], personas: [] },
    exigeMotivoDeDias: false,
    laboresSinDestino: [],
    personasSinIgss: [],
    exigeMotivoSinIgss: false,
    localidadesSinDepartamento: [],
    prestacionesDeMas: [{ trabajadorId: 't', nombre: 'Ana', prestacion: 'bono_14' as const, periodo: '2026-07-01' }],
    exigeMotivoPrestacionDeMas: true,
  };

  beforeEach(() => setActivePinia(createPinia()));

  it('dice a quién y de qué período, sin cifras', () => {
    const [aviso] = textosDePrestacionesDeMas(revision);
    expect(aviso?.texto).toContain('Ana: el Bono 14');
    expect(aviso?.texto).not.toContain('Q');
  });

  it('sin con qué calcular dice que ya hay pagos, no que pasa de lo que corresponde', () => {
    const [exceso] = revision.prestacionesDeMas;
    const [aviso] = textosDePrestacionesDeMas({ ...revision, prestacionesDeMas: [{ ...exceso!, sinCalculo: true }] });
    expect(aviso?.texto).toContain('ya tiene pagos');
    expect(aviso?.texto).not.toContain('pasa de');
  });

  it('pide el motivo solo si la empresa lo exige, y lo manda', () => {
    const pedidos = motivosPedidos(null, null, revision);
    expect(pedidos.prestacionDeMas).toBe(true);
    expect(motivosPedidos(null, null, { ...revision, exigeMotivoPrestacionDeMas: false }).prestacionDeMas).toBeFalsy();
    const edicion = { ...aprobacionCerrada(), motivoPrestacionDeMas: ' Pacto de la finca ' };
    expect(problemasDeAprobacion(edicion, pedidos)).toEqual({});
    expect(datosDeAprobacion(edicion, pedidos).motivoPrestacionDeMas).toBe('Pacto de la finca');
  });

  const [base] = revision.prestacionesDeMas;
  const delComputo = { ...base!, deComputo: true, corresponde: '214.41', pagado: '600.00' };
  const textoDe = (exceso: object, exigeMotivoPrestacionDeMas = true) =>
    textosDePrestacionesDeMas({
      ...revision,
      exigeMotivoPrestacionDeMas,
      prestacionesDeMas: [exceso as typeof delComputo],
    })[0]!.texto;

  it('lo que el finiquito no descontó se dice con la diferencia, sin sugerir un anticipo nuevo', () => {
    const texto = textoDe(delComputo);
    expect(texto).toContain('214.41');
    expect(texto).toContain('600.00');
    expect(texto).toContain('385.59 de más que no se descontaron');
    expect(texto).toContain('no lo registre como anticipo nuevo');
    expect(texto).toMatch(/Escriba el motivo para aprobar\.$/);
    expect(textoDe(delComputo, false)).not.toContain('Escriba el motivo');
  });

  it('sin cifras del servidor, el mismo aviso sin montos', () => {
    const texto = textoDe({ ...base!, deComputo: true });
    expect(texto).toContain('la diferencia no se descontó');
    expect(texto).not.toMatch(/\d+\.\d{2}/);
  });

  it('de una línea agrega lo pagado y lo que corresponde; de antes del ingreso, la fecha', () => {
    expect(textoDe({ ...delComputo, deComputo: false })).toMatch(/600\.00 de .*214\.41\)\.$/);
    const antes = textoDe({ ...delComputo, deComputo: false, ingreso: '2027-01-05' });
    expect(antes).toContain('anterior a su ingreso (05/01/2027)');
    expect(antes).toContain('0.00. Corríjalo o escriba por qué lo aprueba.');
  });

  const tolerada = (trabajadorId: string, pagado?: string, corresponde?: string) => ({
    ...base!,
    trabajadorId,
    tolerada: true,
    ...(pagado && { pagado, corresponde }),
  });

  it('lo tolerado no pide motivo y sale en un solo renglón con el total', () => {
    const prestacionesDeMas = [tolerada('a', '319.49', '317.99'), tolerada('b', '316.42', '315.38')];
    const conTolerado = { ...revision, prestacionesDeMas };

    expect(motivosPedidos(null, null, conTolerado).prestacionDeMas).toBeFalsy();
    expect(textosDePrestacionesDeMas(conTolerado)).toEqual([]);
    expect(textoDeLoTolerado(conTolerado)).toMatch(
      /^Aguinaldo y Bono 14: a 2 personas se les paga un poco más de lo calculado \(Q\s?2\.54 en total\)\. No necesita motivo\.$/,
    );
  });

  it('sin cifras no dice el total, y lo que sí pasa de la tolerancia sigue pidiendo motivo', () => {
    const mezcla = { ...revision, prestacionesDeMas: [tolerada('a'), base!] };

    expect(textoDeLoTolerado(mezcla)).toBe(
      'Aguinaldo y Bono 14: a 1 persona se le paga un poco más de lo calculado. No necesita motivo.',
    );
    expect(motivosPedidos(null, null, mezcla).prestacionDeMas).toBe(true);
    expect(textosDePrestacionesDeMas(mezcla)).toHaveLength(1);
    expect(textoDeLoTolerado(revision)).toBeNull();
  });
});
