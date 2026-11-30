/**
 * TC-1: lo que la migración 0042 agrega a Bancos para la tarjeta de crédito: los checks de `cuentas_bancarias`, los
 * cortes, las cuotas (en cascada con su cargo), la conciliación por corte, el concepto de la transferencia y la parte
 * `compra_en_cuotas`. El número completo de la tarjeta (Luhn) lo rechaza el dominio, no la base.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import { crearCabecera, crearCuentaSinSaldo, restriccionDe } from './soporte/escenarios-de-apertura.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otra: CuentaDePrueba;
let conceptoId: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Tarjetas TC',
    usuario: 'propietariotarjetastc',
    modulos: ['bancos'],
  });
  otra = await darDeAltaCuenta(entorno, { nombre: 'Otra TC', usuario: 'propietariootratc', modulos: ['bancos'] });
  conceptoId = await conceptoGeneral(cuenta.propietario);
});

/** Una cuenta nueva ya convertida en tarjeta (la base no exige más que los últimos 4 dígitos). */
async function crearTarjeta(): Promise<string> {
  const id = await crearCuentaSinSaldo(cuenta.propietario);
  await comoPropietario(
    `update bancos.cuentas_bancarias set tipo = 'tarjeta_de_credito', ultimos_4 = '1234' where id = $1`,
    [id],
  );
  return id;
}

const cambiarCuenta = (id: string, asignacion: string, valor: unknown = null) =>
  restriccionDe(`update bancos.cuentas_bancarias set ${asignacion} where id = $1`, valor === null ? [id] : [id, valor]);

describe('bancos.cuentas_bancarias: tarjeta de crédito', () => {
  it('el tipo debe ser monetaria, ahorro o tarjeta de crédito', async () => {
    const id = await crearCuentaSinSaldo(cuenta.propietario);
    expect(await cambiarCuenta(id, `tipo = 'otro'`)).toBe('cuentas_bancarias_tipo_valido');
    expect(await cambiarCuenta(id, `tipo = 'ahorro'`)).toBeNull();
  });

  it('una tarjeta exige los últimos 4 dígitos, y solo la tarjeta lleva datos de tarjeta', async () => {
    const datos = 'cuentas_bancarias_datos_de_tarjeta';
    const id = await crearCuentaSinSaldo(cuenta.propietario);
    expect(await cambiarCuenta(id, `tipo = 'tarjeta_de_credito'`)).toBe(datos);
    expect(await cambiarCuenta(id, `limite_de_credito = 100`)).toBe(datos);
    expect(await cambiarCuenta(id, `ultimos_4 = '1234'`)).toBe(datos);
    expect(
      await cambiarCuenta(
        id,
        `tipo = 'tarjeta_de_credito', ultimos_4 = '1234', limite_de_credito = 5000, dia_de_corte = 31, dias_para_pagar = 25`,
      ),
    ).toBeNull();
  });

  it('los últimos 4 son cuatro dígitos; el límite es positivo; el corte va de 1 a 31 y los días de 1 a 60', async () => {
    const id = await crearTarjeta();
    for (const malo of ['123', 'abcd', '12a4'])
      expect(await cambiarCuenta(id, 'ultimos_4 = $2', malo)).toBe('cuentas_bancarias_ultimos_4_validos');
    expect(await cambiarCuenta(id, 'limite_de_credito = $2', 0)).toBe('cuentas_bancarias_limite_positivo');
    for (const malo of [0, 32])
      expect(await cambiarCuenta(id, 'dia_de_corte = $2', malo)).toBe('cuentas_bancarias_dia_de_corte_valido');
    for (const malo of [0, 61])
      expect(await cambiarCuenta(id, 'dias_para_pagar = $2', malo)).toBe('cuentas_bancarias_dias_para_pagar_validos');
    expect(await cambiarCuenta(id, 'dia_de_corte = 1, dias_para_pagar = 60')).toBeNull();
  });

  it('la tarjeta principal no puede ser ella misma', async () => {
    const id = await crearTarjeta();
    const otraTarjeta = await crearTarjeta();
    expect(await cambiarCuenta(id, 'tarjeta_principal_id = $2', id)).toBe('cuentas_bancarias_principal_distinta');
    expect(await cambiarCuenta(id, 'tarjeta_principal_id = $2', otraTarjeta)).toBeNull();
  });
});

describe('bancos.cortes_de_tarjeta', () => {
  const corte = (cuentaId: string, valores: Record<string, unknown> = {}) => {
    const fila = {
      empresa_id: cuenta.empresaId,
      cuenta_bancaria_id: cuentaId,
      fecha_de_corte: '2026-11-15',
      fecha_limite_de_pago: '2026-12-05',
      saldo_al_corte: '1500.00',
      ...valores,
    };
    const columnas = Object.keys(fila);
    return restriccionDe(
      `insert into bancos.cortes_de_tarjeta (${columnas.join(', ')}) values (${columnas.map((_, i) => `$${i + 1}`).join(', ')})`,
      Object.values(fila),
    );
  };

  it('acepta un corte y rechaza repetir la fecha en la misma tarjeta', async () => {
    const id = await crearTarjeta();
    expect(await corte(id)).toBeNull();
    expect(await corte(id)).toBe('cortes_de_tarjeta_cuenta_fecha_unico');
    expect(await corte(id, { fecha_de_corte: '2026-12-15', fecha_limite_de_pago: '2026-12-15' })).toBeNull();
  });

  it('la fecha límite no es anterior al corte, los pagos no son negativos y las observaciones van de 1 a 500', async () => {
    const id = await crearTarjeta();
    expect(await corte(id, { fecha_limite_de_pago: '2026-11-14' })).toBe('cortes_de_tarjeta_limite_desde_el_corte');
    expect(await corte(id, { pago_minimo: '-1' })).toBe('cortes_de_tarjeta_pago_minimo_valido');
    expect(await corte(id, { pago_de_contado: '-1' })).toBe('cortes_de_tarjeta_pago_de_contado_valido');
    for (const mala of ['', 'x'.repeat(501)])
      expect(await corte(id, { observaciones: mala })).toBe('cortes_de_tarjeta_observaciones_validas');
    expect(await corte(id, { pago_minimo: '0', pago_de_contado: '0', observaciones: 'x'.repeat(500) })).toBeNull();
  });

  it('la cuenta debe ser de la misma empresa', async () => {
    const ajena = await crearCuentaSinSaldo(otra.propietario);
    expect(await corte(ajena)).toBe('cortes_de_tarjeta_cuenta_de_la_empresa_fk');
  });
});

