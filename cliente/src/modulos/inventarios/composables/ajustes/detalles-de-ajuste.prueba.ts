import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';
import {
  admiteSoportes,
  detallesDeLaFichaDeAjuste,
  detallesDeLaTarjetaDeAjuste,
  lineasSinArchivo,
  lineasSinNumeroDeSoporte,
  avisoDeSoporteSinNumero,
  avisosDeLaFicha,
  avisoDeSoporteSinArchivo,
  mensajeDeAprobacion,
  resumenDeAnulacionDeAjuste,
  resumenDeLineas,
  resumenDeSoportes,
  tituloDeAjuste,
} from './detalles-de-ajuste';
import { RESUMEN_DE_ANULACION, RESUMEN_DE_APROBACION, resumenDeAjuste } from './textos-de-ajuste';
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
  conSoporte: false,
  costoTotal: null,
  requiereFactura: false,
  observacion: null,
  soporteFecha: null,
  comparteArchivoCon: [],
  admiteNoFacturarse: false,
  costoPorFacturar: null,
  factura: {
    estado: 'no_aplica',
    serieFel: null,
    numeroFel: null,
    autorizacionFel: null,
    porque: null,
    motivo: null,
    resueltaEn: null,
    resueltaPorNombre: null,
  },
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
  origen: 'manual',
  aprobadoPorNombre: null,
  autoaprobada: false,
  aprobadoPorElDueno: false,
  rechazadoEn: null,
  motivoDeRechazo: null,
  motivoDeAnulacion: null,
  documentoId: null,
  requiereFactura: false,
  generaDebitoFiscal: true,
  sinDatosFiscales: false,
  facturasPendientes: 0,
  faltantesConSoporte: null,
  faltantesSinSoporte: null,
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

  it('la tarjeta avisa de las facturas pendientes y la ficha muestra el motivo del rechazo', () => {
    expect(detallesDeLaTarjetaDeAjuste(ajuste({ facturasPendientes: 2 }))).toContainEqual({
      etiqueta: 'Facturas pendientes',
      valor: '2',
    });
    const rechazado = ajuste({ estado: 'rechazado', motivoDeRechazo: 'No hay acta' });
    expect(detallesDeLaFichaDeAjuste(rechazado)).toContainEqual({
      etiqueta: 'Motivo del rechazo',
      valor: 'No hay acta',
      largo: true,
    });
    expect(detallesDeLaFichaDeAjuste(rechazado)).toContainEqual({ etiqueta: 'Estado', valor: 'Rechazado' });
  });

  it('el de una venta anulada dice su origen y quién autorizó, y avisa antes de anularlo', () => {
    const porVenta = ajuste({
      estado: 'aprobado',
      origen: 'venta_anulada',
      aprobadoPorNombre: 'Ana Paz',
      autoaprobada: true,
    });
    expect(detallesDeLaFichaDeAjuste(porVenta)).toContainEqual({ etiqueta: 'Origen', valor: 'Por venta anulada' });
    expect(detallesDeLaFichaDeAjuste(porVenta)).toContainEqual({
      etiqueta: 'Autorizó',
      valor: 'Ana Paz (autoaprobada)',
    });
    const aviso = resumenDeAnulacionDeAjuste(porVenta);
    expect(aviso).toContain('vuelve a contar como existencia');
    expect(aviso).toContain('La venta sigue anulada.');
    expect(resumenDeAnulacionDeAjuste(ajuste({ estado: 'aprobado' }))).not.toContain('La venta');
  });

  it('el que aprobó el dueño que lo registró lo dice', () => {
    const delDueno = ajuste({
      estado: 'aprobado',
      aprobadoPorNombre: 'Ana Paz',
      autoaprobada: true,
      aprobadoPorElDueno: true,
    });

    expect(detallesDeLaFichaDeAjuste(delDueno)).toContainEqual({
      etiqueta: 'Aprobado por',
      valor: 'Ana Paz. Aprobado por el dueño, sin otra persona',
    });
  });

  it('un ajuste anulado ya no pide factura', () => {
    const anulado = ajuste({ estado: 'anulado', requiereFactura: true });
    const etiquetas = [...detallesDeLaFichaDeAjuste(anulado), ...detallesDeLaTarjetaDeAjuste(anulado)];
    expect(etiquetas.map((detalle) => detalle.etiqueta)).not.toContain('Requiere factura');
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

  it('avisa del faltante exceptuado sin número de acta aunque tenga archivo', () => {
    const sinNumero = linea({
      id: 'l4',
      cantidad: '-2.0000',
      causa: 'robo_o_hurto',
      soporteNumero: null,
      tieneArchivo: true,
    });
    const conNumero = linea({ id: 'l5', cantidad: '-1.0000', causa: 'robo_o_hurto', soporteNumero: 'Acta 1' });
    const sinCausaExenta = linea({ id: 'l6', cantidad: '-1.0000', causa: 'sin_causa_exceptuada', soporteNumero: null });
    const sobrante = linea({ id: 'l7', cantidad: '1.0000', causa: 'sobrante', soporteNumero: null });
    const a = ajuste({ lineas: [sinNumero, conNumero, sinCausaExenta, sobrante] });
    expect(lineasSinNumeroDeSoporte(a).map((l) => l.id)).toEqual(['l4']);
    expect(avisoDeSoporteSinNumero(a)).toContain('Falta el número del acta');
    expect(avisoDeSoporteSinNumero(ajuste({ lineas: [conNumero] }))).toBeNull();
    expect(avisosDeLaFicha(a)).toHaveLength(1);
    expect(avisosDeLaFicha({ ...a, estado: 'aprobado' })).toHaveLength(0);
  });

  it('al confirmar la aprobación advierte de los exceptuados sin número o sin archivo', () => {
    const sinArchivo = linea({ soporteNumero: 'Acta 1' });
    const sinNumero = linea({ causa: 'caso_fortuito', tieneArchivo: true });
    const mensaje = mensajeDeAprobacion(ajuste({ lineas: [sinArchivo, sinNumero] }));

    expect(mensaje).toContain('2 línea(s) por vencimiento, caso fortuito o robo se aprobarán sin soporte');
    expect(mensaje).toContain('completar el soporte después no quita la marca');
  });

  it('al confirmar la aprobación no advierte si no faltan soportes', () => {
    const completa = linea({ soporteNumero: 'Acta 1', tieneArchivo: true });
    const otraCausa = linea({ causa: 'sin_causa_exceptuada' });
    const sobrante = linea({ cantidad: '1.0000', causa: 'sobrante' });

    expect(mensajeDeAprobacion(ajuste({ lineas: [completa, otraCausa, sobrante] }))).toBe(RESUMEN_DE_APROBACION);
  });

  it('el aviso del archivo pendiente solo sale mientras espera aprobación', () => {
    const lineas = [linea({ soporteNumero: 'Acta 4' })];

    expect(avisoDeSoporteSinArchivo(ajuste({ lineas }))).toContain('quedan «sin soporte»');
    expect(avisoDeSoporteSinArchivo(ajuste({ lineas, estado: 'aprobado' }))).toBeNull();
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

  it('en un inventario físico recuerda revisar las causas y sin débito fiscal no habla del IVA', () => {
    const lineas = [linea({ soporteNumero: 'Acta 1' })];
    expect(mensajeDeAprobacion(ajuste({ origen: 'conteo', lineas }))).toContain('ya no se puede cambiar');
    expect(mensajeDeAprobacion(ajuste({ generaDebitoFiscal: false, lineas }))).not.toContain('IVA');
    expect(avisoDeSoporteSinNumero(ajuste({ generaDebitoFiscal: false }))).not.toContain('IVA');
  });

  it('dice cuántos faltantes quedaron con y sin soporte', () => {
    expect(resumenDeSoportes(ajuste({ faltantesConSoporte: 2, faltantesSinSoporte: 1 }))).toContain('con soporte: 2');
    expect(resumenDeSoportes(ajuste())).toBe('');
  });

  it('antes de anular avisa de la factura anotada', () => {
    const facturada = linea({ factura: { ...linea().factura, estado: 'anotada' } });
    expect(resumenDeAnulacionDeAjuste(ajuste({ lineas: [facturada] }))).toContain('tiene plazo');
    expect(resumenDeAnulacionDeAjuste(ajuste())).toBe(RESUMEN_DE_ANULACION);
  });

  it('dice que se asumió el régimen general cuando no hay datos fiscales', () => {
    expect(avisosDeLaFicha(ajuste({ estado: 'aprobado', sinDatosFiscales: true }))[0]).toContain('datos fiscales');
  });
});
