import { describe, expect, it } from 'vitest';
import type { FormaDeVenta } from '../../servicios/formas.api';
import { alternarId, cajasDeLaForma, datosDeForma, datosDeFormaNueva, edicionDe } from './edicion-de-forma';

const forma: FormaDeVenta = {
  id: 'forma-1',
  nombre: 'Venta de mostrador',
  activa: true,
  clase: 'control',
  tituloDelComprobante: 'Ticket',
  plantilla: 'ticket_58',
  admiteCredito: true,
  aplicaATodasLasCajas: false,
  aplicaATodosLosUsuarios: false,
  cajas: [
    { cajaId: 'a', predeterminada: true },
    { cajaId: 'b', predeterminada: false },
  ],
  usuarios: ['u1'],
  prefijo: 'CV',
  numeraciones: [],
};

describe('ventana de formas de venta', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeForma(edicionDe(forma))).toEqual({
      nombre: forma.nombre,
      activa: true,
      tituloDelComprobante: 'Ticket',
      plantilla: 'ticket_58',
      admiteCredito: true,
      aplicaATodasLasCajas: false,
      aplicaATodosLosUsuarios: false,
      cajas: forma.cajas,
      usuarios: forma.usuarios,
    });
  });

  it('una forma nueva ofrece todas las cajas y todos los usuarios, y manda el prefijo escrito', () => {
    const nueva = { ...edicionDe(), nombre: 'Pedidos', prefijo: 'PE' };
    expect(nueva).toMatchObject({ id: null, aplicaATodasLasCajas: true, aplicaATodosLosUsuarios: true });
    expect(datosDeFormaNueva(nueva)).toMatchObject({ nombre: 'Pedidos', prefijo: 'PE', cajas: [], usuarios: [] });
  });

  it('con «todas las cajas» solo se mandan las cajas donde es predeterminada', () => {
    const edicion = { ...edicionDe(forma), aplicaATodasLasCajas: true };
    expect(cajasDeLaForma(edicion)).toEqual([{ cajaId: 'a', predeterminada: true }]);
  });

  it('sin «todas», una caja predeterminada se manda una sola vez aunque también esté elegida', () => {
    const edicion = edicionDe(forma);
    expect(cajasDeLaForma(edicion)).toEqual([
      { cajaId: 'a', predeterminada: true },
      { cajaId: 'b', predeterminada: false },
    ]);
  });

  it('sin «todas» y sin cajas elegidas no se manda ninguna: la forma no se ofrece en ninguna caja', () => {
    expect(cajasDeLaForma({ ...edicionDe(), aplicaATodasLasCajas: false })).toEqual([]);
  });

  it('con «todos los usuarios» no se manda ninguna lista de usuarios', () => {
    expect(datosDeForma({ ...edicionDe(forma), aplicaATodosLosUsuarios: true }).usuarios).toEqual([]);
  });

  it('marcar y desmarcar un id no lo repite', () => {
    expect(alternarId(['a'], 'b', true)).toEqual(['a', 'b']);
    expect(alternarId(['a', 'b'], 'b', true)).toEqual(['a', 'b']);
    expect(alternarId(['a', 'b'], 'a', false)).toEqual(['b']);
  });
});
