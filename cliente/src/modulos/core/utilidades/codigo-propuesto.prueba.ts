import { describe, expect, it } from 'vitest';
import { ErrorApi } from '../servicios/cliente-http';
import { avisoDeCodigoCambiado, codigoLibre, codigoNumerado, guardarConCodigoLibre } from './codigo-propuesto';

const repetido = () =>
  new ErrorApi(409, { codigo: 'duplicado', mensaje: 'Ese código ya está en uso.', detalles: { campo: 'codigo' } });

/** Un servidor con esos códigos ya tomados. */
const servidorCon = (...tomados: string[]) => {
  const pedidos: string[] = [];
  const guardar = async (codigo: string) => {
    pedidos.push(codigo);
    if (tomados.includes(codigo)) throw repetido();
    return codigo;
  };
  return { pedidos, guardar };
};
const proponer = (rechazados: readonly string[]) => codigoNumerado('L-', rechazados);

describe('códigos propuestos', () => {
  it('numera después del más alto, sin distinguir mayúsculas ni contar otros códigos', () => {
    expect(codigoNumerado('L-', [])).toBe('L-01');
    expect(codigoNumerado('L-', ['l-07', 'L-02', 'FINCA', 'L-X'])).toBe('L-08');
  });

  it('agrega un número al que ya está en uso', () => {
    expect(codigoLibre('MAIZ-2027', [])).toBe('MAIZ-2027');
    expect(codigoLibre('MAIZ-2027', ['maiz-2027', 'MAIZ-2027-2'])).toBe('MAIZ-2027-3');
    expect(codigoLibre('', ['X'])).toBe('');
  });

  it('si otra persona tomó el propuesto, guarda con el siguiente', async () => {
    const { pedidos, guardar } = servidorCon('L-01', 'L-02');
    const guardado = await guardarConCodigoLibre({ escrito: 'L-01', propuesto: 'L-01', proponer }, guardar);

    expect(guardado).toBe('L-03');
    expect(pedidos).toEqual(['L-01', 'L-02', 'L-03']);
  });

  it('el código que escribió la persona no se cambia: se le dice que está repetido', async () => {
    const { pedidos, guardar } = servidorCon('CASA');
    const intento = guardarConCodigoLibre({ escrito: 'casa', propuesto: 'L-01', proponer }, (codigo) =>
      guardar(codigo.toUpperCase()),
    );

    await expect(intento).rejects.toThrow('Ese código ya está en uso.');
    expect(pedidos).toEqual(['CASA']);
  });

  it('otro conflicto (el nombre repetido) no se reintenta', async () => {
    const otro = new ErrorApi(409, { codigo: 'duplicado', mensaje: 'Ya existe ese nombre.' });
    const intento = guardarConCodigoLibre({ escrito: 'L-01', propuesto: 'L-01', proponer }, () => Promise.reject(otro));

    await expect(intento).rejects.toBe(otro);
  });

  it('avisa solo cuando quedó con otro código', () => {
    expect(avisoDeCodigoCambiado('L-01', 'L-01')).toBeNull();
    expect(avisoDeCodigoCambiado('L-01', 'L-02')).toBe('Quedó con el código L-02: el L-01 ya estaba en uso.');
  });
});
