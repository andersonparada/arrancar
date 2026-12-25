/**
 * El costo por facturar con errores de registro y repartos (INV-SF F, revisión del código), y el fragmento de SQL de
 * «Pendiente» comparado con la función del dominio en la ficha, el filtro, el cierre y el reporte.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { sumarMeses } from '../modulos/inventarios/dominio/cierre/meses.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AJUSTES, aprobarAjuste, fijarVariable, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import { cerrarMes, revisarMes } from './soporte/escenario-de-cierres.js';
import { haceDias, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import { comprar, costoAdicional, nota, rebajar } from './soporte/escenario-de-notas.js';
import {
  prepararRecepciones,
  RUTA_COSTOS_ADICIONALES,
  RUTA_REBAJAS,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';
import { crearImagenPng } from './soporte/imagenes.js';
import { dentroDelEjercicioDe } from './soporte/reloj.js';

const entorno = usarEntornoApi();
const DIA_DEL_FALTANTE = haceDias(65);
const MES_DEL_FALTANTE = `${DIA_DEL_FALTANTE.slice(0, 7)}-01`;
let e: EscenarioDeRecepciones;

const ok = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

interface Faltante {
  ajusteId: string;
  lineaId: string;
  movimientoId: string;
  articuloId: string;
  documentoDeCompraId: string;
  entradaId: string;
}

/** Se compran 10 unidades en Q200.00, opcionalmente se rebajan por completo, y faltan las 10. */
async function faltanteDe(opciones: { soporte: boolean; sinCosto?: boolean }): Promise<Faltante> {
  const { propietario } = e.cuenta;
  const articuloId = await crearArticulo(propietario, e.referencias);
  const compra = await comprar(e, articuloId, { cantidad: '10', costo: 200, dias: 70 });
  if (opciones.sinCosto) {
    const credito = await nota(e, compra.documentoId, 200);
    ok(await rebajar(e, { lineaId: credito.lineaIds[0]!, monto: '200.00', dias: 68 }), 201);
  }
  const linea = opciones.soporte
    ? { articuloId, cantidad: '-10', causa: 'robo_o_hurto', soporteNumero: 'D-1' }
    : { articuloId, cantidad: '-10' };
  const registrado = await registrarAjuste(propietario, {
    bodegaId: e.bodegaId,
    fecha: DIA_DEL_FALTANTE,
    lineas: [linea],
  });
  const ajusteId = registrado.cuerpo.id as string;
  const lineaId = registrado.cuerpo.lineas[0].id as string;
  if (opciones.soporte) {
    const ruta = `${AJUSTES}/${ajusteId}/lineas/${lineaId}/soporte`;
    ok(await propietario.subirImagen('POST', ruta, await crearImagenPng()));
  }
  const aprobado = await aprobarAjuste(propietario, ajusteId);
  ok(aprobado);
  const kardex = await propietario.get(`/api/inventarios/documentos/${aprobado.cuerpo.documentoId}`);
  const movimientoId = kardex.cuerpo.renglones[0].movimientoId as string;
  const { documentoId: documentoDeCompraId, entradaId } = compra;
  return { ajusteId, lineaId, movimientoId, articuloId, documentoDeCompraId, entradaId };
}

async function corregir(faltante: Faltante, cantidad: string) {
  const { propietario } = e.cuenta;
  const linea = {
    articuloId: faltante.articuloId,
    cantidad,
    causa: 'error_de_registro',
    movimientoDeOrigenId: faltante.movimientoId,
  };
  const registrado = await registrarAjuste(propietario, { bodegaId: e.bodegaId, fecha: haceDias(5), lineas: [linea] });
  ok(registrado, 201);
  ok(await aprobarAjuste(propietario, registrado.cuerpo.id));
}

async function flete(faltante: Faltante) {
  const respuesta = await costoAdicional(e, { entradaIds: [faltante.entradaId], monto: '30.00' });
  ok(respuesta, 201);
  return async () =>
    ok(await e.cuenta.propietario.post(`${RUTA_COSTOS_ADICIONALES}/${respuesta.cuerpo.id}/anular`, { motivo: 'Mal' }));
}

const lineaDe = async ({ ajusteId }: Faltante) =>
  (await e.cuenta.propietario.get(`${AJUSTES}/${ajusteId}`)).cuerpo.lineas[0];

async function dejarSin({ ajusteId, lineaId }: Faltante): Promise<string> {
  const ruta = `${AJUSTES}/${ajusteId}/lineas/${lineaId}/dejar-sin-soporte`;
  const retirar = () => e.cuenta.propietario.post(ruta, { motivo: 'El acta no sirve' });
  const respuesta = await dentroDelEjercicioDe(DIA_DEL_FALTANTE, retirar);
  ok(respuesta);
  return (respuesta.cuerpo.avisos as string[]).join(' ');
}

let conFlete: Faltante;
let conRebaja: Faltante;
let conFleteAnulado: Faltante;
let sinCosto: Faltante;
let conRebajaTotal: Faltante;

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararRecepciones(entorno, 'facturacosto');
  await fijarVariable(entorno, e, { clave: 'inventarios.ajustes.aprobar_lo_propio', valor: true });
  conFlete = await faltanteDe({ soporte: true });
  conRebaja = await faltanteDe({ soporte: true });
  conFleteAnulado = await faltanteDe({ soporte: true });
  sinCosto = await faltanteDe({ soporte: false, sinCosto: true });
  conRebajaTotal = await faltanteDe({ soporte: false });
  for (let mes = `${haceDias(70).slice(0, 7)}-01`; mes <= MES_DEL_FALTANTE; mes = sumarMeses(mes, 1)) {
    ok(await cerrarMes(e.cuenta.propietario, mes));
  }
});

