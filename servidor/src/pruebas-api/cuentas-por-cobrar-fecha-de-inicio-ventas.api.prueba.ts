/**
 * CXC-6d B (punto 28): la fecha de inicio no se mueve mientras una venta se debía en el nuevo corte; lo ya pagado se
 * avisa al revisar el cierre; y nada reabre después una deuda con fecha anterior a ella.
 */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CARTERA } from './soporte/escenario-de-cobros.js';
import { cargaDe, RUTA_DE_SALDOS_DE_CLIENTES } from './soporte/escenario-de-saldos-de-clientes.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
const MODULOS = ['terceros', 'libro-de-compras', 'libro-de-ventas', 'cuentas-por-cobrar'];

async function preparar(usuario: string): Promise<EscenarioDeVentas> {
  const escenario = await prepararEscenarioDeVentas(entorno, usuario, MODULOS);
  // Sin Bancos ni caja se cobra directo; el tope de fábrica (cero) pediría una segunda persona.
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: escenario.cuenta.empresaId });
  const tope = await entorno.soporte.put('/api/configuracion/cuentas-por-cobrar.cobros.tope_directo', {
    nivel: 'empresa',
    valor: 10000,
    motivo: 'Prueba',
  });
  expect(tope.estado, JSON.stringify(tope.cuerpo)).toBeLessThan(300);
  return escenario;
}

