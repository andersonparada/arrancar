import { describe, expect, it } from 'vitest';
import type { FoliosDelLibro } from '../servicios/impresiones.api';
import type { Periodo } from '../servicios/periodos.api';
import {
  ajustarAlLibro,
  datosDeHabilitacion,
  descripcionDelRango,
  ejercicioInicial,
  ejercicioVigente,
  ejerciciosDisponibles,
  formularioDeHabilitacion,
  formularioDeImpresionInicial,
  type FormularioDeHabilitacion,
  habilitacionIncompleta,
  opcionesDeLibros,
  opcionesDeMeses,
  ordenarImpresiones,
  problemaDelRango,
  resumenDeConfirmacion,
  textoDeFolios,
} from './edicion-de-impresion';

const folios: FoliosDelLibro = {
  libro: 'diario',
  nombreDelLibro: 'Libro Diario',
  ultimoFolio: 10,
  siguienteFolio: 11,
  habilitacion: { resolucion: 'RES-1', folioDesde: 1, folioHasta: 100 },
  foliosRestantes: 90,
  aviso: null,
};

const periodo = (ejercicio: number, mes: number, estado: Periodo['estado'] = 'abierto'): Periodo => ({
  ejercicio,
  mes,
  desde: '',
  hasta: '',
  estado,
  vecesReabierto: 0,
  definitivoPor: null,
  cerradoEn: null,
  cerradoPor: null,
  motivoDeCierre: null,
});

describe('formulario de impresión', () => {
  it('abre con el Diario detallado del año completo', () => {
    expect(formularioDeImpresionInicial(2026)).toEqual({
      libro: 'diario',
      ejercicio: 2026,
      desdeMes: 1,
      hastaMes: 12,
      modo: 'detallado',
    });
  });

  it('el Libro de Inventarios fija el ejercicio completo y quita el modo resumido', () => {
    const f = ajustarAlLibro({ ...formularioDeImpresionInicial(2026), libro: 'inventarios', modo: 'resumido' });
    expect([f.desdeMes, f.hastaMes, f.modo]).toEqual([1, 13, 'detallado']);
  });

  it('el Diario conserva su rango y su modo', () => {
    const f = ajustarAlLibro({ ...formularioDeImpresionInicial(2026), desdeMes: 3, hastaMes: 4, modo: 'resumido' });
    expect([f.desdeMes, f.hastaMes, f.modo]).toEqual([3, 4, 'resumido']);
  });

  it('avisa si el mes inicial pasa del final', () => {
    expect(problemaDelRango({ ...formularioDeImpresionInicial(2026), desdeMes: 5, hastaMes: 2 })).toMatch(/inicial/);
    expect(problemaDelRango(formularioDeImpresionInicial(2026))).toBeNull();
  });

  it('describe el rango', () => {
    const base = formularioDeImpresionInicial(2026);
    expect(descripcionDelRango({ ...base, desdeMes: 1, hastaMes: 3 })).toBe('Enero a Marzo de 2026');
    expect(descripcionDelRango({ ...base, desdeMes: 4, hastaMes: 4 })).toBe('Abril de 2026');
  });

  it('ordena los libros por nombre', () => {
    const textos = opcionesDeLibros().map((o) => o.texto);
    expect(textos).toEqual([...textos].sort((a, b) => a.localeCompare(b, 'es')));
    expect(textos).toHaveLength(4);
  });
});

describe('ejercicios y meses', () => {
  it('lista los ejercicios del más reciente al más antiguo, sin repetir', () => {
    const lista = [periodo(2025, 1), periodo(2026, 1), periodo(2026, 2), periodo(2024, 13)];
    expect(ejerciciosDisponibles(lista, 2026)).toEqual([2026, 2025, 2024]);
  });

  it('sin períodos ofrece el ejercicio actual y el anterior', () => {
    expect(ejerciciosDisponibles([], 2026)).toEqual([2026, 2025]);
  });

  it('abre con el actual y, si no existe, con el más reciente', () => {
    expect(ejercicioInicial([2026, 2025], 2026)).toBe(2026);
    expect(ejercicioInicial([2025, 2024], 2026)).toBe(2025);
  });

  it('muestra el estado de cada mes cuando se conoce', () => {
    const opciones = opcionesDeMeses([periodo(2026, 1, 'cerrado'), periodo(2026, 2, 'definitivo')], 2026);
    expect(opciones).toHaveLength(13);
    expect(opciones[0]?.texto).toBe('Enero — cerrado');
    expect(opciones[1]?.texto).toBe('Febrero — impreso');
    expect(opciones[2]?.texto).toBe('Marzo');
  });
});