describe('el costo por facturar de un faltante corregido en parte, y el aviso del reparto', () => {
  it('toma el flete en proporción, y el aviso dice el reparto completo', async () => {
    await corregir(conFlete, '4');
    const anular = await flete(conFlete);

    const avisos = await dejarSin(conFlete);

    expect(avisos).toContain('Q30.00 de costos adicionales');
    expect((await lineaDe(conFlete)).costoPorFacturar).toBe('138.00');
    await anular();
    expect((await lineaDe(conFlete)).costoPorFacturar).toBe('120.00');
  });

  it('toma la rebaja en proporción', async () => {
    await corregir(conRebaja, '4');
    const credito = await nota(e, conRebaja.documentoDeCompraId, 30);
    ok(await rebajar(e, { lineaId: credito.lineaIds[0]!, monto: '30.00' }), 201);

    const avisos = await dejarSin(conRebaja);

    expect(avisos).toContain('una rebaja de Q30.00');
    expect((await lineaDe(conRebaja)).costoPorFacturar).toBe('102.00');
  });

  it('con el flete anulado no avisa', async () => {
    await (
      await flete(conFleteAnulado)
    )();

    expect(await dejarSin(conFleteAnulado)).not.toContain('costos adicionales');
  });
});

/** Lo que dicen de la línea la ficha, el filtro, el cierre y el reporte. */
async function segunCadaLector(faltante: Faltante) {
  const { propietario } = e.cuenta;
  const ajuste = (await propietario.get(`${AJUSTES}/${faltante.ajusteId}`)).cuerpo;
  const filtrados = (await propietario.get(`${AJUSTES}?factura=pendiente`)).cuerpo as { id: string }[];
  const revision = await revisarMes(propietario, sumarMeses(MES_DEL_FALTANTE, 1));
  ok(revision);
  const hallazgo = revision.cuerpo.hallazgos.find((h: any) => h.codigo === 'faltantes_por_facturar');
  const ruta = `/api/inventarios/reportes/ajustes-y-faltantes?desde=${DIA_DEL_FALTANTE}&hasta=${DIA_DEL_FALTANTE}`;
  const reporte = await propietario.get(ruta);
  const fila = reporte.cuerpo.filas.find((f: any) => !f.esTotal && f.celdas.ajuste === ajuste.numero);
  return {
    ficha: ajuste.lineas[0].factura.estado as string,
    filtro: filtrados.some(({ id }) => id === faltante.ajusteId),
    cierre: new RegExp(`Ajuste n\\.º ${ajuste.numero}(?!\\d)`).test(hallazgo?.detalle ?? ''),
    reporte: fila.celdas.fel as string,
  };
}

async function indicarSinFactura({ ajusteId, lineaId }: Faltante) {
  const ruta = `${AJUSTES}/${ajusteId}/sin-factura`;
  ok(await e.cuenta.propietario.put(ruta, { lineas: [lineaId], motivo: 'No costó nada' }));
}

async function rebajarLinea(lineaId: string, monto: string) {
  const rebaja = await rebajar(e, { lineaId, monto });
  ok(rebaja, 201);
  return async () =>
    ok(await e.cuenta.propietario.post(`${RUTA_REBAJAS}/${rebaja.cuerpo.id}/anular`, { motivo: 'Mal' }));
}

const PENDIENTE = { ficha: 'pendiente', filtro: true, cierre: true, reporte: 'Pendiente' };
const SIN_FACTURA = { ficha: 'no_se_factura', filtro: false, cierre: false, reporte: 'No se factura' };

describe('«No se factura» por no tener costo', () => {
  it('dice lo mismo en los cuatro lectores al llegar un flete, anularlo y corregir todo', async () => {
    expect(await segunCadaLector(sinCosto)).toEqual(PENDIENTE);
    await indicarSinFactura(sinCosto);
    expect(await segunCadaLector(sinCosto)).toEqual(SIN_FACTURA);

    const anular = await flete(sinCosto);
    expect(await segunCadaLector(sinCosto)).toEqual(PENDIENTE);
    expect((await lineaDe(sinCosto)).costoPorFacturar).toBe('30.00');
    await anular();
    expect(await segunCadaLector(sinCosto)).toEqual(SIN_FACTURA);

    await corregir(sinCosto, '10');
    expect(await segunCadaLector(sinCosto)).toMatchObject({ ficha: 'no_aplica', filtro: false, cierre: false });
  });
});

describe('«No se factura» de un faltante corregido en parte', () => {
  it('toma la rebaja y el flete en proporción en los cuatro lectores', async () => {
    const credito = await nota(e, conRebajaTotal.documentoDeCompraId, 200);
    const anularRebaja = await rebajarLinea(credito.lineaIds[0]!, '200.00');
    await indicarSinFactura(conRebajaTotal);
    await corregir(conRebajaTotal, '4');
    expect(await segunCadaLector(conRebajaTotal)).toEqual(SIN_FACTURA);

    const anularFlete = await flete(conRebajaTotal);
    expect(await segunCadaLector(conRebajaTotal)).toEqual(PENDIENTE);
    expect((await lineaDe(conRebajaTotal)).costoPorFacturar).toBe('18.00');
    await anularFlete();

    await anularRebaja();
    await rebajarLinea(credito.lineaIds[0]!, '120.00');
    expect(await segunCadaLector(conRebajaTotal)).toEqual(PENDIENTE);
    expect((await lineaDe(conRebajaTotal)).costoPorFacturar).toBe('48.00');
  });
});
