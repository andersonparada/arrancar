import { Writable } from 'node:stream';
import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { DrizzleQueryError } from 'drizzle-orm/errors';
import { REDACCION_DEL_REGISTRO, serializarErrorSeguro } from './registro-seguro.js';

function registrar(datos: object, opciones: pino.LoggerOptions = {}): string {
  let salida = '';
  const destino = new Writable({
    write(trozo, _codificacion, listo) {
      salida += String(trozo);
      listo();
    },
  });
  pino({ redact: REDACCION_DEL_REGISTRO, ...opciones }, destino).info(datos, 'prueba');
  return salida;
}

describe('redacción de los registros', () => {
  it('oculta contraseñas y credenciales, en la raíz y un nivel adentro', () => {
    const salida = registrar({
      contrasena: 'secreta-1',
      servidor: { contrasena: 'secreta-2', pass: 'secreta-3', auth: { user: 'u', pass: 'secreta-4' } },
      req: { headers: { authorization: 'Bearer secreta-5', cookie: 'sesion=secreta-6' } },
    });
    for (const numero of [1, 2, 3, 4, 5, 6]) expect(salida).not.toContain(`secreta-${numero}`);
    expect(salida).toContain('[Redacted]');
  });

  it('oculta también dos niveles adentro y otros nombres de secretos', () => {
    const salida = registrar({
      err: { config: { auth: { pass: 'secreta-1' } } },
      datos: { servidor: { contrasena: 'secreta-2' } },
      cuerpo: { password: 'secreta-3', contrasenaNueva: 'secreta-4', token: 'secreta-5', clave: 'secreta-6' },
    });
    for (const numero of [1, 2, 3, 4, 5, 6]) expect(salida).not.toContain(`secreta-${numero}`);
  });

  it('oculta cuentas, documentos personales y dinero en los cuerpos de solicitud', () => {
    const salida = registrar({
      req: { body: { numero_de_cuenta: 'cuenta-1', dpi: 'dpi-2', numeroDeDocumento: 'doc-3', salarioBase: 'din-4' } },
      cuerpo: { trabajador: { numeroDeCuenta: 'cuenta-5', monto: 'din-6', salario: 'din-7' }, centavos: 'din-8' },
    });
    for (const secreto of ['cuenta-1', 'dpi-2', 'doc-3', 'din-4', 'cuenta-5', 'din-6', 'din-7', 'din-8']) {
      expect(salida).not.toContain(secreto);
    }
  });

  it('oculta el precio de una labor', () => {
    const salida = registrar({ req: { body: { precio: 'din-1' } }, respuesta: { datos: { precio: 'din-2' } } });
    for (const secreto of ['din-1', 'din-2']) expect(salida).not.toContain(secreto);
  });

  it('oculta las credenciales de las llamadas salientes y los secretos cifrados', () => {
    const salida = registrar({
      llave: 'sec-1',
      acceso: { credenciales: { usuario: 'sec-2' }, cabeceras: { 'X-Api': 'sec-3' } },
      fila: { cifrado: 'sec-4', valor: 'sec-5' },
      peticion: { headers: { authorization: 'sec-6' } },
    });
    for (const numero of [1, 2, 3, 4, 5, 6]) expect(salida).not.toContain(`sec-${numero}`);
  });

  it('no toca el resto de los datos', () => {
    expect(registrar({ servidor: 'smtp.proveedor.com' })).toContain('smtp.proveedor.com');
  });

  it('oculta las fechas de embarazo y lactancia y la autorización judicial', () => {
    const salida = registrar({
      cuerpo: { fechaDeAviso: 'fecha-1', fecha_real_de_parto: 'fecha-2', juzgado: 'juz-3', expediente: 'exp-4' },
    });
    for (const secreto of ['fecha-1', 'fecha-2', 'juz-3', 'exp-4']) expect(salida).not.toContain(secreto);
  });
});

describe('serializador de errores', () => {
  const causa = Object.assign(new Error('violación'), {
    code: '23514',
    detail: 'Failing row contains (valor-secreto-1)',
    where: 'donde valor-secreto-2',
    internalQuery: 'consulta valor-secreto-3',
  });
  const error = new DrizzleQueryError('insert into t (a) values ($1)', ['valor-secreto-4'], causa);

  it('no deja los valores de la consulta ni el detalle de PostgreSQL', () => {
    const salida = registrar({ err: error }, { serializers: { err: serializarErrorSeguro } });

    for (const numero of [1, 2, 3, 4]) expect(salida).not.toContain(`valor-secreto-${numero}`);
    expect(salida).toContain('insert into t (a) values ($1)');
    expect(salida).toContain('23514');
  });

  it('un parámetro con salto de línea y «   at » no deja pasar el resto de los valores, ni en el mensaje ni en la pila ni en la causa', () => {
    const parametros = ['valor-secreto-7\n   at algo', 'valor-secreto-5', 'otro\nparams: valor-secreto-6'];
    const interna = new DrizzleQueryError('update t set a = $1, b = $2, c = $3', parametros, causa);
    const externa = new Error('fallo de la transacción', { cause: interna });

    const salida = registrar({ err: externa }, { serializers: { err: serializarErrorSeguro } });

    for (const numero of [5, 6, 7]) expect(salida).not.toContain(`valor-secreto-${numero}`);
    expect(salida).toContain('update t set a = $1, b = $2, c = $3');
    expect(salida).toContain('fallo de la transacción');
  });

  it('deja pasar lo que no es un error', () => {
    expect(serializarErrorSeguro('texto')).toBe('texto');
  });
});
