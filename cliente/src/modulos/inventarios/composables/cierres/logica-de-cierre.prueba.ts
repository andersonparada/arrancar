import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Cierre, Hallazgo } from '../../servicios/cierres.api';
import {
  cierresRecientesPrimero,
  contarHallazgos,
  detallesDeCierre,
  hallazgosOrdenados,
  mesReabrible,
  nombreDelMes,
  referenciasDelHallazgo,
  resumenDeCierre,
  textoDeReapertura,
} from './logica-de-cierre';

beforeEach(() => setActivePinia(createPinia()));

const cierre = (periodo: string, estado: Cierre['estado'] = 'cerrado', cambios: Partial<Cierre> = {}): Cierre => ({
  periodo,
  estado,
  cerradoEn: '2026-04-02T15:00:00.000Z',
  cerradoPor: '3f2a9c1e-0000-4000-8000-000000000001',
  cerradoPorNombre: 'Ana',
  reabiertoEn: null,
  reabiertoPor: null,
  reabiertoPorNombre: null,
  motivoDeReapertura: null,
  metodo: 'peps',
  regimenIsr: null,
  valorTotal: '1500.00',
  articulosConExistencia: 3,
  ...cambios,
});

const hallazgo = (cambios: Partial<Hallazgo> = {}): Hallazgo => ({
  nivel: 'aviso',
  codigo: 'x',
  mensaje: 'Algo',
  cantidad: 1,
  detalle: [],
  ...cambios,
});

describe('meses y cierres', () => {
  it('lee el mes por su nombre', () => {
    expect(nombreDelMes('2026-03-01')).toBe('Marzo 2026');
    expect(nombreDelMes('2026-12-01')).toBe('Diciembre 2026');
    expect(nombreDelMes('raro')).toBe('raro');
  });

  it('ordena del más reciente al más antiguo sin tocar la lista original', () => {
    const lista = [cierre('2026-01-01'), cierre('2026-03-01'), cierre('2026-02-01')];
    expect(cierresRecientesPrimero(lista).map((c) => c.periodo)).toEqual(['2026-03-01', '2026-02-01', '2026-01-01']);
    expect(lista[0]?.periodo).toBe('2026-01-01');
  });

  it('solo ofrece reabrir el último cerrado, sin contar los reabiertos', () => {
    expect(mesReabrible([])).toBeNull();
    expect(mesReabrible([cierre('2026-01-01'), cierre('2026-02-01')])).toBe('2026-02-01');
    expect(mesReabrible([cierre('2026-01-01'), cierre('2026-02-01', 'reabierto')])).toBe('2026-01-01');
  });

  it('el texto de reapertura dice el mes, qué pasa con la foto y que se reabre de uno en uno', () => {
    const texto = textoDeReapertura('2026-02-01');
    expect(texto).toContain('Febrero 2026');
    expect(texto).toContain('dejarán de ser vigentes');
    expect(texto).toContain('reabrir primero este');
  });
});

