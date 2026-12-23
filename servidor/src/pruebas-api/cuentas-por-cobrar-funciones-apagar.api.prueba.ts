import { beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/cuentas-por-cobrar.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import {
  auditoriaDe,
  cambio,
  leerFila,
  MODULOS_DE_VENTAS,
  reiniciar,
  fijar,
  RUTA_DE_FUNCIONES,
} from './soporte/cuentas-por-cobrar-funciones.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

/** Un cobro de Q40 que no se aplicó a ningún cargo: saldo a favor del cliente de la cuenta. */
async function cobroSinAplicar(): Promise<string> {
  const [fila] = await comoPropietario<{ id: string }>(
    `insert into cuentas_por_cobrar.cobros (empresa_id, cuenta_id, cliente_id, numero, anio_de_numero, clase_de_recibo, forma, fecha, monto)
     select empresa_id, cuenta_id, cliente_id, 1, 0, 'cobro', 'saldo_inicial', '2026-11-20', 40.00
     from cuentas_por_cobrar.documentos where empresa_id = $1 limit 1 returning id`,
    [cuenta.empresaId],
  );
  return fila!.id;
}

describe('apagar la cartera', () => {
  beforeAll(async () => {
    cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Funciones cartera',
      usuario: 'funcionescartera',
      modulos: MODULOS_DE_VENTAS,
    });
  });

  it('el crédito se apaga aunque haya saldos; la cartera no, mientras haya algo por cobrar', async () => {
    const { clienteId } = await registrarCliente(cuenta, 'Cliente con saldo');
    await comoPropietario(
      `insert into cuentas_por_cobrar.documentos (empresa_id, cuenta_id, origen, clase, tipo, cliente_id, numero, fecha_emision, vencimiento, total, saldo_al_inicio)
       values ($1, $2, 'saldo_inicial', 'cargo', 'factura', $3, 'F-1', '2026-11-01', '2026-12-01', 300.00, 250.00)`,
      [cuenta.empresaId, cuenta.cuentaId, clienteId],
    );

    const soloCredito = await cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio({ credito: false }));
    const conCartera = await cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio({ credito: false, cartera: false }));

    expect(soloCredito.estado).toBe(200);
    expect(conCartera.estado).toBe(422);
    expect(conCartera.cuerpo.error.codigo).toBe('cartera_con_saldos');
    expect(conCartera.cuerpo.error.detalles).toEqual({ porCobrarCentavos: 25_000, aFavorCentavos: 0, clientes: 1 });
  });

  it('cobrado el saldo se apaga, y el castigo también lo saca', async () => {
    await comoPropietario(
      `insert into cuentas_por_cobrar.castigos (empresa_id, numero, anio_de_numero, cliente_id, cargo_id, fecha, monto, causa, motivo, respaldo, regimen_isr_de_la_empresa)
       select empresa_id, 1, 2026, cliente_id, id, '2026-11-20', 250.00, 'insolvencia', 'Incobrable', 'Acta 1', 'utilidades'
       from cuentas_por_cobrar.documentos where empresa_id = $1`,
      [cuenta.empresaId],
    );

    const conSaldoAFavor = await cobroSinAplicar();
    const rechazada = await cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio({ credito: false, cartera: false }));
    await comoPropietario('delete from cuentas_por_cobrar.cobros where id = $1', [conSaldoAFavor]);
    const apagada = await cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio({ credito: false, cartera: false }));

    expect(rechazada.cuerpo.error.codigo).toBe('cartera_con_saldos');
    expect(rechazada.cuerpo.error.detalles).toEqual({ porCobrarCentavos: 0, aFavorCentavos: 4_000, clientes: 1 });
    expect(apagada.estado).toBe(200);
    expect(await leerFila(cuenta.empresaId)).toMatchObject({ credito: false, cartera: false });
  });
});

describe('la orden admite_documentos_nuevos sigue a la cartera', () => {
  it('Libro de ventas y Bancos preguntan y la respuesta cambia al encender la cartera', async () => {
    const [usuario] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
      cuenta.usuario,
    ]);
    const operador = {
      cuentaId: cuenta.cuentaId,
      empresaId: cuenta.empresaId,
      usuarioId: usuario!.id,
      esSuperacceso: false,
    };
    const preguntar = () => mediador.enviar(operador, 'cuentas-por-cobrar.admite_documentos_nuevos', {});
    const apagada = await preguntar();

    const encendida = await cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio());

    expect(apagada).toEqual({ admite: false });
    expect(encendida.estado, JSON.stringify(encendida.cuerpo)).toBe(200);
    expect(await preguntar()).toEqual({ admite: true });
  });
});