/** Una factura al crédito del 10/01: su id en la cartera y en el libro. */
async function venta(escenario: EscenarioDeVentas, numero: string) {
  const { propietario } = escenario.cuenta;
  const lineas = [{ conceptoDeIngresoId: escenario.conceptoId, total: '600.00' }];
  const cuerpo = documentoDeVentaDePrueba(escenario, { serie: 'F', numero, fechaEmision: '2026-01-10', lineas });
  const creada = await propietario.post(RUTA_DOCUMENTOS_DE_VENTA, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const lista = await propietario.get(`${RUTA_DE_CARTERA}/documentos?limite=200`);
  const cargo = lista.cuerpo.elementos.find((d: { numero: string }) => d.numero === numero);
  return { cargoId: cargo.id as string, libroId: creada.cuerpo.documento.id as string };
}

interface Pago {
  cargoId: string;
  monto: string;
  fecha: string;
}

async function cobrar(escenario: EscenarioDeVentas, { cargoId, monto, fecha }: Pago) {
  const respuesta = await escenario.cuenta.propietario.post(`${RUTA_DE_CARTERA}/cobros`, {
    ...{ clienteId: escenario.clienteId, forma: 'directo', medio: 'cheque', monto, fecha },
    ...{ referencia: `CH-${fecha}`, bancoDelCheque: 'Banco de prueba' },
    aplicaciones: [{ cargoId, monto }],
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

/**
 * Con Libro de ventas encendido, su propia revisión rechaza cualquier documento anterior a la fecha nueva: la de la
 * cartera se ve con él apagado.
 */
const moduloDelLibro = (escenario: EscenarioDeVentas) =>
  `/api/plataforma/cuentas/${escenario.cuenta.cuentaId}/modulos/libro-de-ventas`;
async function apagarElLibro(escenario: EscenarioDeVentas): Promise<void> {
  expect((await entorno.soporte.delete(moduloDelLibro(escenario))).estado).toBeLessThan(300);
}

const mover = (escenario: EscenarioDeVentas, fechaDeInicio: string) =>
  escenario.cuenta.propietario.put(cargaDe(escenario.cuenta), { fechaDeInicio });

async function avisoDeVentasPagadas(escenario: EscenarioDeVentas): Promise<string | null> {
  const cuadre = await escenario.cuenta.propietario.get(`${RUTA_DE_SALDOS_DE_CLIENTES}/cuadre`);
  const hallazgos = cuadre.cuerpo.revision.hallazgos as Array<{ codigo: string; mensaje: string }>;
  return hallazgos.find(({ codigo }) => codigo === 'ventas_fiadas_ya_pagadas')?.mensaje ?? null;
}

describe('mover la fecha de inicio con ventas fiadas', () => {
  it('se rechaza con saldo en el nuevo corte y se acepta, con aviso, si ya estaba pagada', async () => {
    const e = await preparar('iniciofiadas');
    const { cargoId } = await venta(e, '1');
    await cobrar(e, { cargoId: cargoId, monto: '200.00', fecha: '2026-01-20' });
    await apagarElLibro(e);

    const conSaldo = await mover(e, '2026-02-01');
    expect(conSaldo.cuerpo.error.codigo).toBe('movimiento_anterior_al_nuevo_inicio');
    expect(conSaldo.cuerpo.error.mensaje).toContain('desde el 10/01/2026');
    expect(conSaldo.cuerpo.error.mensaje).toContain('anule la venta si la va a cargar como saldo inicial');
    expect((await mover(e, '2026-01-10')).estado).toBeLessThan(300);

    expect((await entorno.soporte.put(moduloDelLibro(e))).estado).toBeLessThan(300);
    await cobrar(e, { cargoId: cargoId, monto: '400.00', fecha: '2026-01-31' });
    await apagarElLibro(e);
    expect((await mover(e, '2026-02-01')).estado).toBeLessThan(300);
    expect(await avisoDeVentasPagadas(e)).toMatch(/^Hay 1 venta fiada ya pagada antes de la fecha de inicio/);
  });

  it('pagada el mismo día del inicio todavía se debía: se rechaza', async () => {
    const e = await preparar('iniciopagadatarde');
    const { cargoId } = await venta(e, '1');
    await cobrar(e, { cargoId: cargoId, monto: '600.00', fecha: '2026-02-01' });
    await apagarElLibro(e);
    const rechazo = await mover(e, '2026-02-01');
    expect(rechazo.cuerpo.error.codigo).toBe('movimiento_anterior_al_nuevo_inicio');
  });

  it('una venta anulada ya no lo impide, ni se avisa', async () => {
    const e = await preparar('inicioanulada');
    const { libroId } = await venta(e, '1');
    const anulada = await e.cuenta.propietario.post(`${RUTA_DOCUMENTOS_DE_VENTA}/${libroId}/anular`, {
      motivo: 'Se carga como saldo inicial',
      causa: 'error_de_captura',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
    await apagarElLibro(e);
    expect((await mover(e, '2026-02-01')).estado).toBeLessThan(300);
    expect(await avisoDeVentasPagadas(e)).toBeNull();
  });
});

describe('nada reabre una deuda antes de la fecha de inicio', () => {
  it('ni el rechazo de un cheque ni la recuperación de un castigo; desde ese día, sí', async () => {
    const e = await preparar('inicioreabre');
    const { propietario } = e.cuenta;
    const pagada = await venta(e, '1');
    const cheque = await cobrar(e, { cargoId: pagada.cargoId, monto: '600.00', fecha: '2026-01-20' });
    const incobrable = await venta(e, '2');
    const castigo = await propietario.post(`${RUTA_DE_CARTERA}/castigos`, {
      ...{ cargoId: incobrable.cargoId, monto: '600.00', fecha: '2026-01-20' },
      ...{ causa: 'otra', motivo: 'Incobrable', respaldo: 'Acta 1' },
    });
    expect(castigo.estado, JSON.stringify(castigo.cuerpo)).toBe(201);
    await apagarElLibro(e);
    expect((await mover(e, '2026-02-01')).estado).toBeLessThan(300);
    expect((await entorno.soporte.put(moduloDelLibro(e))).estado).toBeLessThan(300);

    const rechazar = (fecha: string) =>
      propietario.post(`${RUTA_DE_CARTERA}/cobros/${cheque}/rechazar`, { motivo: 'Sin fondos', fecha });
    const recuperar = (fecha: string) =>
      propietario.post(`${RUTA_DE_CARTERA}/castigos/${castigo.cuerpo.id}/recuperaciones`, {
        ...{ monto: '100.00', motivo: 'Abonó', fecha },
      });
    for (const intento of [await rechazar('2026-01-25'), await recuperar('2026-01-25')]) {
      expect(intento.cuerpo.error.codigo, JSON.stringify(intento.cuerpo)).toBe('fecha_anterior_al_inicio');
    }
    for (const intento of [await rechazar('2026-02-01'), await recuperar('2026-02-01')]) {
      expect(intento.estado, JSON.stringify(intento.cuerpo)).toBeLessThan(300);
    }
  });
});
