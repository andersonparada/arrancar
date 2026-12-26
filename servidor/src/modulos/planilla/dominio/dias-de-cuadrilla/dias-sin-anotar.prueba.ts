import { describe, expect, it } from 'vitest';
import type * as tipos from './dias-sin-anotar.tipos.js';
import { diasSinAnotar, type LoAnotado, type PeriodoPorRevisar } from './dias-sin-anotar.js';

// La semana del lunes 11 al domingo 17 de mayo de 2026.
const PERIODO: PeriodoPorRevisar = {
  desde: '2026-05-11',
  hasta: '2026-05-17',
  semanasDeFinDeSemana: 4,
  asuetosDe: () => [],
};
const LUNES_A_VIERNES = ['2026-05-11', '2026-05-12', '2026-05-13', '2026-05-14', '2026-05-15'];

const tramo = (trabajadorId: string, cambios: Partial<tipos.TramoDeCondicion> = {}): tipos.TramoDeCondicion => ({
  ...{ trabajadorId, nombre: trabajadorId, localidadId: 'finca', esMadre: false, fechaAncla: '2026-01-05' },
  ...{ fechaDeInicio: '2026-01-01', fechaDeFin: null, vigenteDesde: '2026-01-01', vigenteHasta: null },
  ...{ tipoDePago: 'jornal', tipoDeContrato: 'indefinido' },
  ...cambios,
});

const vino = (trabajadorId: string, fecha: string, cambios: Partial<tipos.AsistenciaAnotada> = {}) => ({
  ...{ trabajadorId, cuadrillaId: 'mario', fecha, situacion: 'presente' as const, parte: 1, conCausa: false },
  ...cambios,
});

const mario = { id: 'mario', nombre: 'Cuadrilla de Mario', localidadId: 'finca' };
const cuadrilla = (cambios: Partial<tipos.CuadrillaQueAnota> = {}): tipos.CuadrillaQueAnota => ({
  ...{ ...mario, vigenteDesde: '2026-01-01', vigenteHasta: null },
  ...cambios,
});

const dia = (fecha: string, conGente = true) => ({ cuadrillaId: 'mario', fecha, conGente });

/** La cuadrilla de Mario anotó de lunes a viernes menos el miércoles; Ana vino esos cuatro días. */
function loAnotado(cambios: Partial<LoAnotado> = {}): LoAnotado {
  const anotados = LUNES_A_VIERNES.filter((fecha) => fecha !== '2026-05-13');
  return {
    cuadrillas: [cuadrilla()],
    tramos: [tramo('Ana')],
    asistencias: anotados.map((fecha) => vino('Ana', fecha)),
    dias: anotados.map((fecha) => dia(fecha)),
    aMano: [],
    ...cambios,
  };
}

const fechasDe = (anotado: LoAnotado, nombre = 'Ana', periodo = PERIODO) =>
  diasSinAnotar(anotado, periodo).personas.find((p) => p.trabajadorId === nombre)?.fechas ?? [];

