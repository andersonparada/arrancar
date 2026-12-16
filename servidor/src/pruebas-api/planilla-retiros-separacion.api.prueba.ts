import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { auditoriaDe, cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERMISOS_DE_PAGOS,
  RUTA_DE_PAGOS,
  RUTA_DE_RETIROS,
  fijarTopeDeRetiros,
  darCuentaBancaria,
  fijarVariableDePlanilla,
  planillaAprobada,
} from './planilla-pagos.soporte.js';

/**
 * PL-9, decisión del representante (2026-12-14): separación de funciones del retiro (`bloquear` o `avisar`), cheque a
 * nombre del usuario custodio, tope por pagar y aviso de «aprobó y paga».
 */
const entorno = usarEntornoApi();
const SEPARACION = 'planilla.retiros.separacion_de_funciones';
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let abridor: ClienteApi;
let custodio: ClienteApi;
let custodioId: string;
let semana = 0;
let semanas = 0;

const permisosDePagar = [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.pagos.ver', 'planilla.pagos.pagar'];

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Separación de retiros',
    usuario: 'propietarioseparacion',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De separación',
    permisos: [...permisosDePagar, 'planilla.planillas.aprobar'],
  });
  abridor = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Abridor',
    apellidos: 'De separación',
    permisos: [...permisosDePagar, 'planilla.pagos.anular'],
  });
  custodio = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Custodio',
    apellidos: 'De separación',
    permisos: permisosDePagar,
  });
  custodioId = (await custodio.get('/api/sesion')).cuerpo.usuario.id as string;
});

