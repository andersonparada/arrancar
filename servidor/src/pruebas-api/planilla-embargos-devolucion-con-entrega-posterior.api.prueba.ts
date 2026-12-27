/**
 * PL-EMB-2c: una resolución posterior que manda entregar lo retenido detiene la devolución que ya se autorizó, también
 * por Bancos, la que todavía espera autorización y la que se pide después citando la resolución vieja (§43.19).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { pedirDevolucion, registrarLevantamiento, resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import {
  autorizarDevolver,
  codigoDe,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();

const preparar = async (nombre: string) => {
  const base = await prepararEmbargoRetenido(entorno, nombre);
  await base.configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
  return base;
};

const mandarEntregar = (base: EmbargoRetenido) =>
  registrarLevantamiento(base.cuenta.propietario, base.embargoId, {
    numero: 'L-2',
    destinoDeLoRetenido: 'entregar_al_acreedor',
  });

const porBanco = (base: EmbargoRetenido) => reintegrarEmbargo(base, { monto: '10.00', forma: 'por_banco' });

describe('la devolución ya autorizada', () => {
  let base: EmbargoRetenido;
  let porPagar: string;

  beforeAll(async () => {
    base = await preparar('Entrega tras autorizar');
    await autorizarDevolver(base, '90.00');
    const registrado = await porBanco(base);
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    porPagar = registrado.cuerpo.id as string;
    await mandarEntregar(base);
  });

  it('ya no se paga la que esperaba en Bancos', async () => {
    const pagado = await base.cuenta.propietario.post(
      `${RUTA_DE_DESCUENTOS}/${base.embargoId}/reintegros/${porPagar}/pagar`,
      { forma: 'transferencia', cuentaBancariaId: base.cuentaBancariaId },
    );

    expect(codigoDe(pagado)).toBe('autorizacion_desactualizada');
  });

  it('ni se registra otra', async () => {
    expect(codigoDe(await porBanco(base))).toBe('autorizacion_desactualizada');
  });
});

describe('la devolución pedida con una resolución que otra posterior supera', () => {
  let base: EmbargoRetenido;
  let vieja: string;
  let pendiente: string;

  const pedir = (resolucionId: string) =>
    pedirDevolucion(base.cuenta.propietario, base.embargoId, { resolucionId, monto: '90.00' });

  const sirven = async () => {
    const resumen = await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/resoluciones`);
    const todas = resumen.cuerpo.resoluciones as Array<{ id: string; sirveParaDevolver: boolean }>;
    return todas.filter(({ sirveParaDevolver }) => sirveParaDevolver).map(({ id }) => id);
  };

  beforeAll(async () => {
    base = await preparar('Entrega antes de autorizar');
    vieja = await registrarLevantamiento(base.cuenta.propietario, base.embargoId);
    const pedida = await pedir(vieja);
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    pendiente = pedida.cuerpo.id as string;
    await mandarEntregar(base);
  });

  it('la que esperaba ya no se autoriza', async () => {
    const resuelta = await resolverSolicitud(base.autorizador, pendiente);

    expect(codigoDe(resuelta)).toBe('resolucion_no_permite_devolver');
  });

  it('ni se pide otra con la vieja', async () => {
    const rechazada = await resolverSolicitud(base.autorizador, pendiente, 'rechazar');
    expect(rechazada.estado, JSON.stringify(rechazada.cuerpo)).toBe(200);

    expect(codigoDe(await pedir(vieja))).toBe('resolucion_no_permite_devolver');
    expect(await sirven()).toEqual([]);
  });

  it('con una posterior que vuelve a mandar devolver, sí', async () => {
    const nueva = await registrarLevantamiento(base.cuenta.propietario, base.embargoId, { numero: 'L-3' });
    expect(await sirven()).toEqual([nueva]);

    const pedida = await pedir(nueva);

    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    const resuelta = await resolverSolicitud(base.autorizador, pedida.cuerpo.id as string);
    expect(resuelta.estado, JSON.stringify(resuelta.cuerpo)).toBe(200);
  });
});
