import { describe, expect, it } from 'vitest';
import type { Numeracion } from '../../servicios/numeraciones.api';
import {
  datosAlternandoActiva,
  datosDeCambio,
  datosDeNumeracionNueva,
  datosDeReemplazo,
  edicionDe,
  llevaForma,
  numeroEscrito,
  numeroInicialDe,
  reemplazoDe,
} from './edicion-de-numeracion';

const numeracion: Numeracion = {
  id: 'n1',
  nombre: 'Ventas de la terraza',
  documento: 'venta',
  formaId: 'f1',
  formaNombre: 'Mostrador',
  cajaId: 'c1',
  cajaNombre: 'Terraza',
  prefijo: 'TE',
  activa: true,
  proximoNumero: 124,
  vistaPrevia: 'TE-000124',
};

describe('ventana de numeraciones de control', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeCambio(edicionDe(numeracion))).toEqual({
      nombre: 'Ventas de la terraza',
      prefijo: 'TE',
      cajaId: 'c1',
      activa: true,
    });
    expect(edicionDe(numeracion).vistaPrevia).toBe('TE-000124');
  });

  it('inactivar y reactivar conservan todo lo demás', () => {
    expect(datosAlternandoActiva(numeracion)).toEqual({
      nombre: 'Ventas de la terraza',
      prefijo: 'TE',
      cajaId: 'c1',
      activa: false,
    });
    expect(datosAlternandoActiva({ ...numeracion, activa: false }).activa).toBe(true);
  });

  it('solo una venta lleva forma: en un recibo se manda sin forma aunque haya una elegida', () => {
    const nueva = { ...edicionDe(), nombre: 'Recibos', documento: 'recibo_de_pago' as const, formaId: 'f1' };
    expect(llevaForma('venta')).toBe(true);
    expect(datosDeNumeracionNueva(nueva).formaId).toBeNull();
    expect(datosDeNumeracionNueva({ ...nueva, documento: 'venta' }).formaId).toBe('f1');
  });

  it('al reemplazar se pide otro prefijo y se propone el mismo nombre', () => {
    const reemplazo = reemplazoDe(numeracion);
    expect(reemplazo).toMatchObject({ abierta: true, nombre: 'Ventas de la terraza', prefijo: '' });
    expect(datosDeReemplazo({ ...reemplazo, prefijo: 'T2' })).toEqual({
      nombre: 'Ventas de la terraza',
      prefijo: 'T2',
    });
  });

  it('el número inicial propuesto es el próximo, y lo que no es un entero no pasa por número', () => {
    const edicion = numeroInicialDe(numeracion);
    expect(edicion.numero).toBe('124');
    expect(numeroEscrito(edicion)).toBe(124);
    expect(numeroEscrito({ ...edicion, numero: '12,5' })).toBeNaN();
    expect(numeroEscrito({ ...edicion, numero: '' })).toBeNaN();
  });
});
