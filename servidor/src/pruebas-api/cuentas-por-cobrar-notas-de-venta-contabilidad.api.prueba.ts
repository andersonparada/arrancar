/** FEL-C12 con Contabilidad en marcha: la partida de la nota de débito y la de la rebaja. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { iniciarContabilidadDeVentas } from './soporte/contabilidad-de-ventas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import { trabajar } from './ventas-anular-certificada.soporte.js';
import { certificadaDe, rechazarEnLaSat } from './ventas-con-aceptacion.soporte.js';
import {
  prepararConCertificador,
  sinSegundaPersonaEnLasRebajas,
  venderCertificada,
} from './ventas-con-certificador.soporte.js';
import { notasDe } from './ventas-notas-de-venta.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
type Rol = 'clientes' | 'ingresos_por_ventas' | 'iva_debito_fiscal' | 'devoluciones_por_regularizar';
const ROLES: Rol[] = ['clientes', 'ingresos_por_ventas', 'iva_debito_fiscal', 'devoluciones_por_regularizar'];
let cuentas: Record<Rol, string>;
let e: Awaited<ReturnType<typeof prepararConCertificador>>;
let motor: MotorDePrueba;
let ventaId: string;

const saldos = async () => {
  await e.cuenta.propietario.post(`${RUTA_DE_HECHOS}/reprocesar`, {});
  const leidos = {} as Record<Rol, number>;
  for (const rol of ROLES) leidos[rol] = await saldoDeLaCuenta(cuentas[rol]);
  return leidos;
};

/** Lo que cada documento vigente del cliente tiene pendiente en la cartera. */
async function saldosEnLaCartera(): Promise<string[]> {
  const ruta = `/api/cuentas-por-cobrar/documentos?clienteId=${e.clienteId}&limite=200`;
  const { elementos } = (await e.cuenta.propietario.get(ruta)).cuerpo as {
    elementos: { id: string; clase: string; saldo: string }[];
  };
  return elementos.filter((d) => d.saldo !== '0.00').map((d) => `${d.clase} ${d.id} ${d.saldo}`);
}

async function pedirNota(clase: 'debito' | 'rebaja', monto: string) {
  const { conceptoSugeridoId } = (await e.cuenta.propietario.get(notasDe(ventaId))).cuerpo;
  const respuesta = await e.cuenta.propietario.post(notasDe(ventaId), {
    ...{ clase, monto, motivo: 'Ajuste', interes: false, conceptoDeIngresoId: conceptoSugeridoId },
    claveDeIdempotencia: randomUUID(),
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  await trabajar(motor);
  return respuesta.cuerpo.id as string;
}

beforeAll(async () => {
  motor = new MotorDePrueba();
  e = await prepararConCertificador(entorno, 'notascontables', ['contabilidad']);
  cuentas = await iniciarContabilidadDeVentas<Rol>(
    e.cuenta,
    ROLES.map((rol) => [rol, null]),
  );
  await sinSegundaPersonaEnLasRebajas(entorno, e.cuenta.empresaId);
  const venta = await venderCertificada(e, { clienteId: e.clienteId });
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  ventaId = venta.cuerpo.id;
  await trabajar(motor);
});

describe('las notas de una venta certificada en la contabilidad', () => {
  it('la de débito carga Clientes contra Ventas e IVA; la rebaja hace lo contrario', async () => {
    const antes = await saldos();

    await pedirNota('debito', '56.00');
    const conDebito = await saldos();
    expect(conDebito).toMatchObject({
      clientes: antes.clientes + 5_600,
      ingresos_por_ventas: antes.ingresos_por_ventas - 5_000,
      iva_debito_fiscal: antes.iva_debito_fiscal - 600,
    });

    await pedirNota('rebaja', '112.00');
    expect(await saldos()).toMatchObject({
      clientes: conDebito.clientes - 11_200,
      ingresos_por_ventas: conDebito.ingresos_por_ventas + 10_000,
      iva_debito_fiscal: conDebito.iva_debito_fiscal + 1_200,
    });
  });

  it('la rebaja que rechaza la SAT queda por regularizar, y volver a cobrarla la salda', async () => {
    const notaId = await pedirNota('rebaja', '56.00');
    const conRebaja = await saldos();
    await rechazarEnLaSat(e, (await certificadaDe(notaId)).id);

    const rechazada = await saldos();
    expect(rechazada).toEqual({
      clientes: conRebaja.clientes,
      ingresos_por_ventas: conRebaja.ingresos_por_ventas - 5_000,
      iva_debito_fiscal: conRebaja.iva_debito_fiscal - 600,
      devoluciones_por_regularizar: conRebaja.devoluciones_por_regularizar + 5_600,
    });

    const ruta = `${VENTAS}/${ventaId}/notas-rechazadas`;
    const [pendiente] = (await e.cuenta.propietario.get(ruta)).cuerpo;
    const decision = { decision: 'volver_a_cobrar', motivo: 'El cliente paga completo' };
    const decidida = await e.cuenta.propietario.post(`${ruta}/${pendiente.id}/decidir`, decision);
    expect(decidida.estado, JSON.stringify(decidida.cuerpo)).toBe(204);
    expect(await saldos()).toEqual({
      ...rechazada,
      clientes: rechazada.clientes + 5_600,
      devoluciones_por_regularizar: conRebaja.devoluciones_por_regularizar,
    });
  });

  it('rechazada también la que la reemplazó, volver a cobrar devuelve la deuda en la cartera y en la contabilidad', async () => {
    const antes = await saldos();
    const carteraAntes = await saldosEnLaCartera();
    const notaId = await pedirNota('rebaja', '56.00');
    const ruta = `${VENTAS}/${ventaId}/notas-rechazadas`;
    await rechazarEnLaSat(e, (await certificadaDe(notaId)).id);
    const [primera] = (await e.cuenta.propietario.get(ruta)).cuerpo;
    const emitida = await e.cuenta.propietario.post(`${ruta}/${primera.id}/emitir`, {});
    expect(emitida.estado, JSON.stringify(emitida.cuerpo)).toBe(204);
    await trabajar(motor);
    await rechazarEnLaSat(e, (await certificadaDe(notaId)).id);

    const [segunda] = (await e.cuenta.propietario.get(ruta)).cuerpo;
    expect(segunda).toMatchObject({ decisiones: ['mantener', 'volver_a_cobrar'] });
    const decision = { decision: 'volver_a_cobrar', motivo: 'El cliente paga completo' };
    const decidida = await e.cuenta.propietario.post(`${ruta}/${segunda.id}/decidir`, decision);
    expect(decidida.estado, JSON.stringify(decidida.cuerpo)).toBe(204);

    expect(await saldos()).toEqual(antes);
    expect(await saldosEnLaCartera()).toEqual(carteraAntes);
    const [abono] = await comoPropietario<{ estado: string }>(
      `select d.estado from cuentas_por_cobrar.notas_de_venta n
         join cuentas_por_cobrar.documentos d on d.id = n.documento_id where n.id = $1`,
      [notaId],
    );
    expect(abono).toEqual({ estado: 'anulado' });
  });
});
