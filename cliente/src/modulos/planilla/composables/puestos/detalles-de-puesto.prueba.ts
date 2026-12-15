import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { OcupanteDelPuesto, Puesto } from '../../servicios/puestos.api';
import {
  detallesDeLaFicha,
  detallesDeLaTarjeta,
  ordenarOcupantes,
  resumenDeOcupantes,
  textoDelConcepto,
  textoDelSalario,
} from './detalles-de-puesto';
import { SIN_FILTROS, filtrarPuestos } from './filtros-de-puestos';

const puesto = (datos: Partial<Puesto>): Puesto =>
  ({
    id: 'p',
    nombre: 'Secretaria',
    departamentoNombre: 'Oficina',
    tipoDePago: 'sueldo',
    periodicidad: 'mensual',
    salarioBase: '4000.00',
    unidadDelSalario: 'mes',
    jornada: 'diurna',
    horasSemanales: null,
    actividad: 'no_agricola',
    claseDeTrabajo: 'intelectual',
    naturalezaDeLaLabor: 'permanente',
    destinoDelCosto: 'administracion',
    descripcion: null,
    conceptos: [],
    conceptosDeSistema: [],
    activo: true,
    ...datos,
  }) as Puesto;

const ocupante = (nombre: string, ajustada: boolean): OcupanteDelPuesto => ({
  trabajadorId: nombre,
  trabajadorNombre: nombre,
  trabajadorCodigo: 'T-1',
  condicion: { id: nombre, vigenteDesde: '2026-01-01', ajustada, salarioBase: null, unidadDelSalario: null },
});

describe('textos del puesto', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('el salario lleva su unidad y sin salario es una raya', () => {
    expect(textoDelSalario(puesto({}))).toMatch(/4,000\.00.*por mes/);
    expect(textoDelSalario(puesto({ salarioBase: null, unidadDelSalario: null }))).toBe('—');
  });

  it('la tarjeta y la ficha ocultan el salario a quien no ve montos', () => {
    expect(detallesDeLaTarjeta(puesto({}), true).map((d) => d.etiqueta)).toContain('Salario');
    expect(detallesDeLaTarjeta(puesto({}), false).map((d) => d.etiqueta)).not.toContain('Salario');
    expect(detallesDeLaFicha(puesto({}), false).map((d) => d.etiqueta)).not.toContain('Salario');
  });

  it('la jornada parcial dice sus horas y las funciones salen completas', () => {
    const detalles = detallesDeLaFicha(
      puesto({ jornada: 'parcial', horasSemanales: '20.0', descripcion: 'Atiende' }),
      true,
    );
    expect(detalles.find((d) => d.etiqueta === 'Jornada')?.valor).toContain('20.0 h');
    expect(detalles.find((d) => d.etiqueta === 'Funciones')).toMatchObject({ valor: 'Atiende', largo: true });
  });

  it('un concepto sin valor dice que usa el del concepto', () => {
    expect(textoDelConcepto({ valor: null, cantidad: null })).toBe('Con el valor del concepto');
    expect(textoDelConcepto({ valor: '35.0000', cantidad: '8' })).toMatch(/valor .*35.*cantidad 8/);
  });

  it('un porcentaje se muestra con %, no como monto', () => {
    const texto = textoDelConcepto({ valor: '5.0000', cantidad: null, formaDeCalculo: 'porcentaje' });
    expect(texto).toMatch(/valor 5 ?%/);
    expect(texto).not.toMatch(/Q/);
  });

  it('un precio por unidad conserva sus decimales', () => {
    expect(textoDelConcepto({ valor: '0.3750', cantidad: null, formaDeCalculo: 'por_unidad' })).toMatch(/0\.375/);
  });
});

describe('quienes ocupan el puesto', () => {
  it('el resumen cuenta personas y condiciones ajustadas', () => {
    expect(resumenDeOcupantes([])).toBe('Nadie ocupa este puesto todavía.');
    expect(resumenDeOcupantes([ocupante('Ana', false)])).toBe('1 persona ocupa este puesto.');
    expect(resumenDeOcupantes([ocupante('Ana', true), ocupante('Beto', false)])).toBe(
      '2 personas ocupan este puesto; 1 con condiciones ajustadas.',
    );
  });

  it('se ordenan por nombre', () => {
    expect(ordenarOcupantes([ocupante('Óscar', false), ocupante('Ana', false)]).map((o) => o.trabajadorNombre)).toEqual(
      ['Ana', 'Óscar'],
    );
  });
});

describe('filtros de puestos', () => {
  const puestos = [
    puesto({ id: '1', nombre: 'Secretaria' }),
    puesto({ id: '2', nombre: 'Cortador de café', tipoDePago: 'jornal', departamentoNombre: 'Finca' }),
    puesto({ id: '3', nombre: 'Administrador', activo: false }),
  ];

  it('oculta los inactivos y ordena por nombre', () => {
    expect(filtrarPuestos(puestos, SIN_FILTROS).map((p) => p.id)).toEqual(['2', '1']);
    expect(filtrarPuestos(puestos, { ...SIN_FILTROS, conInactivos: true }).map((p) => p.id)).toEqual(['3', '2', '1']);
  });

  it('busca sin importar tildes ni mayúsculas, en el nombre y el departamento', () => {
    expect(filtrarPuestos(puestos, { ...SIN_FILTROS, texto: 'CAFE' }).map((p) => p.id)).toEqual(['2']);
    expect(filtrarPuestos(puestos, { ...SIN_FILTROS, texto: 'finca' }).map((p) => p.id)).toEqual(['2']);
  });

  it('filtra por cómo se paga', () => {
    expect(filtrarPuestos(puestos, { ...SIN_FILTROS, tipoDePago: 'sueldo' }).map((p) => p.id)).toEqual(['1']);
  });
});
