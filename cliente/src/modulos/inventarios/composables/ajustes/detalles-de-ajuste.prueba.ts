import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';
import {
  admiteSoportes,
  detallesDeLaFichaDeAjuste,
  detallesDeLaTarjetaDeAjuste,
  lineasSinArchivo,
  resumenDeLineas,
  tituloDeAjuste,
} from './detalles-de-ajuste';
import { resumenDeAjuste } from './textos-de-ajuste';
import { ajusteNuevo, lineaDeAjusteNueva } from './edicion-de-ajuste';

const linea = (datos: Partial<LineaDeAjuste> = {}): LineaDeAjuste => ({
  id: 'l1',
  articuloId: 'a1',
  articuloCodigo: 'MAIZ',
  articuloNombre: 'Maíz',
  loteId: null,
  loteCodigo: null,
  cantidad: '-3.0000',
  unidadBaseNombre: 'Quintal',
  causa: 'robo_o_hurto',
  movimientoDeOrigenId: null,
  soporteNumero: null,
  tieneArchivo: false,
  costoTotal: null,
  requiereFactura: false,
  observacion: null,
  ...datos,
});

const ajuste = (datos: Partial<Ajuste> = {}): Ajuste => ({
  id: 'j1',
  numero: 7,
  fecha: '2026-11-20',
  bodegaId: 'b1',
  bodegaNombre: 'Principal',
  estado: 'por_aprobar',
  observaciones: null,
  aprobadoEn: null,
  rechazadoEn: null,
  motivoDeRechazo: null,
  motivoDeAnulacion: null,
  documentoId: null,
  requiereFactura: false,
  avisos: [],
  lineas: [linea()],
  ...datos,
});

beforeEach(() => setActivePinia(createPinia()));

describe('detalles de un ajuste', () => {
  it('el título lleva el número', () => {
    expect(tituloDeAjuste(ajuste())).toBe('Ajuste n.º 7');
  });

  it('el resumen cuenta faltantes y sobrantes', () => {
    expect(resumenDeLineas([linea()])).toBe('1 faltante');
    expect(resumenDeLineas([linea(), linea({ cantidad: '2.0000' }), linea({ cantidad: '1.0000' })])).toBe(
      '1 faltante y 2 sobrantes',
    );
  });

  it('la tarjeta avisa si requiere factura y la ficha muestra el motivo del rechazo', () => {
    expect(detallesDeLaTarjetaDeAjuste(ajuste({ requiereFactura: true }))).toContainEqual({
      etiqueta: 'Requiere factura',
      valor: 'Sí',
    });
    const rechazado = ajuste({ estado: 'rechazado', motivoDeRechazo: 'No hay acta' });
    expect(detallesDeLaFichaDeAjuste(rechazado)).toContainEqual({
      etiqueta: 'Motivo del rechazo',
      valor: 'No hay acta',
      largo: true,
    });
    expect(detallesDeLaFichaDeAjuste(rechazado)).toContainEqual({ etiqueta: 'Estado', valor: 'Rechazado' });
  });

  it('solo mientras espera aprobación se adjuntan soportes', () => {
    expect(admiteSoportes(ajuste())).toBe(true);
    expect(admiteSoportes(ajuste({ estado: 'aprobado' }))).toBe(false);
  });

  it('recuerda las líneas con número de soporte pero sin archivo', () => {
    const conNumero = linea({ id: 'l2', soporteNumero: 'Acta 4' });
    const completa = linea({ id: 'l3', soporteNumero: 'Acta 5', tieneArchivo: true });
    expect(lineasSinArchivo(ajuste({ lineas: [linea(), conNumero, completa] })).map((l) => l.id)).toEqual(['l2']);
  });

  it('el resumen de confirmación dice cuántas líneas y que espera aprobación', () => {
    const edicion = { ...ajusteNuevo('2026-11-24'), lineas: [lineaDeAjusteNueva(), lineaDeAjusteNueva()] };
    edicion.lineas[1]!.tipo = 'sobrante';
    const texto = resumenDeAjuste(edicion, 'Principal');
    expect(texto).toContain('2 líneas');
    expect(texto).toContain('1 de faltante y 1 de sobrante');
    expect(texto).toContain('Principal');
    expect(texto).toContain('aprobación');
  });
});