describe('apagar la caja', () => {
  let cajaId: string;

  beforeAll(async () => {
    cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Funciones caja',
      usuario: 'funcionescaja',
      modulos: MODULOS_DE_VENTAS,
    });
    await reiniciar(cuenta.empresaId);
    await fijar(cuenta.empresaId, 'caja = true');
    const [usuario] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
      cuenta.usuario,
    ]);
    const [caja] = await comoPropietario<{ id: string }>(
      `insert into cuentas_por_cobrar.cajas (empresa_id, nombre) values ($1, 'Mostrador') returning id`,
      [cuenta.empresaId],
    );
    cajaId = caja!.id;
    await comoPropietario(
      `insert into cuentas_por_cobrar.turnos (empresa_id, caja_id, numero, anio_de_numero, responsable_id, fecha_de_operacion, fondo_inicial)
       values ($1, $2, 1, 2026, $3, '2026-11-30', 100.00)`,
      [cuenta.empresaId, cajaId, usuario!.id],
    );
  });

  it('con un turno abierto no se apaga', async () => {
    const respuesta = await cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio({ caja: false }));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('caja_con_turno_abierto');
  });

  it('cerrado el turno con efectivo contado, tampoco: primero se retira', async () => {
    await comoPropietario(
      `update cuentas_por_cobrar.turnos set estado = 'cerrado', cerrado_en = now(), foto_de_cierre = '{}' where caja_id = $1`,
      [cajaId],
    );
    await comoPropietario(
      `insert into cuentas_por_cobrar.arqueos (empresa_id, turno_id, caja_id, clase, arqueado_por, efectivo_contado, efectivo_esperado, diferencia)
       select t.empresa_id, t.id, t.caja_id, 'de_cierre', t.responsable_id, 80.00, 80.00, 0 from cuentas_por_cobrar.turnos t where t.caja_id = $1`,
      [cajaId],
    );

    const respuesta = await cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio({ caja: false }));

    expect(respuesta.cuerpo.error.codigo).toBe('caja_con_efectivo_sin_retirar');
  });

  it('con el efectivo en cero pero cheques sin depositar, tampoco se apaga', async () => {
    await comoPropietario(
      `update cuentas_por_cobrar.arqueos set efectivo_contado = 0, efectivo_esperado = 0,
         cheques_contados = 5000.00, cheques_esperados = 5000.00, diferencia_de_cheques = 0 where caja_id = $1`,
      [cajaId],
    );

    const respuesta = await cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio({ caja: false }));

    expect(respuesta.cuerpo.error.codigo).toBe('caja_con_efectivo_sin_retirar');
    expect(respuesta.cuerpo.error.mensaje).toContain('efectivo o cheques');
  });

  it('con el efectivo retirado se apaga; en un negocio de una persona queda autoaprobada y auditada', async () => {
    await comoPropietario(
      `update cuentas_por_cobrar.arqueos set cheques_contados = 0, cheques_esperados = 0 where caja_id = $1`,
      [cajaId],
    );

    const respuesta = await cuenta.propietario.put(
      RUTA_DE_FUNCIONES,
      cambio({ caja: false, motivo: 'Cerramos la caja' }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const [autorizacion] = await comoPropietario<{ accion: string; autoaprobada: boolean; usada_en: string | null }>(
      `select accion, autoaprobada, usada_en from cuentas_por_cobrar.autorizaciones_de_caja where empresa_id = $1`,
      [cuenta.empresaId],
    );
    expect(autorizacion).toMatchObject({ accion: 'apagar_funcion', autoaprobada: true });
    expect(autorizacion!.usada_en).not.toBeNull();
    const acciones = (await auditoriaDe('cuentas-por-cobrar.autorizaciones', cuenta.empresaId)).map(
      (fila) => fila.accion,
    );
    expect(acciones).toContain('autorizar');
  });
});
