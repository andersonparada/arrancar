import { describe, expect, it } from 'vitest';
import {
  ajusteNuevo,
  cambiarTipoDeLinea,
  cantidadConSigno,
  causasDelTipo,
  datosDeAjuste,
  erroresDeAjuste,
  lineaDeAjusteNueva,
  quitarLoQueNoAplica,
  type EdicionDeAjuste,
  type EdicionDeLineaDeAjuste,
} from './edicion-de-ajuste';

const linea = (datos: Partial<EdicionDeLineaDeAjuste> = {}): EdicionDeLineaDeAjuste => ({
  ...lineaDeAjusteNueva(),
  articuloId: 'a1',
  cantidad: '3',
  causa: 'robo_o_hurto',
  ...datos,
});

const ajuste = (lineas: EdicionDeLineaDeAjuste[]): EdicionDeAjuste => ({
  ...ajusteNuevo('2026-11-24'),
  bodegaId: 'b1',
  lineas,
});

describe('edición de un ajuste', () => {
  it('un faltante viaja con signo negativo y un sobrante en positivo', () => {
    expect(cantidadConSigno({ tipo: 'faltante', cantidad: ' 2.5 ' })).toBe('-2.5');
    expect(cantidadConSigno({ tipo: 'sobrante', cantidad: '2.5' })).toBe('2.5');
  });

  it('manda lo escrito: la causa, el soporte y la salida que corrige solo si aplican', () => {
    const datos = datosDeAjuste(
      ajuste([
        linea({ soporteNumero: ' Acta 8 ' }),
        linea({ tipo: 'sobrante', causa: 'sobrante', costoTotal: '15.50' }),
      ]),
    );
    expect(datos.fecha).toBe('2026-11-24');
    expect(datos.lineas[0]).toMatchObject({ cantidad: '-3', causa: 'robo_o_hurto', soporteNumero: 'Acta 8' });
    expect(datos.lineas[1]).toMatchObject({ cantidad: '3', costoTotal: '15.50', soporteNumero: null });
  });

  it('cada tipo ofrece solo sus causas', () => {
    expect(causasDelTipo('faltante')).not.toContain('sobrante');
    expect(causasDelTipo('sobrante')).toEqual(['sobrante', 'error_de_registro']);
  });

  it('al cambiar de faltante a sobrante se quita la causa que ya no corresponde y el soporte', () => {
    const l = linea({ soporteNumero: 'Acta 1' });
    cambiarTipoDeLinea(l, 'sobrante');
    expect(l.causa).toBeNull();
    expect(l.soporteNumero).toBe('');
  });

  it('al cambiar a una causa que no es de error de registro se olvida la salida elegida', () => {
    const l = linea({ tipo: 'sobrante', causa: 'sobrante', movimientoDeOrigenId: 'm1', costoTotal: '9' });
    quitarLoQueNoAplica(l);
    expect(l.movimientoDeOrigenId).toBeNull();
    expect(l.costoTotal).toBe('9');
    l.causa = 'error_de_registro';
    quitarLoQueNoAplica(l);
    expect(l.costoTotal).toBe('');
  });

  it('dice qué falta en el encabezado y en cada línea, con su número', () => {
    const errores = erroresDeAjuste({
      ...ajuste([linea({ articuloId: null, cantidad: '0', causa: null })]),
      fecha: '',
      bodegaId: null,
    });
    expect(errores.fecha).toBeDefined();
    expect(errores.bodegaId).toBeDefined();
    expect(errores['lineas.0.articuloId']).toBeDefined();
    expect(errores['lineas.0.cantidad']).toBeDefined();
    expect(errores['lineas.0.causa']).toBeDefined();
  });

  it('un error de registro exige elegir la salida que corrige', () => {
    const sinSalida = ajuste([linea({ tipo: 'sobrante', causa: 'error_de_registro' })]);
    expect(erroresDeAjuste(sinSalida)['lineas.0.movimientoDeOrigenId']).toBeDefined();
    const conSalida = ajuste([linea({ tipo: 'sobrante', causa: 'error_de_registro', movimientoDeOrigenId: 'm1' })]);
    expect(erroresDeAjuste(conSalida)).toEqual({});
  });

  it('un ajuste sin líneas no se envía y un costo mal escrito se marca', () => {
    expect(erroresDeAjuste(ajuste([])).lineas).toBeDefined();
    const conCosto = ajuste([linea({ tipo: 'sobrante', causa: 'sobrante', costoTotal: '1.234' })]);
    expect(erroresDeAjuste(conCosto)['lineas.0.costoTotal']).toBeDefined();
  });

  it('un ajuste completo no tiene errores', () => {
    expect(erroresDeAjuste(ajuste([linea()]))).toEqual({});
  });
});
