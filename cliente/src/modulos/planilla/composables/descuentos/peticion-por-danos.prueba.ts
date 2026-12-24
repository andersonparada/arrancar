import { describe, expect, it } from 'vitest';
import { textoDeLaAutorizacion } from './campos-de-la-clase';
import {
  datosDelDescuento,
  edicionComoOtroIgual,
  erroresDeDescuento,
  type EdicionDeDescuento,
} from './edicion-de-descuento';
import { nueva, registrado } from './edicion-de-descuento.soporte';

describe('la petición de pagar en menos planillas de una deuda por daños', () => {
  const porDanos = (cambios: Partial<EdicionDeDescuento> = {}) =>
    nueva({
      clase: 'deuda_con_el_patrono',
      subtipoDeDeuda: 'danos',
      constanciaTipo: 'aceptacion_escrita',
      cuota: '800',
      montoTotal: '800',
      ...cambios,
    });

  it('empieza desmarcada, es opcional y se manda como autorización escrita', () => {
    expect(porDanos().autorizacionEscrita).toBe(false);
    expect(erroresDeDescuento(porDanos()).autorizacionEscrita).toBeUndefined();
    expect(datosDelDescuento(porDanos({ autorizacionEscrita: true })).autorizacionEscrita).toBe(true);
    expect(textoDeLaAutorizacion('opcional', true).etiqueta).toBe(
      'La persona pidió por escrito pagar en menos planillas',
    );
  });

  it('no se manda en los demás subtipos ni se copia al registrar otro igual', () => {
    const prestamo = porDanos({ subtipoDeDeuda: 'prestamo', autorizacionEscrita: true });
    const anterior = registrado({
      clase: 'deuda_con_el_patrono',
      subtipoDeDeuda: 'danos',
      autorizacionEscrita: true,
      estado: 'terminado',
    });

    expect(datosDelDescuento(prestamo).autorizacionEscrita).toBe(false);
    expect(edicionComoOtroIgual(anterior, { nombre: 'Ana', fecha: '2026-12-22' }).autorizacionEscrita).toBe(false);
  });
});
