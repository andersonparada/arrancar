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

beforeAll(async () => {
  const cuenta = await empresaConInicio(entorno, {
    nombre: 'mitaddeanio',
    usuario: 'mitaddeanio',
    fechaDeInicio: '2026-07-01',
    modulos: ['terceros', 'contabilidad'],
  });
  const inicio = await cuenta.propietario.put('/api/contabilidad/inicio', {
    fecha: '2026-07-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
    firmaRepresentante: 'Ana Pérez',
    firmaContador: 'Luis Gómez',
    registroDelContador: '1234',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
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

  it('el balance pone esas ventas en el resultado del ejercicio y no en ejercicios anteriores', async () => {
    const balance = await pedir('balance-general', 'corte=2026-12-31');

    const filas = balance.secciones.flatMap((s: { filas: Fila[] }) => s.filas);
    const clave = (c: string) => filas.find((f: Fila) => f.clave === c)?.actual;
    expect(clave('resultado_del_ejercicio')).toBe('50000.00');
    expect(clave('resultados_acumulados')).toBeUndefined();
  });
});
