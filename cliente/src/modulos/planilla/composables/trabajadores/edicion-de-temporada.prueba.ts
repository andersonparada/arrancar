import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Trabajador } from '../../servicios/trabajadores.api';
import {
  alternarPersona,
  avisosDeLaTemporada,
  conCausaPropia,
  datosDeTemporada,
  desmarcarTodas,
  idsElegidos,
  marcarTodas,
  pendientesDeCausa,
  personasParaTerminar,
  personasQueNoCalzan,
  problemasDeTemporada,
  quitarDelLote,
  resumenDeTemporada,
  temporadaNueva,
} from './edicion-de-temporada';

beforeEach(() => setActivePinia(createPinia()));

const lleno = () => ({
  ...temporadaNueva(),
  fechaDeFin: '2026-06-14',
  confirmoSinInamovilidad: true,
  elegidas: { a: true, b: true } as Record<string, true>,
});

describe('marcar personas', () => {
  it('alternar marca y desmarca, y al desmarcar olvida su causa propia y su aviso', () => {
    let edicion = alternarPersona(temporadaNueva(), 'a');
    expect(idsElegidos(edicion)).toEqual(['a']);
    edicion = { ...conCausaPropia(edicion, 'a', 'mutuo_acuerdo'), sinCalzar: ['a'] };
    edicion = alternarPersona(edicion, 'a');
    expect(idsElegidos(edicion)).toEqual([]);
    expect(edicion.causasPorTrabajador).toEqual({});
    expect(edicion.sinCalzar).toEqual([]);
  });

  it('marcar todas suma sin soltar las que ya estaban y desmarcar todas las quita', () => {
    const edicion = marcarTodas(alternarPersona(temporadaNueva(), 'x'), ['a', 'b']);
    expect(idsElegidos(edicion).sort()).toEqual(['a', 'b', 'x']);
    expect(idsElegidos(desmarcarTodas(edicion, ['a', 'b']))).toEqual(['x']);
  });
});

describe('causa por persona', () => {
  it('una causa igual a la del lote no se guarda como propia', () => {
    const edicion = conCausaPropia(lleno(), 'a', 'fin_de_plazo_u_obra');
    expect(edicion.causasPorTrabajador).toEqual({});
  });

  it('quien el servidor marcó sigue pendiente hasta que se le cambia la causa o se quita', () => {
    const marcado = { ...lleno(), sinCalzar: ['a'] };
    expect(pendientesDeCausa(marcado)).toEqual(['a']);
    expect(pendientesDeCausa(conCausaPropia(marcado, 'a', 'mutuo_acuerdo'))).toEqual([]);
    expect(pendientesDeCausa(quitarDelLote(marcado, 'a'))).toEqual([]);
  });

  it('personasQueNoCalzan lee los identificadores de los detalles del error y tolera otras formas', () => {
    expect(personasQueNoCalzan({ trabajadores: ['a', 'b', 3] })).toEqual(['a', 'b']);
    expect(personasQueNoCalzan(null)).toEqual([]);
    expect(personasQueNoCalzan([{ campo: 'x' }])).toEqual([]);
  });
});

describe('validar y armar el envío', () => {
  it('pide fecha, personas y la casilla de inamovilidad', () => {
    const problemas = problemasDeTemporada(temporadaNueva());
    expect(Object.keys(problemas).sort()).toEqual(['confirmoSinInamovilidad', 'fechaDeFin', 'personas']);
  });

  it('con todo completo no hay problemas, pero con una persona sin causa que le sirva sí', () => {
    expect(problemasDeTemporada(lleno())).toEqual({});
    expect(problemasDeTemporada({ ...lleno(), sinCalzar: ['b'] }).personas).toContain('cámbieles la causa');
  });

  it('manda la causa propia solo de quienes siguen en el lote', () => {
    const edicion = conCausaPropia(conCausaPropia(lleno(), 'a', 'mutuo_acuerdo'), 'z', 'renuncia');
    const datos = datosDeTemporada(edicion);
    expect(datos.trabajadorIds).toEqual(['a', 'b']);
    expect(datos.causaDeFin).toBe('fin_de_plazo_u_obra');
    expect(datos.causasPorTrabajador).toEqual({ a: 'mutuo_acuerdo' });
    expect(datosDeTemporada(lleno()).causasPorTrabajador).toBeUndefined();
  });

  it('el resumen dice cuántas personas, la fecha, la causa y que es todo o nada', () => {
    const resumen = resumenDeTemporada(conCausaPropia(lleno(), 'a', 'renuncia'));
    expect(resumen).toContain('2 personas');
    expect(resumen).toContain('Fin del plazo o de la obra');
    expect(resumen).toContain('1 con otra causa');
    expect(resumen).toContain('todo o nada');
  });
});

describe('resultado y lista', () => {
  it('agrupa los avisos por código con los nombres ordenados', () => {
    const nombres: Record<string, string> = { a: 'Zoila', b: 'Ana' };
    const grupos = avisosDeLaTemporada(
      {
        terminadas: ['a', 'b'],
        yaTerminadas: [],
        avisos: [
          { trabajadorId: 'a', codigo: 'terminacion_con_posible_inamovilidad' },
          { trabajadorId: 'b', codigo: 'terminacion_con_posible_inamovilidad' },
        ],
      },
      (id) => nombres[id] ?? id,
    );
    expect(grupos).toEqual([{ codigo: 'terminacion_con_posible_inamovilidad', nombres: ['Ana', 'Zoila'] }]);
  });

  it('personasParaTerminar deja solo activas, del grupo y que coinciden, por nombre', () => {
    const persona = (nombre: string, extra: Partial<Trabajador>) =>
      ({ id: nombre, nombre, codigo: 'C', activo: true, grupoDePagoId: 'g1', ...extra }) as Trabajador;
    const lista = [
      persona('Óscar', {}),
      persona('Ana', {}),
      persona('Baja', { activo: false }),
      persona('Otro grupo', { grupoDePagoId: 'g2' }),
    ];
    expect(personasParaTerminar(lista, { grupoDePagoId: 'g1', texto: '' }).map((t) => t.nombre)).toEqual([
      'Ana',
      'Óscar',
    ]);
    expect(personasParaTerminar(lista, { grupoDePagoId: null, texto: 'oscar' }).map((t) => t.nombre)).toEqual([
      'Óscar',
    ]);
  });
});