afterAll(async () => {
  await fijarAprobaciones(entorno, cuenta.empresaId, { ...SIN_APROBACIONES, niveles: null });
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

/** Abre un retiro de Q 3,000.00 con el cliente dado; el custodio es siempre el usuario «Custodio». */
async function abrir(cliente: ClienteApi, forma: 'cheque' | 'nota_de_debito', extra: Record<string, unknown> = {}) {
  const { cuentaBancariaId, chequeraId } = await cuentaConChequera(
    cuenta.propietario,
    `Separación ${semana++}-${Math.random()}`,
    '50000.00',
  );
  const destino = forma === 'cheque' ? { chequeraId } : { cuentaBancariaId, referencia: 'B-200' };
  return cliente.post(RUTA_DE_RETIROS, {
    forma,
    monto: '3000.00',
    custodioUsuarioId: custodioId,
    ...destino,
    ...extra,
  });
}

const faltanteTotal = {
  devuelto: '0.00',
  faltante: '3000.00',
  motivoDeFaltante: 'Se perdió el sobre con el efectivo',
  destinoDelFaltante: 'perdida',
};
const liquidar = (cliente: ClienteApi, id: string) => cliente.post(`${RUTA_DE_RETIROS}/${id}/liquidar`, faltanteTotal);
const anular = (cliente: ClienteApi, id: string) =>
  cliente.post(`${RUTA_DE_RETIROS}/${id}/anular`, { motivo: 'El efectivo no se necesitó' });

describe('el tope del retiro (planilla.retiros.tope)', () => {
  it('por_pagar: lo retirado no pasa de lo aprobado y pendiente, menos lo que otros retiros no han repartido', async () => {
    await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'por_pagar');
    const sinAprobar = await abrir(abridor, 'cheque');
    const { netoCentavos } = await planillaAprobada(cuenta, { escenario, semana: semanas++, aprobador });
    const quetzales = (centavos: number) => (centavos / 100).toFixed(2);

    const demasiado = await abrir(abridor, 'cheque', { monto: quetzales(netoCentavos + 1) });
    const justo = await abrir(abridor, 'cheque', { monto: quetzales(netoCentavos) });
    const otroMas = await abrir(abridor, 'cheque', { monto: '0.01' });
    const anulado = await anular(cuenta.propietario, justo.cuerpo.id);
    const yaCabe = await abrir(abridor, 'cheque', { monto: '0.01' });
    await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
    const sinTope = await abrir(abridor, 'cheque');

    expect(sinAprobar.estado).toBe(422);
    expect(sinAprobar.cuerpo.error.codigo).toBe('retiro_pasa_del_tope');
    expect(demasiado.cuerpo.error.codigo).toBe('retiro_pasa_del_tope');
    expect(justo.estado, JSON.stringify(justo.cuerpo)).toBe(201);
    expect(otroMas.cuerpo.error.codigo).toBe('retiro_pasa_del_tope');
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(yaCabe.estado, JSON.stringify(yaCabe.cuerpo)).toBe(201);
    expect(sinTope.estado).toBe(201);
    for (const { cuerpo } of [yaCabe, sinTope]) await anular(cuenta.propietario, cuerpo.id);
  });
});

describe('el cheque sale a nombre del usuario custodio', () => {
  beforeAll(() => fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope'));

  it('rechaza otro nombre y acepta el del usuario; no lleva `creadoPor` en la respuesta', async () => {
    const otroNombre = await abrir(abridor, 'cheque', { custodio: 'Un cómplice cualquiera' });
    const sinTexto = await abrir(abridor, 'cheque');
    const mismoNombre = await abrir(abridor, 'cheque', { custodio: ' custodio  DE separación ' });

    expect(otroNombre.estado).toBe(400);
    expect(otroNombre.cuerpo.error.codigo).toBe('custodio_invalido');
    expect(sinTexto.estado, JSON.stringify(sinTexto.cuerpo)).toBe(201);
    expect(sinTexto.cuerpo.custodio).toBe('Custodio De separación');
    expect(sinTexto.cuerpo).not.toHaveProperty('creadoPor');
    expect(mismoNombre.cuerpo.custodio).toBe('Custodio De separación');
  });
});

describe('quien abrió el retiro (separación de funciones)', () => {
  beforeAll(() => fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope'));

  it('con bloquear y nota de débito, quien abrió no liquida con faltante ni anula', async () => {
    const retiro = (await abrir(abridor, 'nota_de_debito')).cuerpo;

    const liquida = await liquidar(abridor, retiro.id);
    const anula = await anular(abridor, retiro.id);
    const otraPersona = await liquidar(cuenta.propietario, retiro.id);

    expect(liquida.estado).toBe(422);
    expect(liquida.cuerpo.error.codigo).toBe('quien_abrio_no_liquida_faltante');
    expect(anula.cuerpo.error.codigo).toBe('quien_abrio_no_anula_retiro');
    expect(otraPersona.estado, JSON.stringify(otraPersona.cuerpo)).toBe(200);
  });

  it('con cheque, quien abrió sí liquida con faltante y anula (no pudo cobrarlo)', async () => {
    const uno = (await abrir(abridor, 'cheque')).cuerpo;
    const dos = (await abrir(abridor, 'cheque')).cuerpo;

    const liquida = await liquidar(abridor, uno.id);
    const anula = await anular(abridor, dos.id);

    expect(liquida.estado, JSON.stringify(liquida.cuerpo)).toBe(200);
    expect(anula.estado, JSON.stringify(anula.cuerpo)).toBe(200);
  });

  it('quien abrió con nota liquida devolviendo todo el sobrante sin que nada lo frene', async () => {
    const retiro = (await abrir(abridor, 'nota_de_debito')).cuerpo;

    const liquidado = await abridor.post(`${RUTA_DE_RETIROS}/${retiro.id}/liquidar`, {
      devuelto: '3000.00',
      faltante: '0.00',
    });

    expect(liquidado.estado, JSON.stringify(liquidado.cuerpo)).toBe(200);
  });

  it('con avisar se permite, con aviso, motivo y auditoría', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: SEPARACION, valor: 'avisar' });
    const paraLiquidar = (await abrir(abridor, 'nota_de_debito')).cuerpo;
    const paraAnular = (await abrir(abridor, 'nota_de_debito')).cuerpo;

    const liquida = await liquidar(abridor, paraLiquidar.id);
    const anula = await anular(abridor, paraAnular.id);
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: SEPARACION, valor: null });

    expect(liquida.estado, JSON.stringify(liquida.cuerpo)).toBe(200);
    expect(liquida.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain(
      'retiro_sin_separacion_de_funciones',
    );
    expect(anula.estado, JSON.stringify(anula.cuerpo)).toBe(200);
    expect(anula.cuerpo.avisos[0].detalle).toBe('Usted abrió este retiro');
    const rastro = (await auditoriaDe(paraLiquidar.id)).filter((fila) => fila.accion === 'autorizar');
    expect(rastro).toEqual([
      { accion: 'autorizar', recurso: 'planilla.retiros', motivo: faltanteTotal.motivoDeFaltante },
    ]);
  });

  it('si Bancos aplicaría su aprobación, el retiro se bloquea aunque la variable diga avisar', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: SEPARACION, valor: 'avisar' });
    await fijarAprobaciones(entorno, cuenta.empresaId, {
      ...SIN_APROBACIONES,
      notas_de_debito: true,
      niveles: [{ desde: '250.00', aprobadores: 1 }],
    });
    const abierto = await abrir(abridor, 'nota_de_debito');

    const liquida = await liquidar(abridor, abierto.cuerpo.id);
    await fijarAprobaciones(entorno, cuenta.empresaId, { ...SIN_APROBACIONES, niveles: null });
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: SEPARACION, valor: null });

    expect(abierto.estado, JSON.stringify(abierto.cuerpo)).toBe(201);
    expect(abierto.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('retiro_con_separacion_estricta');
    expect(liquida.estado).toBe(422);
    expect(liquida.cuerpo.error.codigo).toBe('quien_abrio_no_liquida_faltante');
  });
});

describe('quien aprobó la planilla y también la paga', () => {
  beforeAll(() => fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope'));

  it('con Bancos sin aprobaciones no se bloquea: avisa y deja rastro al repartir', async () => {
    const { reciboId } = await planillaAprobada(cuenta, { escenario, semana: semanas++, aprobador });
    const retiro = (await abrir(cuenta.propietario, 'cheque')).cuerpo;

    const reparto = await aprobador.post(`${RUTA_DE_RETIROS}/${retiro.id}/repartir`, { reciboIds: [reciboId] });

    expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(201);
    expect(reparto.cuerpo.avisos).toContainEqual({
      codigo: 'aprobo_y_paga',
      detalle: 'Usted aprobó esta planilla y también la paga',
    });
    // Las dos entradas se escriben en la misma transacción (mismo creado_en): su orden no está garantizado.
    const acciones = (await auditoriaDe(reparto.cuerpo.id)).map((fila) => fila.accion);
    expect([...acciones].sort()).toEqual(['autorizar', 'pagar']);
  });

  it('avisa también al transferir', async () => {
    await darCuentaBancaria(cuenta, escenario.trabajadorId);
    const { reciboId } = await planillaAprobada(cuenta, { escenario, semana: semanas++, aprobador });
    const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, `Transf ${Math.random()}`, '50000.00');

    const pago = await aprobador.post(`${RUTA_DE_PAGOS}/transferencia`, { reciboIds: [reciboId], cuentaBancariaId });

    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    expect(pago.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('aprobo_y_paga');
  });
});
