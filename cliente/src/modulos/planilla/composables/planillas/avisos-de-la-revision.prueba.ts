import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { PersonaSinAnotar, RevisionDeLaPlanilla } from '../../servicios/revision.api';
import { aprobacionCerrada, datosDeAprobacion, motivosPedidos, problemasDeAprobacion } from './aprobacion-de-planilla';
import { avisosDeDias, textoDeLabores, textoDeLocalidad, textosDePrestacionesDeMas } from './avisos-de-la-revision';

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
});
