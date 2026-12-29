import { beforeAll, describe, expect, it } from 'vitest';
import { empresaConInicio } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_ESTADOS, crearCuentas, partida, type EscenarioDeEstados } from './soporte/escenario-de-estados-api.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeEstados;

const pedir = async (ruta: string, consulta: string) => {
  const respuesta = await escenario.cuenta.propietario.get(`${RUTA_DE_ESTADOS}/${ruta}?${consulta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

interface Fila {
  clave: string;
  actual: string;
}

const iniciarEnJulio = async (cuenta: EscenarioDeEstados['cuenta']) => {
  const inicio = await cuenta.propietario.put('/api/contabilidad/inicio', {
    fecha: '2026-07-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
    firmaRepresentante: 'Ana Pérez',
    firmaContador: 'Luis Gómez',
    registroDelContador: '1234',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
};

beforeAll(async () => {
  const cuenta = await empresaConInicio(entorno, {
    nombre: 'mitaddeanio',
    usuario: 'mitaddeanio',
    fechaDeInicio: '2026-07-01',
    modulos: ['terceros', 'contabilidad'],
  });
  await iniciarEnJulio(cuenta);
  escenario = { cuenta, cuentas: await crearCuentas(cuenta) };
  // Lo vendido de enero a junio entra por la apertura: clientes contra ventas, Q50,000.
  await partida(escenario, { tipo: 'apertura', fecha: '2026-07-01', debe: '1.2', haber: '4.1', monto: '50000.00' });
});

describe('Apertura con cuentas de resultados a mitad de año', () => {
  it('el estado de resultados del ejercicio cuenta las ventas de la apertura', async () => {
    const estado = await pedir('estado-de-resultados', 'desde=2026-01-01&hasta=2026-12-31');

    const ventas = estado.secciones
      .flatMap((s: { filas: Fila[] }) => s.filas)
      .find((f: Fila) => f.clave === 'ingresos_ordinarios');
    expect(ventas?.actual).toBe('50000.00');
  });

  it('el flujo parte del resultado del estado de resultados y resta lo de la apertura, con su nota', async () => {
    const flujo = await pedir('flujo-de-efectivo', 'desde=2026-01-01&hasta=2026-12-31');
    const estado = await pedir('estado-de-resultados', 'desde=2026-01-01&hasta=2026-12-31');

    expect(flujo.operacion.filas.map((f: Fila) => [f.clave, f.actual])).toEqual([
      ['resultado_neto', '50000.00'],
      ['resultado_de_la_apertura', '-50000.00'],
    ]);
    expect(flujo.cuadra).toBe(true);
    expect(flujo.notas[0]).toContain('La contabilidad empezó el 01/07/2026');
    expect(estado.notas[0]).toContain('Q50,000.00 de resultado neto anterior al 01/07/2026');
  });

  it('un rango que no contiene la apertura no lleva nota', async () => {
    const estado = await pedir('estado-de-resultados', 'desde=2026-08-01&hasta=2026-08-31');

    expect(estado.notas).toEqual([]);
  });

  it('el balance pone esas ventas en el resultado del ejercicio y no en ejercicios anteriores', async () => {
    const balance = await pedir('balance-general', 'corte=2026-12-31');

    const filas = balance.secciones.flatMap((s: { filas: Fila[] }) => s.filas);
    const clave = (c: string) => filas.find((f: Fila) => f.clave === c)?.actual;
    expect(clave('resultado_del_ejercicio')).toBe('50000.00');
    expect(clave('resultados_acumulados')).toBeUndefined();
  });

  it('el estado de cambios en el patrimonio empieza el 1 de enero sin traspaso de resultados', async () => {
    const cambios = await pedir('cambios-en-el-patrimonio', 'ejercicio=2026');

    const fila = (c: string) => cambios.filas.find((f: { clave: string }) => f.clave === c);
    expect(fila('resultado_del_ejercicio')).toMatchObject({
      inicial: '0.00',
      variacion: '50000.00',
      final: '50000.00',
    });
    expect(fila('resultados_acumulados')).toMatchObject({ inicial: '0.00', variacion: '0.00', final: '0.00' });
  });

  it('el inventario inicial pone lo de enero a junio como resultado del ejercicio, no de años anteriores', async () => {
    const libro = await pedir('libro-de-inventarios', 'ejercicio=2026');

    const patrimonio = libro.inventarioInicial.grupos.find((g: { clave: string }) => g.clave === 'patrimonio');
    expect(patrimonio.lineas.map((l: { nombre: string; importe: string }) => [l.nombre, l.importe])).toEqual([
      ['Resultado del ejercicio 2026 (1-ene al 30-jun)', '50000.00'],
    ]);
  });

  it('con inicio en 2026 el balance de 2027 rige con la edición 2025, sin aplicación anticipada', async () => {
    const balance = await pedir('balance-general', 'corte=2027-03-31');

    expect(balance.edicion).toBe('2025');
    expect(balance.rotulo).toBe(
      'Preparados conforme a la Norma de Contabilidad NIIF para las PYMES (IASB), tercera edición (2025)',
    );
  });

  it('el balance de 2026 conserva la edición 2015', async () => {
    const balance = await pedir('balance-general', 'corte=2026-12-31');

    expect(balance.edicion).toBe('2015');
  });
});

describe.each([
  { caso: 'ganancia', debe: '1.2', haber: '3.2', nota: 'No incluye Q30,000.00 de resultado', inicial: '30000.00' },
  { caso: 'pérdida', debe: '3.2', haber: '1.2', nota: 'No incluye una pérdida de Q30,000.00', inicial: '-30000.00' },
])('Apertura a mitad de año con la $caso en una sola cifra', ({ caso, debe, haber, nota, inicial }) => {
  let enUnaCifra: EscenarioDeEstados;

  beforeAll(async () => {
    const nombre = caso === 'ganancia' ? 'unacifragana' : 'unacifrapierde';
    const cuenta = await empresaConInicio(entorno, {
      nombre,
      usuario: nombre,
      fechaDeInicio: '2026-07-01',
      modulos: ['terceros', 'contabilidad'],
    });
    await iniciarEnJulio(cuenta);
    const cuentas = await crearCuentas(cuenta);
    const creada = await cuenta.propietario.post('/api/contabilidad/cuentas', {
      codigo: '3.2',
      nombre: 'Resultado del ejercicio',
      tipo: 'balance',
      naturaleza: 'acreedora',
      rubro: 'resultado_del_ejercicio',
      claseDeFlujo: 'financiamiento',
      esDeDetalle: true,
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    enUnaCifra = { cuenta, cuentas: { ...cuentas, '3.2': creada.cuerpo.id as string } };
    await partida(enUnaCifra, { tipo: 'apertura', fecha: '2026-07-01', debe, haber, monto: '30000.00' });
  });

  const pedirAhi = async (ruta: string, consulta: string) => {
    const respuesta = await enUnaCifra.cuenta.propietario.get(`${RUTA_DE_ESTADOS}/${ruta}?${consulta}`);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    return respuesta.cuerpo;
  };

  it('los tres estados lo dicen en una nota y el flujo no lleva renglón', async () => {
    const estado = await pedirAhi('estado-de-resultados', 'desde=2026-01-01&hasta=2026-12-31');
    const flujo = await pedirAhi('flujo-de-efectivo', 'desde=2026-01-01&hasta=2026-12-31');
    const cambios = await pedirAhi('cambios-en-el-patrimonio', 'ejercicio=2026');

    expect(estado.notas).toEqual([expect.stringContaining(nota)]);
    expect(flujo.operacion.filas.map((f: Fila) => f.clave)).toEqual(['resultado_neto']);
    expect(flujo.notas).toEqual([expect.stringContaining('en una sola cifra')]);
    expect(cambios.notas).toEqual([expect.stringContaining('Q30,000.00')]);
    const fila = cambios.filas.find((f: { clave: string }) => f.clave === 'resultado_del_ejercicio');
    expect(fila).toMatchObject({ inicial, variacion: '0.00', final: inicial });
  });
});

describe('Apertura el 1 de enero con cuentas de resultados', () => {
  let alInicioDeAnio: EscenarioDeEstados;

  beforeAll(async () => {
    const cuenta = await empresaConInicio(entorno, {
      nombre: 'primerenero',
      usuario: 'primerenero',
      fechaDeInicio: '2026-01-01',
      modulos: ['terceros', 'contabilidad'],
    });
    const inicio = await cuenta.propietario.put('/api/contabilidad/inicio', {
      fecha: '2026-01-01',
      caso: 'desde_la_carga',
      mascara: '9.9.99.99',
      firmaRepresentante: 'Ana Pérez',
      firmaContador: 'Luis Gómez',
      registroDelContador: '1234',
    });
    expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
    alInicioDeAnio = { cuenta, cuentas: await crearCuentas(cuenta) };
    await partida(alInicioDeAnio, {
      tipo: 'apertura',
      fecha: '2026-01-01',
      debe: '1.2',
      haber: '4.1',
      monto: '50000.00',
    });
  });

  const pedirAhi = async (ruta: string, consulta: string) => {
    const respuesta = await alInicioDeAnio.cuenta.propietario.get(`${RUTA_DE_ESTADOS}/${ruta}?${consulta}`);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    return respuesta.cuerpo;
  };

  it('lo de la apertura es de ejercicios anteriores en todos los estados', async () => {
    const resultados = await pedirAhi('estado-de-resultados', 'desde=2026-01-01&hasta=2026-12-31');
    const filasDeResultados = resultados.secciones.flatMap((s: { filas: Fila[] }) => s.filas);
    const ventas = filasDeResultados.find((f: Fila) => f.clave === 'ingresos_ordinarios');
    expect(ventas?.actual ?? '0.00').toBe('0.00');
    expect(resultados.notas).toEqual([]);

    const balance = await pedirAhi('balance-general', 'corte=2026-12-31');
    const filas = balance.secciones.flatMap((s: { filas: Fila[] }) => s.filas);
    const clave = (c: string) => filas.find((f: Fila) => f.clave === c)?.actual;
    expect(clave('resultado_del_ejercicio') ?? '0.00').toBe('0.00');
    expect(clave('resultados_acumulados')).toBe('50000.00');

    const cambios = await pedirAhi('cambios-en-el-patrimonio', 'ejercicio=2026');
    const fila = (c: string) => cambios.filas.find((f: { clave: string }) => f.clave === c);
    expect(fila('resultado_del_ejercicio')).toMatchObject({ inicial: '0.00', variacion: '0.00', final: '0.00' });
    expect(fila('resultados_acumulados')).toMatchObject({ inicial: '50000.00', final: '50000.00' });
  });
});
