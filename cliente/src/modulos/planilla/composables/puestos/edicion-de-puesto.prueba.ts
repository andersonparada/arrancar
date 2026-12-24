import { describe, expect, it } from 'vitest';
import type { Concepto } from '../../servicios/conceptos.api';
import type { Puesto } from '../../servicios/puestos.api';
import {
  aplicarPropuesta,
  conceptosParaSumar,
  datosDePuesto,
  edicionDe,
  edicionNueva,
  type EdicionDePuesto,
} from './edicion-de-puesto';
import { unidadSegunElTipo, unidadesDelTipoDePago } from './opciones-de-puesto';

const cortador: Puesto = {
  id: 'puesto-1',
  nombre: 'Cortador de café',
  descripcion: null,
  departamentoId: null,
  departamentoNombre: null,
  actividad: 'agricola',
  tipoDePago: 'mixto',
  periodicidad: 'semanal',
  salarioBase: '110.00',
  unidadDelSalario: 'dia',
  jornada: 'diurna',
  horasSemanales: null,
  destinoDelCosto: 'produccion',
  claseDeTrabajo: 'manual',
  naturalezaDeLaLabor: 'temporal',
  conceptos: [
    {
      conceptoId: 'c-jornal',
      codigo: 'JORNAL',
      nombre: 'Jornal',
      formaDeCalculo: 'por_dia',
      valor: null,
      cantidad: null,
    },
    {
      conceptoId: 'c-destajo',
      codigo: 'DESTAJO',
      nombre: 'Destajo',
      formaDeCalculo: 'por_unidad',
      valor: '35.0000',
      cantidad: null,
    },
  ],
  conceptosDeSistema: [],
  activo: true,
};

const concepto = (datos: Partial<Concepto>): Concepto =>
  ({
    id: 'x',
    tipo: 'ingreso',
    activo: true,
    naturaleza: 'bono',
    formaDeCalculo: 'monto_fijo',
    nombre: 'Bono',
    ...datos,
  }) as Concepto;

describe('edición de puestos', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDePuesto(edicionDe(cortador), true)).toMatchObject({
      nombre: 'Cortador de café',
      descripcion: null,
      salarioBase: '110.00',
      unidadDelSalario: 'dia',
      horasSemanales: null,
      conceptos: [
        { conceptoId: 'c-jornal', valor: null, cantidad: null },
        { conceptoId: 'c-destajo', valor: '35.0000', cantidad: null },
      ],
    });
  });

  it('el destajo no manda salario ni unidad aunque hayan quedado escritos', () => {
    const edicion: EdicionDePuesto = { ...edicionDe(cortador), tipoDePago: 'destajo' };
    expect(datosDePuesto(edicion, true)).toMatchObject({ salarioBase: null, unidadDelSalario: null });
  });

  it('sin salario no hay unidad, y las horas solo van con la jornada parcial', () => {
    const edicion: EdicionDePuesto = { ...edicionDe(cortador), salarioBase: ' ', horasSemanales: '20' };
    expect(datosDePuesto(edicion, true)).toMatchObject({
      salarioBase: null,
      unidadDelSalario: null,
      horasSemanales: null,
    });
    expect(datosDePuesto({ ...edicion, jornada: 'parcial' }, true).horasSemanales).toBe('20');
  });

  it('manda el salario sin las comas de miles', () => {
    expect(datosDePuesto({ ...edicionDe(cortador), salarioBase: '3,500.00' }, true).salarioBase).toBe('3500.00');
    const edicion: EdicionDePuesto = { ...edicionDe(cortador), salarioBase: '110.50' };
    expect(datosDePuesto(edicion, true).salarioBase).toBe('110.50');
  });

  it('quien no ve montos no manda salario, unidad, valores ni cantidades', () => {
    const datos = datosDePuesto(edicionDe(cortador), false);
    expect(datos).toMatchObject({ salarioBase: null, unidadDelSalario: null });
    expect(datos.conceptos.every(({ valor, cantidad }) => valor === null && cantidad === null)).toBe(true);
  });

  it('un puesto nuevo empieza sin clase ni naturaleza: las elige quien lo escribe', () => {
    expect(edicionNueva('agricola')).toMatchObject({
      claseDeTrabajo: null,
      naturalezaDeLaLabor: null,
      actividad: 'agricola',
    });
  });

  it('la propuesta pone la clase y los conceptos de oficio, y conserva los valores ya escritos', () => {
    const edicion: EdicionDePuesto = { ...edicionDe(cortador), claseDeTrabajo: null };
    const propuesta = {
      claseDeTrabajo: 'manual' as const,
      conceptos: [{ ...cortador.conceptos[1]!, valor: null }],
      conceptosDeSistema: [],
    };
    const resultado = aplicarPropuesta(edicion, propuesta);
    expect(resultado.claseDeTrabajo).toBe('manual');
    expect(resultado.conceptos).toEqual([
      { conceptoId: 'c-destajo', codigo: 'DESTAJO', nombre: 'Destajo', valor: '35.0000', cantidad: '' },
    ]);
  });

  it('una propuesta sin clase (sueldo) no borra la que se eligió', () => {
    const edicion: EdicionDePuesto = { ...edicionDe(cortador), claseDeTrabajo: 'intelectual' };
    expect(
      aplicarPropuesta(edicion, { claseDeTrabajo: null, conceptos: [], conceptosDeSistema: [] }).claseDeTrabajo,
    ).toBe('intelectual');
  });
});

describe('unidades del salario', () => {
  it('cada tipo de pago ofrece las suyas y el destajo ninguna', () => {
    expect(unidadesDelTipoDePago('sueldo')).toEqual(['mes', 'quincena', 'semana']);
    expect(unidadesDelTipoDePago('jornal')).toEqual(['dia', 'hora']);
    expect(unidadesDelTipoDePago('destajo')).toEqual([]);
  });

  it('al cambiar el tipo se conserva la unidad que sigue sirviendo y si no, la más usual', () => {
    expect(unidadSegunElTipo('hora', 'mixto')).toBe('hora');
    expect(unidadSegunElTipo('mes', 'jornal')).toBe('dia');
    expect(unidadSegunElTipo('dia', 'destajo')).toBeNull();
  });
});

describe('conceptos que se pueden sumar al puesto', () => {
  it('solo ingresos activos que no calcula el motor ni son especie, sin repetir y por nombre', () => {
    const catalogo = [
      concepto({ id: 'a', nombre: 'Viáticos' }),
      concepto({ id: 'b', nombre: 'Anticipo', tipo: 'descuento' }),
      concepto({ id: 'c', nombre: 'Séptimo', formaDeCalculo: 'sistema' }),
      concepto({ id: 'd', nombre: 'Comida', naturaleza: 'especie_alimentos_campo' }),
      concepto({ id: 'e', nombre: 'Antiguo', activo: false }),
      concepto({ id: 'f', nombre: 'Bono de asistencia' }),
      concepto({ id: 'g', nombre: 'Ya está' }),
    ];
    const enEdicion = [{ conceptoId: 'g', codigo: 'G', nombre: 'Ya está', valor: '', cantidad: '' }];
    expect(conceptosParaSumar(catalogo, enEdicion).map((c) => c.id)).toEqual(['f', 'a']);
  });
});
