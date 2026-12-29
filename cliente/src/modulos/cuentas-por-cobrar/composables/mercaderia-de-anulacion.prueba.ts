import { describe, expect, it } from 'vitest';
import type { Venta } from '../servicios/ventas.api';
import { preguntaDeAnulacion } from './mercaderia-al-momento';
import {
  avisoDeSoporte,
  conCausa,
  llevaMercaderia,
  mercaderiaPedida,
  reclasificacionDe,
  RESPUESTA_VACIA,
  resumenDeMercaderia,
  seReclasifica,
  causasOfrecidas,
} from './mercaderia-de-anulacion';

const venta = (...estados: string[]) =>
  ({ lineas: estados.map((estadoDeDescarga) => ({ estadoDeDescarga })) }) as unknown as Venta;

const conCausaConcreta = {
  ...conCausa({ ...RESPUESTA_VACIA, volvio: false }, 'salida_especial'),
  causaConcreta: 'muestra' as const,
};

describe('mercadería al anular', () => {
  it('solo pregunta si hay algo descargado o por descargar', () => {
    expect(llevaMercaderia(venta('no_aplica'))).toBe(false);
    expect(llevaMercaderia(venta('no_aplica', 'hecha'))).toBe(true);
    expect(llevaMercaderia(venta('pendiente'))).toBe(true);
  });

  it('manda las causas solo si no volvió, y nada si la respuesta está incompleta', () => {
    const volvio = { ...RESPUESTA_VACIA, volvio: true, causa: 'merma', causaConcreta: 'robo_o_hurto' } as const;
    expect(mercaderiaPedida(venta('hecha'), volvio)).toEqual({ volvio: true, causa: null, causaConcreta: null });
    expect(mercaderiaPedida(venta('hecha'), { ...RESPUESTA_VACIA, volvio: false })).toBeNull();
    expect(mercaderiaPedida(venta('no_aplica'), { ...RESPUESTA_VACIA, volvio: true })).toBeNull();
  });

  it('la merma trae su causa predeterminada y la salida especial la exige', () => {
    const no = { ...RESPUESTA_VACIA, volvio: false };
    expect(mercaderiaPedida(venta('hecha'), conCausa(no, 'merma'))?.causaConcreta).toBe('sin_causa_exceptuada');
    const especial = conCausa(no, 'salida_especial');
    expect(mercaderiaPedida(venta('hecha'), especial)).toBeNull();
    expect(mercaderiaPedida(venta('hecha'), { ...especial, causaConcreta: 'muestra' })).not.toBeNull();
    expect(mercaderiaPedida(venta('hecha'), conCausa(no, 'error_de_registro'))).not.toBeNull();
  });

  it('manda solo el soporte de la causa, y nada si no hay salida que reemplazar', () => {
    const escrito = { soporteNumero: ' A-1 ', soporte: 'Vale 2', entregadoA: '' };
    const merma = { ...conCausa({ ...RESPUESTA_VACIA, volvio: false }, 'merma'), ...escrito };
    const pedida = mercaderiaPedida(venta('hecha'), merma, 'archivo-1');
    expect(pedida).toMatchObject({ soporteNumero: 'A-1', soporteArchivoId: 'archivo-1' });
    expect(pedida).not.toHaveProperty('soporte');
    expect(mercaderiaPedida(venta('hecha'), { ...conCausaConcreta, ...escrito }, 'archivo-1')).toMatchObject({
      soporte: 'Vale 2',
      entregadoA: null,
    });
    expect(mercaderiaPedida(venta('pendiente'), merma, 'archivo-1')).not.toHaveProperty('soporteNumero');
    expect(seReclasifica(venta('pendiente'), merma)).toBeNull();
  });

  it('advierte que un faltante exceptuado sin acta completa puede llevar IVA', () => {
    const robo = { ...conCausa(RESPUESTA_VACIA, 'merma'), causaConcreta: 'robo_o_hurto' as const };
    expect(avisoDeSoporte(robo, false)).toBe(
      'En el régimen general del IVA, sin el número y el archivo del acta o de la certificación de la denuncia ratificada, el faltante quedará marcado «Requiere factura».',
    );
    expect(avisoDeSoporte({ ...robo, soporteNumero: '12' }, true)).toBeNull();
    expect(avisoDeSoporte(conCausa(RESPUESTA_VACIA, 'merma'), false)).toBeNull();
  });

  it('dice qué pasa con el inventario y con lo pendiente', () => {
    const merma = conCausa({ ...RESPUESTA_VACIA, volvio: false }, 'merma');
    expect(resumenDeMercaderia(venta('hecha'), merma)).toContain('ajuste de faltante');
    expect(resumenDeMercaderia(venta('hecha'), conCausaConcreta)).toContain('salida especial');
    expect(resumenDeMercaderia(venta('pendiente'), merma)).toContain('no se mueve la bodega');
    expect(resumenDeMercaderia(venta('pendiente'), { ...RESPUESTA_VACIA, volvio: true })).toContain(
      'ya no se descargará',
    );
    expect(resumenDeMercaderia(venta('hecha'), RESPUESTA_VACIA)).toBeNull();
  });
});

describe('lo que se hace al momento', () => {
  const alMomento = {
    lineas: [{ estadoDeDescarga: 'hecha', descarga: 'receta' }],
  } as unknown as Venta;
  const mezcla = {
    lineas: [
      { estadoDeDescarga: 'hecha', descarga: 'receta' },
      { estadoDeDescarga: 'hecha', descarga: 'existencia' },
    ],
  } as unknown as Venta;

  it('pregunta si ya se había preparado; en una venta mezclada, si volvió', () => {
    expect(preguntaDeAnulacion(alMomento).titulo).toBe('¿Ya se había preparado?');
    expect(preguntaDeAnulacion(alMomento).opciones.map((o) => o.volvio)).toEqual([true, false]);
    expect(preguntaDeAnulacion(mezcla).titulo).toBe('¿Volvió la mercadería?');
    expect(preguntaDeAnulacion(mezcla).ayuda).toContain('al momento');
  });

  it('manda solo las causas distintas de la general, y quien autoriza las firma', () => {
    const respuesta = {
      ...RESPUESTA_VACIA,
      volvio: false,
      causa: 'merma' as const,
      causaConcreta: 'sin_causa_exceptuada' as const,
      porIngrediente: { b: 'perecedero_o_vencimiento', a: 'sin_causa_exceptuada', c: null } as const,
    };

    const pedida = mercaderiaPedida(alMomento, respuesta);

    expect(pedida?.causasPorArticulo).toEqual([{ articuloId: 'b', causa: 'perecedero_o_vencimiento' }]);
    expect(reclasificacionDe(pedida)?.causasPorArticulo).toHaveLength(1);
  });
});

describe('venta sin factura todavía', () => {
  it('solo admite que no haya salido: ni merma ni salida especial', () => {
    expect(causasOfrecidas(true).map((causa) => causa.valor)).toEqual(['error_de_registro']);
    expect(causasOfrecidas(false)).toHaveLength(3);
  });
});