describe('datos de la tarjeta', () => {
  const etiquetas = (c: Cierre) => detallesDeCierre(c).map((d) => d.etiqueta);

  it('muestra la reapertura solo en los meses reabiertos', () => {
    expect(etiquetas(cierre('2026-01-01'))).not.toContain('Reabierto');
    const reabierto = cierre('2026-01-01', 'reabierto', {
      reabiertoPor: 'id-de-luis',
      reabiertoPorNombre: 'Luis',
      motivoDeReapertura: 'Error',
    });
    expect(etiquetas(reabierto)).toContain('Motivo de la reapertura');
  });

  it('sin permiso de costos no muestra el valor, y sin alcance total no muestra el conteo', () => {
    expect(etiquetas(cierre('2026-01-01'))).toContain('Valor del inventario');
    expect(etiquetas(cierre('2026-01-01', 'cerrado', { valorTotal: null }))).not.toContain('Valor del inventario');
    const sinConteo = cierre('2026-01-01', 'cerrado', { articulosConExistencia: null });
    expect(etiquetas(sinConteo)).not.toContain('Artículos con existencia');
  });

  it('muestra quién cerró y quién reabrió por su nombre, nunca por su id', () => {
    const reabierto = cierre('2026-01-01', 'reabierto', { reabiertoPor: 'id-de-luis', reabiertoPorNombre: 'Luis' });
    const valor = (etiqueta: string) => detallesDeCierre(reabierto).find((d) => d.etiqueta === etiqueta)?.valor;

    expect(valor('Cerrado')).toMatch(/ por Ana$/);
    expect(valor('Reabierto')).toMatch(/ por Luis$/);
    expect(JSON.stringify(detallesDeCierre(reabierto))).not.toContain('3f2a9c1e');
  });

  it('si no se conoce el nombre, muestra solo la fecha', () => {
    const sinNombre = cierre('2026-01-01', 'cerrado', { cerradoPorNombre: null });
    const cerrado = detallesDeCierre(sinNombre).find((d) => d.etiqueta === 'Cerrado');

    expect(cerrado?.valor).not.toContain(' por ');
    expect(cerrado?.valor).not.toContain('3f2a9c1e');
  });

  it('nombra el método de costeo en español', () => {
    const metodo = detallesDeCierre(cierre('2026-01-01')).find((d) => d.etiqueta === 'Método de costeo');
    expect(metodo?.valor).toMatch(/PEPS/);
  });
});

describe('hallazgos de la revisión', () => {
  it('pone primero los que bloquean', () => {
    const orden = hallazgosOrdenados([hallazgo({ codigo: 'a' }), hallazgo({ codigo: 'b', nivel: 'bloquea' })]);
    expect(orden.map((h) => h.codigo)).toEqual(['b', 'a']);
  });

  it('cuenta bloqueos y avisos', () => {
    const lista = [hallazgo(), hallazgo({ nivel: 'bloquea' }), hallazgo()];
    expect(contarHallazgos(lista)).toEqual({ bloqueos: 1, avisos: 2 });
  });

  it('nombra las primeras referencias y cuántas faltan', () => {
    expect(referenciasDelHallazgo(hallazgo())).toBe('');
    expect(referenciasDelHallazgo(hallazgo({ cantidad: 2, detalle: ['Recepción 1', 'Recepción 2'] }))).toBe(
      'Recepción 1, Recepción 2',
    );
    const muchas = Array.from({ length: 10 }, (_, i) => `R${i}`);
    expect(referenciasDelHallazgo(hallazgo({ cantidad: 25, detalle: muchas }))).toBe(
      'R0, R1, R2, R3, R4, R5, R6, R7 y 17 más',
    );
  });
});

describe('resumen de lo que va a pasar al cerrar', () => {
  const totales = { valorTotal: '2500.50', articulosConExistencia: 4, porTipo: [] };

  it('dice cuántos artículos y el valor', () => {
    const texto = resumenDeCierre({ periodo: '2026-03-01', totales });
    expect(texto).toContain('4 artículos');
    expect(texto).toContain('Marzo 2026');
    expect(texto).toContain('2,500.50');
  });

  it('sin permiso de costos no nombra el valor', () => {
    const texto = resumenDeCierre({ periodo: '2026-03-01', totales: { ...totales, valorTotal: null } });
    expect(texto).toBe('Se guardarán las existencias de 4 artículos al cierre de Marzo 2026.');
  });

  it('con un artículo lo dice en singular y sin existencias avisa que cierra vacío', () => {
    expect(resumenDeCierre({ periodo: '2026-03-01', totales: { ...totales, articulosConExistencia: 1 } })).toContain(
      '1 artículo ',
    );
    const vacio = resumenDeCierre({ periodo: '2026-03-01', totales: { ...totales, articulosConExistencia: 0 } });
    expect(vacio).toContain('no hay existencias');
  });
});
