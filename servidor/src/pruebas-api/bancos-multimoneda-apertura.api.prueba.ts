/**
 * MM-B2: el saldo inicial y las partidas de apertura de una cuenta en dólares van al tipo de la fecha de corte, y el
 * cuadre contra los libros anteriores compara el equivalente en quetzales (diseño de Multimoneda §7.2 punto 3, V-7).
 */
import '../modulos/core/contratos/multimoneda.contratos.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  agregarPartida,
  empresaConInicio,
  fichaDe,
  guardarSaldo,
  partida,
  RUTA_DE_APERTURA,
} from './soporte/apertura-por-api.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const CORTE = '2025-12-31';
const MOTIVO = 'Prueba del saldo inicial en dólares';
let cuenta: CuentaDePrueba;
let secuencia = 0;

/** Una cuenta nueva, en dólares o en quetzales, sin saldo inicial. */
async function cuentaEn(moneda: string): Promise<string> {
  secuencia += 1;
  const banco = await cuenta.propietario.post('/api/bancos/bancos', {
    nombre: `Banco apertura ${secuencia}`,
    observaciones: null,
    activo: true,
  });
  const creada = await cuenta.propietario.post('/api/bancos/cuentas-bancarias', {
    nombre: `Cuenta apertura ${moneda} ${secuencia}`,
    bancoId: banco.cuerpo.id as string,
    numero: `apertura-mm-${secuencia}`,
    tipo: 'monetaria',
    moneda,
    observaciones: null,
    activo: true,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

beforeAll(async () => {
  cuenta = await empresaConInicio(entorno, {
    nombre: 'Apertura en dolares',
    usuario: 'propietarioapmm',
    modulos: ['bancos', 'multimoneda'],
  });
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  const tipo = await entorno.soporte.post('/api/tipos-de-cambio', {
    moneda: 'USD',
    fecha: CORTE,
    referencia: '7.7',
    motivo: MOTIVO,
  });
  expect(tipo.estado).toBe(201);
});

afterAll(async () => {
  await comoPropietario('delete from core.tipos_de_cambio where moneda = $1 and motivo = $2', ['USD', MOTIVO]);
});

describe('el saldo inicial de una cuenta en dólares', () => {
  it('va al tipo del corte: el movimiento guarda el equivalente en quetzales', async () => {
    const id = await cuentaEn('USD');

    const guardado = await guardarSaldo(cuenta.propietario, id, '1000.00');

    expect(guardado.estado, JSON.stringify(guardado.cuerpo)).toBe(200);
    expect(guardado.cuerpo.saldoInicial).toMatchObject({
      moneda: 'USD',
      saldoEnLibrosAlCorte: '1000.00',
      saldoEnLibrosAlCorteEnQuetzales: '7700.00',
    });
    const ficha = await fichaDe(cuenta.propietario, id);
    expect(ficha.partidas[0]).toMatchObject({
      parte: 'saldo_del_banco',
      monto: '1000.00',
      montoEnQuetzales: '7700.00',
    });
    const [fila] = await comoPropietario<{ moneda: string; tipo_de_cambio: string; fecha_del_tipo_de_cambio: string }>(
      `select moneda, tipo_de_cambio, fecha_del_tipo_de_cambio::text from bancos.movimientos where cuenta_bancaria_id = $1`,
      [id],
    );
    expect(fila).toMatchObject({ moneda: 'USD', fecha_del_tipo_de_cambio: CORTE });
    expect(Number(fila!.tipo_de_cambio)).toBe(7.7);
  });

  it('corregir el saldo vuelve a calcular el equivalente', async () => {
    const id = await cuentaEn('USD');
    await guardarSaldo(cuenta.propietario, id, '1000.00');

    const corregido = await guardarSaldo(cuenta.propietario, id, '2000.00');

    expect(corregido.cuerpo.saldoInicial).toMatchObject({ saldoEnLibrosAlCorteEnQuetzales: '15400.00' });
  });

  it('el cuadre compara el equivalente en quetzales con el saldo de los libros anteriores y lo dice', async () => {
    const id = await cuentaEn('USD');

    const cuadra = await guardarSaldo(cuenta.propietario, id, {
      saldoSegunEstadoDeCuenta: '1000.00',
      saldoSegunLibrosAnteriores: '7700.00',
    });
    expect(cuadra.cuerpo.saldoInicial).toMatchObject({ cuadra: true, diferencia: '0.00' });
    expect(cuadra.cuerpo.avisos).toEqual([]);

    const noCuadra = await guardarSaldo(cuenta.propietario, id, {
      saldoSegunEstadoDeCuenta: '1000.00',
      saldoSegunLibrosAnteriores: '7000.00',
    });
    expect(noCuadra.cuerpo.saldoInicial).toMatchObject({ cuadra: false, diferencia: '700.00' });
    expect(noCuadra.cuerpo.avisos[0].mensaje).toContain('equivalente en quetzales');
  });

  it('las partidas de apertura van al mismo tipo del corte, aunque su fecha sea anterior', async () => {
    const id = await cuentaEn('USD');
    await guardarSaldo(cuenta.propietario, id, '1000.00');

    const agregada = await agregarPartida(cuenta.propietario, id, partida('deposito_en_transito', { monto: '100.00' }));

    expect(agregada.estado, JSON.stringify(agregada.cuerpo)).toBe(201);
    expect(agregada.cuerpo.partida).toMatchObject({ monto: '100.00', montoEnQuetzales: '770.00' });
  });

  it('el fondo arranca en el corte aunque la partida sea de meses antes, y no sale por revisar', async () => {
    const id = await cuentaEn('USD');
    await guardarSaldo(cuenta.propietario, id, '1000.00');
    await agregarPartida(cuenta.propietario, id, partida('deposito_en_transito', { fecha: '2025-09-20' }));
    const operador = await operadorDeLaCuenta(cuenta);
    const preguntar = async (
      clave: 'partidas_en_moneda_extranjera' | 'operaciones_con_tipo_por_revisar',
      rango: object,
    ) =>
      dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, async () =>
        mediador.preguntarATodos(operador, `multimoneda.${clave}`, rango as { desde: string; hasta: string }),
      );
    const fondos = async (desde: string, hasta: string) =>
      (await preguntar('partidas_en_moneda_extranjera', { desde, hasta }))
        .flatMap(({ respuesta }) => (respuesta as { partidas: Array<{ registroId: string }> }).partidas)
        .filter(({ registroId }) => registroId === id);

    expect(await fondos('2025-09-01', '2025-09-30')).toEqual([]);
    const [deDiciembre] = await fondos('2025-12-01', '2025-12-31');
    expect(deDiciembre).toMatchObject({
      fechaDeOrigen: CORTE,
      saldoAlInicioCentavos: 0,
      saldoAlFinalCentavos: 110_000,
      movimientosEnQuetzalesCentavos: 847_000,
    });
    const revisar = await preguntar('operaciones_con_tipo_por_revisar', { desde: '2025-09-01', hasta: CORTE });
    const operaciones = revisar.flatMap(
      ({ respuesta }) => (respuesta as { operaciones: Array<{ registroId: string }> }).operaciones,
    );
    expect(operaciones.length).toBe(0);
  });

  it('un cheque posfechado no se admite en moneda extranjera', async () => {
    const id = await cuentaEn('USD');
    await guardarSaldo(cuenta.propietario, id, '1000.00');

    const respuesta = await agregarPartida(
      cuenta.propietario,
      id,
      partida('cheque_posfechado', { conceptoId: await conceptoGeneral(cuenta.propietario) }),
    );

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('posfechado_en_moneda_extranjera');
  });

  it('los totales de la empresa suman quetzales, nunca monedas distintas', async () => {
    const dolares = await cuentaEn('USD');
    const quetzales = await cuentaEn('GTQ');
    await guardarSaldo(cuenta.propietario, dolares, '1000.00');
    await guardarSaldo(cuenta.propietario, quetzales, '500.00');

    const lista = (await cuenta.propietario.get(RUTA_DE_APERTURA)).cuerpo;

    const sumaEsperada = lista.cuentas
      .filter((c: { saldoEnLibrosAlCorteEnQuetzales: string }) => Number(c.saldoEnLibrosAlCorteEnQuetzales) > 0)
      .reduce(
        (total: number, c: { saldoEnLibrosAlCorteEnQuetzales: string }) =>
          total + Number(c.saldoEnLibrosAlCorteEnQuetzales),
        0,
      );
    expect(Number(lista.totalBancos)).toBeCloseTo(sumaEsperada, 2);
    expect(Number(lista.totalBancos)).toBeGreaterThanOrEqual(8200);
  });
});
