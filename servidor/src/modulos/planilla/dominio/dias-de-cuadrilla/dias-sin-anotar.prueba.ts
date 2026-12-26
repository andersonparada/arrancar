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
    horarios: [],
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

  it('el sábado con horario fijado se espera siempre, desde su vigencia, aunque las semanas sean 0', () => {
    const horario = (cambios: Partial<LoAnotado['horarios'][number]>) => ({
      ...{ id: 'h', cuadrillaId: null, diaDeLaSemana: 6, modo: 'corto' as const, horas: '4.00' },
      ...{ vigenteDesde: '2026-01-01', estado: 'vigente' as const },
      ...cambios,
    });
    const sinSemanas = { ...PERIODO, semanasDeFinDeSemana: 0 };
    const con = (...horarios: LoAnotado['horarios']) => fechasDe(loAnotado({ horarios }), 'Ana', sinSemanas);

    expect(con(horario({}))).toEqual(['2026-05-13', '2026-05-16']);
    expect(con(horario({ modo: 'todo_el_dia', horas: null }))).toEqual(['2026-05-13', '2026-05-16']);
    expect(con(horario({ modo: 'se_pregunta', horas: null }))).toEqual(['2026-05-13']);
    expect(con(horario({ vigenteDesde: '2026-05-17' }))).toEqual(['2026-05-13']);
    expect(con(horario({ estado: 'anulado' }))).toEqual(['2026-05-13']);
    expect(con(horario({}), horario({ cuadrillaId: 'mario', modo: 'se_pregunta', horas: null }))).toEqual([
      '2026-05-13',
    ]);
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

  it('no espera días anteriores al inicio de la primera cuadrilla', () => {
    const desdeElJueves = loAnotado({ cuadrillas: [cuadrilla({ vigenteDesde: '2026-05-14' })] });

    expect(diasSinAnotar(desdeElJueves, PERIODO)).toEqual({ cuadrillas: [], personas: [] });
  });

  /** La de Mario se cierra el martes 12; antes, Ana vino mucho con ella. */
  const cerradaElMartes = (cambios: Partial<LoAnotado> = {}) => {
    const antes = ['2026-05-04', '2026-05-05', '2026-05-06', '2026-05-07', '2026-05-08'];
    return loAnotado({
      cuadrillas: [cuadrilla({ vigenteHasta: '2026-05-12' })],
      asistencias: [...antes, '2026-05-11', '2026-05-12'].map((fecha) => vino('Ana', fecha)),
      dias: ['2026-05-11', '2026-05-12'].map((fecha) => dia(fecha)),
      ...cambios,
    });
  };

  it('cerrada la cuadrilla y sin otra, al de planta se le avisa lo que sigue; al temporal, no', () => {
    const temporal = cerradaElMartes({ tramos: [tramo('Ana', { tipoDeContrato: 'obra_determinada' })] });

    expect(diasSinAnotar(cerradaElMartes(), PERIODO)).toEqual({
      cuadrillas: [],
      personas: [expect.objectContaining({ cuadrillaId: null, fechas: LUNES_A_VIERNES.slice(2) })],
    });
    expect(diasSinAnotar(temporal, PERIODO).personas).toEqual([]);
  });

  it('cerrada a mitad del período, los días siguientes son de la cuadrilla con la que sigue', () => {
    const base = cerradaElMartes();
    const conJuan = ['2026-05-13', '2026-05-15'];
    const juan = cuadrilla({ id: 'juan', nombre: 'Cuadrilla de Juan', vigenteDesde: '2026-05-13' });
    const anotado = cerradaElMartes({
      cuadrillas: [...base.cuadrillas, juan],
      tramos: [tramo('Ana'), tramo('Beto')],
      asistencias: [...base.asistencias, ...conJuan.map((fecha) => vino('Ana', fecha, { cuadrillaId: 'juan' }))],
      dias: [...base.dias, ...conJuan.map((fecha) => ({ cuadrillaId: 'juan', fecha, conGente: true }))],
    });

    const resultado = diasSinAnotar(anotado, PERIODO);

    expect(resultado.cuadrillas).toEqual([{ cuadrillaId: 'juan', nombre: juan.nombre, fechas: ['2026-05-14'] }]);
    expect(resultado.personas.filter((p) => p.trabajadorId === 'Ana')).toEqual([
      expect.objectContaining({ cuadrillaId: 'juan', fechas: ['2026-05-14'] }),
    ]);
    // Beto no vino nunca: antes del cierre era de la de Mario (la única) y después, de la de Juan.
    expect(resultado.personas.filter((p) => p.trabajadorId === 'Beto')).toEqual([
      expect.objectContaining({ cuadrillaId: 'mario', fechas: LUNES_A_VIERNES.slice(0, 2) }),
      expect.objectContaining({ cuadrillaId: 'juan', fechas: LUNES_A_VIERNES.slice(2) }),
    ]);
  });

  it('al recién contratado que nunca se anotó se le avisa aunque la cuadrilla haya anotado toda la semana', () => {
    const base = loAnotado();
    const nuevo = tramo('Beto', { fechaDeInicio: '2026-05-11', vigenteDesde: '2026-05-11' });
    const anotado = { ...base, tramos: [...base.tramos, nuevo] };

    const beto = diasSinAnotar(anotado, PERIODO).personas.find((p) => p.trabajadorId === 'Beto');

    expect(beto).toEqual(expect.objectContaining({ cuadrillaId: 'mario', fechas: LUNES_A_VIERNES }));
  });

  it('sin haber venido es de la única que regía ese día; con dos, de ninguna, y solo se espera al de planta', () => {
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
      expect.objectContaining({ trabajadorId: 'Beto', cuadrillaId: 'mario', fechas: LUNES_A_VIERNES.slice(1, 3) }),
      expect.objectContaining({ trabajadorId: 'Beto', cuadrillaId: null, fechas: LUNES_A_VIERNES.slice(3) }),
    ]);
  });
});