describe('confirmación', () => {
  it('dice qué va a pasar con los folios, la habilitación y los meses', () => {
    const texto = resumenDeConfirmacion(formularioDeImpresionInicial(2026), folios);
    expect(texto).toContain('Libro Diario: Enero a Diciembre de 2026');
    expect(texto).toContain('Empieza en el folio 11');
    expect(texto).toContain('resolución RES-1, folios 1 a 100');
    expect(texto).toContain('definitivos');
  });

  it('sin habilitación registrada lo advierte y el resumido menciona el anexo', () => {
    const texto = resumenDeConfirmacion(
      { ...formularioDeImpresionInicial(2026), modo: 'resumido' },
      { ...folios, habilitacion: null },
    );
    expect(texto).toContain('no está registrada');
    expect(texto).toContain('anexo');
  });

  it('ordena las impresiones de la más reciente a la más antigua', () => {
    const orden = ordenarImpresiones([
      { creadoEn: '2026-01-01' },
      { creadoEn: '2026-03-01' },
      { creadoEn: '2026-02-01' },
    ]);
    expect(orden.map((i) => i.creadoEn)).toEqual(['2026-03-01', '2026-02-01', '2026-01-01']);
  });

  it('textos de folios', () => {
    expect(textoDeFolios(5, 5)).toBe('Folio 5');
    expect(textoDeFolios(5, 8)).toBe('Folios 5 a 8');
  });
});

describe('habilitación', () => {
  it('parte de lo registrado y del último folio usado', () => {
    expect(formularioDeHabilitacion(folios)).toEqual({
      resolucion: 'RES-1',
      folioDesde: '1',
      folioHasta: '100',
      ultimoFolio: '10',
    });
    expect(formularioDeHabilitacion({ ...folios, habilitacion: null }).resolucion).toBe('');
  });

  it('está incompleta si falta la resolución o un folio', () => {
    const lleno = formularioDeHabilitacion(folios);
    expect(habilitacionIncompleta(lleno)).toBe(false);
    expect(habilitacionIncompleta({ ...lleno, resolucion: '  ' })).toBe(true);
    expect(habilitacionIncompleta({ ...lleno, folioHasta: '' })).toBe(true);
  });

  it('manda el último folio solo si cambió', () => {
    const f = formularioDeHabilitacion(folios);
    expect(datosDeHabilitacion(f, folios)).toEqual({
      habilitacion: { resolucion: 'RES-1', folioDesde: 1, folioHasta: 100 },
    });
    expect(datosDeHabilitacion({ ...f, ultimoFolio: '20' }, folios).ultimoFolio).toBe(20);
  });
});

describe('ejercicioVigente', () => {
  it('conserva el ejercicio elegido tras recargar la lista', () => {
    expect(ejercicioVigente([2026, 2025], 2025, 2026)).toBe(2025);
  });
  it('vuelve al inicial si el elegido ya no existe', () => {
    expect(ejercicioVigente([2026, 2025], 2020, 2026)).toBe(2026);
  });
});

describe('habilitación con campos numéricos', () => {
  const numerico = {
    resolucion: ' R-1 ',
    folioDesde: 1,
    folioHasta: 200,
    ultimoFolio: 15,
  } as unknown as FormularioDeHabilitacion;

  it('acepta números que entrega un campo type=number', () => {
    expect(habilitacionIncompleta(numerico)).toBe(false);
    expect(datosDeHabilitacion(numerico, folios)).toEqual({
      habilitacion: { resolucion: 'R-1', folioDesde: 1, folioHasta: 200 },
      ultimoFolio: 15,
    });
  });
});

describe('los Estados Financieros de un año', () => {
  it('proponen llegar hasta el cierre, sin tocar un mes elegido antes de diciembre', () => {
    const base = { ...formularioDeImpresionInicial(2027), libro: 'estados_financieros' as const };

    expect(ajustarAlLibro(base).hastaMes).toBe(13);
    expect(ajustarAlLibro({ ...base, hastaMes: 6 }).hastaMes).toBe(6);
  });
});