describe('bancos.cuotas_de_tarjeta y conciliaciones.corte_id', () => {
  const cargoDe = async (tarjetaId: string): Promise<string> => {
    const [fila] = await comoPropietario<{ id: string }>(
      `insert into bancos.movimientos (empresa_id, cuenta_bancaria_id, tipo, fecha, monto, concepto_id)
       values ($1, $2, 'debito', '2026-11-10', 300, $3) returning id`,
      [cuenta.empresaId, tarjetaId, conceptoId],
    );
    return fila!.id;
  };
  const cuota = (movimientoId: string, numero: number, monto = '100.00') =>
    restriccionDe(
      'insert into bancos.cuotas_de_tarjeta (empresa_id, movimiento_id, numero, monto) values ($1, $2, $3, $4)',
      [cuenta.empresaId, movimientoId, numero, monto],
    );

  it('numera las cuotas de 1 a 60 sin repetir y con monto positivo', async () => {
    const cargo = await cargoDe(await crearTarjeta());
    expect(await cuota(cargo, 1)).toBeNull();
    expect(await cuota(cargo, 1)).toBe('cuotas_de_tarjeta_numero_unico');
    for (const mala of [0, 61]) expect(await cuota(cargo, mala)).toBe('cuotas_de_tarjeta_numero_valido');
    expect(await cuota(cargo, 2, '0')).toBe('cuotas_de_tarjeta_monto_positivo');
  });

  it('eliminar el cargo elimina sus cuotas', async () => {
    const cargo = await cargoDe(await crearTarjeta());
    for (const numero of [1, 2, 3]) await cuota(cargo, numero);
    await comoPropietario('delete from bancos.movimientos where id = $1', [cargo]);
    const [fila] = await comoPropietario<{ n: string }>(
      'select count(*) as n from bancos.cuotas_de_tarjeta where movimiento_id = $1',
      [cargo],
    );
    expect(fila!.n).toBe('0');
  });

  it('un corte concilia una sola vez y la conciliación lleva su fin de período', async () => {
    const tarjetaId = await crearTarjeta();
    const [corte] = await comoPropietario<{ id: string }>(
      `insert into bancos.cortes_de_tarjeta (empresa_id, cuenta_bancaria_id, fecha_de_corte, fecha_limite_de_pago, saldo_al_corte)
       values ($1, $2, '2026-11-15', '2026-12-05', 10) returning id`,
      [cuenta.empresaId, tarjetaId],
    );
    const conciliar = (mes: number, hasta: string | null) =>
      restriccionDe(
        'insert into bancos.conciliaciones (empresa_id, cuenta_bancaria_id, anio, mes, hasta, corte_id) values ($1, $2, 2026, $3, $4, $5)',
        [cuenta.empresaId, tarjetaId, mes, hasta, corte!.id],
      );
    expect(await conciliar(11, null)).toMatch(/hasta/);
    expect(await conciliar(11, '2026-11-15')).toBeNull();
    expect(await conciliar(12, '2026-12-15')).toBe('conciliaciones_corte_unico');
  });
});

describe('bancos.transferencias.concepto_id y la parte compra_en_cuotas', () => {
  it('el concepto de la transferencia es de la misma empresa', async () => {
    const origen = await crearCuentaSinSaldo(cuenta.propietario);
    const destino = await crearTarjeta();
    const insertar = (concepto: string | null, empresa: string) =>
      restriccionDe(
        `insert into bancos.transferencias (empresa_id, cuenta_origen_id, cuenta_destino_id, fecha, monto, concepto_id)
         values ($1, $2, $3, '2026-11-20', 50, $4)`,
        [empresa, origen, destino, concepto],
      );
    expect(await insertar(null, cuenta.empresaId)).toBeNull();
    expect(await insertar(conceptoId, cuenta.empresaId)).toBeNull();
    const ajeno = await conceptoGeneral(otra.propietario);
    expect(await insertar(ajeno, cuenta.empresaId)).toBe('transferencias_concepto_de_la_empresa_fk');
  });

  it('«compra en cuotas» es una parte de apertura de tipo débito', async () => {
    const tarjetaId = await crearTarjeta();
    const cabecera = await crearCabecera(cuenta.empresaId, tarjetaId);
    const parte = (tipo: string) =>
      restriccionDe(
        `insert into bancos.movimientos (empresa_id, cuenta_bancaria_id, tipo, fecha, monto, concepto_id, parte_de_apertura, saldo_inicial_id, saldo_inicial)
         values ($1, $2, $3, '2026-11-01', 200, $4, 'compra_en_cuotas', $5, true)`,
        [cuenta.empresaId, tarjetaId, tipo, conceptoId, cabecera],
      );
    expect(await parte('credito')).toBe('movimientos_tipo_de_la_parte');
    expect(await parte('debito')).toBeNull();
  });
});
