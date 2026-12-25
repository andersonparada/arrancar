import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Asignacion } from '../../servicios/asignaciones.api';
import {
  coincide,
  numeroDeAsignacion,
  resumenAntesDeAsignar,
  resumenDeAnulacionDeAsignacion,
  resumenDeAsignacion,
  comoSeEmpiezaAAsignar,
  comoVerLoPorAsignar,
} from './detalles-de-asignacion';
import { SIN_DESTINO, asignacionNueva } from './edicion-de-asignacion';

const asignacion = (cambios: Partial<Asignacion> = {}): Asignacion => ({
  id: 'a',
  anio: 2026,
  numero: 4,
  fecha: '2026-12-01',
  fechaDelOrigen: '2026-12-01',
  localidadId: 'l',
  cicloId: 'c',
  cicloCodigo: 'MIL-1',
  rubroId: 'r',
  rubroNombre: 'Semilla',
  origen: 'linea_de_compra',
  contratoId: null,
  mes: null,
  cantidad: null,
  articuloId: null,
  valorUnitario: null,
  unidad: null,
  porcentajeDeCosecha: null,
  monto: '125.50',
  observaciones: null,
  estado: 'vigente',
  fechaDeAnulacion: null,
  motivoDeAnulacion: null,
  avisos: [],
  ...cambios,
});

const nombres = { ciclo: 'MIL-1 · Milpa', localidad: 'Finca norte', rubro: 'Semilla' };

describe('detalles de una asignación', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('numera por año', () => {
    expect(numeroDeAsignacion(asignacion())).toBe('2026-4');
  });

  it('muestra a dónde fue y, si se anuló, por qué', () => {
    const etiquetas = (a: Asignacion) => resumenDeAsignacion(a).map(({ etiqueta }) => etiqueta);
    expect(etiquetas(asignacion())).not.toContain('Motivo de la anulación');
    expect(etiquetas(asignacion({ estado: 'anulada', motivoDeAnulacion: 'Error' }))).toContain(
      'Motivo de la anulación',
    );
    expect(resumenDeAsignacion(asignacion({ cicloId: null, cicloCodigo: null }))[1]?.valor).toBe('Bolsa común');
  });

  it('dice qué pasa al anular', () => {
    expect(resumenDeAnulacionDeAsignacion(asignacion())).toContain('el ciclo MIL-1');
    expect(resumenDeAnulacionDeAsignacion(asignacion({ cicloCodigo: null }))).toContain('la bolsa común');
  });
});

describe('resumen antes de asignar', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const origen = {
    tipo: 'linea' as const,
    linea: {
      lineaId: 'l',
      documentoId: 'd',
      numeroDeLinea: 1,
      documento: 'F-1',
      fecha: '2026-12-01',
      proveedorNombre: 'P',
      conceptoId: 'c',
      conceptoNombre: 'Semilla',
      descripcion: null,
      costo: '500.00',
      asignado: '0.00',
      porAsignar: '500.00',
      sinFactura: false,
      yaContado: null,
    },
  };

  it('dice cuánto queda por asignar', () => {
    const edicion = { ...asignacionNueva(origen, SIN_DESTINO), monto: '200' };
    const texto = resumenAntesDeAsignar(edicion, nombres);
    expect(texto).toContain('al ciclo MIL-1 · Milpa');
    expect(texto).toContain('por asignar de esta línea');
  });

  it('avisa cuando queda totalmente asignado y nombra la bolsa', () => {
    const edicion = { ...asignacionNueva(origen, SIN_DESTINO), destino: 'bolsa' as const };
    const texto = resumenAntesDeAsignar(edicion, nombres);
    expect(texto).toContain('bolsa común de Finca norte');
    expect(texto).toContain('totalmente asignado');
  });

  it('no dice nada con un monto inválido', () => {
    expect(resumenAntesDeAsignar({ ...asignacionNueva(origen, SIN_DESTINO), monto: 'x' }, nombres)).toBe('');
  });
});

describe('búsqueda en la bandeja', () => {
  it('ignora mayúsculas y tildes y deja pasar todo si no se escribe nada', () => {
    expect(coincide('', ['Cualquier cosa'])).toBe(true);
    expect(coincide('FERTILIZANTES', ['Fertilizántes del Norte'])).toBe(true);
    expect(coincide('flete', ['Semilla', null])).toBe(false);
  });

  it('en una renta que se paga con cosecha dice el mes, la cantidad y el precio con su unidad, y el porcentaje', () => {
    const renta = asignacion({
      origen: 'renta_en_especie',
      contratoId: 'c1',
      mes: '2026-03-01',
      cantidad: '10.0000',
      valorUnitario: '250.000000',
      unidad: 'Quintal',
      porcentajeDeCosecha: '25.00',
    });
    const detalles = resumenDeAsignacion(renta);
    const de = (etiqueta: string) => detalles.find((detalle) => detalle.etiqueta === etiqueta)?.valor;

    expect(de('Viene de')).toBe('Renta que se paga con cosecha');
    expect(de('Mes de la renta')).toBe('Marzo de 2026');
    expect(de('Cantidad')).toContain('Quintal');
    expect(de('Precio por Quintal')).toContain('250');
    expect(de('Porcentaje pactado')).toBe('25 % de la cosecha');
    expect(resumenDeAnulacionDeAsignacion(renta)).toContain('se puede anotar de nuevo');
  });
});

describe('textos de asignar costos según los módulos', () => {
  const con =
    (...claves: string[]) =>
    (clave: string) =>
      claves.includes(clave);

  it('nombra solo lo que la empresa lleva', () => {
    expect(comoVerLoPorAsignar(con('bancos'))).toContain('poder ver Bancos.');
    expect(comoVerLoPorAsignar(con('bancos'))).not.toContain('Libro de compras');
    expect(comoSeEmpiezaAAsignar(con('libro-de-compras'))).toContain('una compra al costo');
    expect(comoSeEmpiezaAAsignar(con('libro-de-compras', 'bancos'))).toContain('una compra o un pago');
  });

  it('sin ninguno lleva a la renta que se paga con cosecha', () => {
    expect(comoSeEmpiezaAAsignar(con())).toMatch(/Se empieza desde Renta que se paga con cosecha/);
  });
});