describe('los días sin anotar', () => {
  it('el día en blanco de toda la cuadrilla sale por cuadrilla, sin sábado ni domingo que no trabaja', () => {
    const resultado = diasSinAnotar(loAnotado(), PERIODO);

    expect(resultado.cuadrillas).toEqual([
      { cuadrillaId: 'mario', nombre: 'Cuadrilla de Mario', fechas: ['2026-05-13'] },
    ]);
    expect(fechasDe(loAnotado())).toEqual(['2026-05-13']);
  });

  it('cuenta el sábado si la cuadrilla trabajó uno en las últimas semanas, y no con cero semanas', () => {
    const conSabado = loAnotado();
    const anotado = { ...conSabado, dias: [...conSabado.dias, dia('2026-05-02')] };

    expect(fechasDe(anotado)).toEqual(['2026-05-13', '2026-05-16']);
    expect(fechasDe(anotado, 'Ana', { ...PERIODO, semanasDeFinDeSemana: 0 })).toEqual(['2026-05-13']);
  });

  it('el medio día sin decir por qué cuenta; con causa, con permiso o cubierto por una novedad, no', () => {
    const conMartes = (cambios: Partial<tipos.AsistenciaAnotada>) => {
      const base = loAnotado();
      const otras = base.asistencias.filter((a) => a.fecha !== '2026-05-12');
      return { ...base, asistencias: [...otras, vino('Ana', '2026-05-12', cambios)] };
    };
    const cubierto = loAnotado({ aMano: [{ trabajadorId: 'Ana', fecha: '2026-05-13', dias: 1 }] });

    expect(fechasDe(conMartes({ parte: 0.5 }))).toEqual(['2026-05-12', '2026-05-13']);
    expect(fechasDe(conMartes({ parte: 0.5, conCausa: true }))).toEqual(['2026-05-13']);
    expect(fechasDe(conMartes({ parte: 0, situacion: 'no_le_tocaba' }))).toEqual(['2026-05-13']);
    expect(fechasDe(cubierto)).toEqual([]);
  });

  it('a quien es de planta se le avisa sin un solo día en el período; al temporal, solo si viene seguido', () => {
    const antes = [vino('Beto', '2026-05-08'), vino('Carla', '2026-05-08')];
    const base = loAnotado();
    const anotado = loAnotado({
      tramos: [tramo('Ana'), tramo('Beto'), tramo('Carla', { tipoDeContrato: 'obra_determinada' })],
      asistencias: [...base.asistencias, ...antes],
    });

    expect(fechasDe(anotado, 'Beto')).toEqual(LUNES_A_VIERNES);
    expect(fechasDe(anotado, 'Carla')).toEqual([]);
  });

  it('el sueldo fijo no sale, y «Nadie trabajó» cuenta como anotado', () => {
    const sueldo = loAnotado({ tramos: [tramo('Ana', { tipoDePago: 'sueldo' })] });
    const base = loAnotado();
    const nadie = { ...base, dias: [...base.dias, dia('2026-05-13', false)] };

    expect(diasSinAnotar(sueldo, PERIODO).personas).toEqual([]);
    expect(diasSinAnotar(nadie, PERIODO)).toEqual({ cuadrillas: [], personas: [] });
  });

  it('quien tiene el día explicado por otro lado no calla el aviso de la cuadrilla', () => {
    const base = loAnotado();
    const conLosTres = loAnotado({
      tramos: [tramo('Ana'), tramo('Beto'), tramo('Carla')],
      asistencias: [...base.asistencias, vino('Carla', '2026-05-13', { cuadrillaId: 'otra' })],
      aMano: [{ trabajadorId: 'Beto', fecha: '2026-05-11', dias: 5 }],
    });
    const anotado = { ...conLosTres, asistencias: [...conLosTres.asistencias, vino('Carla', '2026-05-08')] };

    expect(diasSinAnotar(anotado, PERIODO).cuadrillas).toEqual([expect.objectContaining({ fechas: ['2026-05-13'] })]);
    expect(fechasDe(anotado, 'Beto')).toEqual([]);
  });

  it('no espera días fuera de la vigencia de la cuadrilla', () => {
    const desdeElJueves = loAnotado({ cuadrillas: [cuadrilla({ vigenteDesde: '2026-05-14' })] });
    const hastaElMartes = loAnotado({ cuadrillas: [cuadrilla({ vigenteHasta: '2026-05-12' })] });

    expect(diasSinAnotar(desdeElJueves, PERIODO)).toEqual({ cuadrillas: [], personas: [] });
    expect(diasSinAnotar(hastaElMartes, PERIODO)).toEqual({ cuadrillas: [], personas: [] });
  });

  it('al recién contratado que nunca se anotó se le avisa aunque la cuadrilla haya anotado toda la semana', () => {
    const base = loAnotado();
    const nuevo = tramo('Beto', { fechaDeInicio: '2026-05-11', vigenteDesde: '2026-05-11' });
    const anotado = { ...base, tramos: [...base.tramos, nuevo] };

    const beto = diasSinAnotar(anotado, PERIODO).personas.find((p) => p.trabajadorId === 'Beto');

    expect(beto).toEqual(expect.objectContaining({ cuadrillaId: 'mario', fechas: LUNES_A_VIERNES }));
  });

  it('con dos cuadrillas en su finca avisa sin cuadrilla al de planta, desde que empezó la primera', () => {
    const dos = [
      cuadrilla({ vigenteDesde: '2026-05-12' }),
      cuadrilla({ id: 'juan', nombre: 'Cuadrilla de Juan', vigenteDesde: '2026-05-14' }),
    ];
    const anotado = loAnotado({
      cuadrillas: dos,
      tramos: [tramo('Beto'), tramo('Carla', { tipoDeContrato: 'obra_determinada' })],
      asistencias: [],
    });

    expect(diasSinAnotar(anotado, PERIODO).personas).toEqual([
      expect.objectContaining({ trabajadorId: 'Beto', cuadrillaId: null, fechas: LUNES_A_VIERNES.slice(1) }),
    ]);
  });
});
