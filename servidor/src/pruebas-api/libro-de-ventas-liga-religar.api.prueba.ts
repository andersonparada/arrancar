/**
 * VCJ-9: ligar, anular y volver a ligar una venta fiada por el camino real. A ninguna fecha la deuda se cuenta dos veces,
 * ni en el saldo, el estado de cuenta y la antigüedad, ni en la contabilidad.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { iniciarContabilidadDeVentas } from './soporte/contabilidad-de-ventas.js';
import { consultar, haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DOCUMENTOS_DE_VENTA as LIBRO } from './soporte/escenario-de-ventas.js';
import { prepararConFactura, type EscenarioConFactura } from './ventas-con-factura.soporte.js';
import { anularFactura, conceptoDelMaiz, facturaDeUnQuintal, unQuintal } from './ventas-ligadas.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const REPORTES = `/api/${P}/reportes`;
/** La contabilidad empieza el año anterior: así las fechas pasadas caben cualquier día del año. */
const INICIO = `${Number(HOY.slice(0, 4)) - 1}-01-01`;
const ENTREGA = haceDias(40);
const PRIMERA = haceDias(30);
const SEGUNDA = haceDias(20);
const CORTES = [haceDias(45), ENTREGA, PRIMERA, haceDias(25), SEGUNDA, haceDias(10), haceDias(1), HOY];
const ROLES = [
  ['clientes', null],
  ['ingresos_por_ventas', null],
  ['iva_pendiente_de_documentar', null],
  ['iva_debito_fiscal', null],
] as const;

const entorno = usarEntornoApi();
let e: EscenarioConFactura;
let conceptoId: string;
let cuentas: Record<(typeof ROLES)[number][0], string>;
let ventaId: string;
let segundaId: string;

const registrar = async (fechaEmision: string) => {
  const cambios = { fechaEmision, ventasAnotadas: [ventaId] };
  const respuesta = await e.dueno.post(LIBRO, facturaDeUnQuintal(e, conceptoId, cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.documento.id as string;
};

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'ligareligar', ['contabilidad']);
  conceptoId = await conceptoDelMaiz(e);
  cuentas = await iniciarContabilidadDeVentas(e.cuenta, ROLES, INICIO);
  const atrasada = { fecha: ENTREGA, motivoDeRetrofecha: 'Se anotó en papel' };
  ventaId = (await unQuintal(e, { fiado: true, ...atrasada })).id;
  const primeraId = await registrar(PRIMERA);
  const anulada = await anularFactura(e, primeraId);
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  segundaId = await registrar(SEGUNDA);
});

const pedir = async (ruta: string) => {
  const { estado, cuerpo } = await e.dueno.get(`${REPORTES}/${ruta}`);
  expect(estado, JSON.stringify(cuerpo)).toBe(200);
  return cuerpo;
};

/** Lo que el cliente debe al corte según cada uno de los tres reportes. */
async function deudaAl(corte: string) {
  const del = `clienteId=${e.clienteId}`;
  const estado = await pedir(`estado-de-cuenta?${del}&desde=${CORTES[0]}&hasta=${corte}`);
  const saldos = await pedir(`saldos-por-cliente?${del}&corte=${corte}`);
  const antiguedad = await pedir(`antiguedad?${del}&corte=${corte}`);
  return [
    Number(estado.saldoFinal),
    Number(saldos.totales.neto),
    Number(antiguedad.totales.total) - Number(antiguedad.totales.aFavor),
  ];
}

/** Debe menos Haber de la cuenta hasta el corte, en centavos. */
async function saldoAl(cuentaId: string, corte: string): Promise<number> {
  const [fila] = await consultar<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and p.estado = 'contabilizada' and p.fecha <= $2::date`,
    [cuentaId, corte],
  );
  return Number(fila!.saldo);
}

describe('una venta fiada ligada, soltada y vuelta a ligar con una factura anterior a la anulación', () => {
  it('la segunda factura entra a la cartera el día en que se anuló la primera', async () => {
    const [factura] = await comoPropietario<{ ingresado: string; sustituido: string }>(
      `select f.ingresado_el::text as ingresado, v.sustituido_el::text as sustituido
         from cuentas_por_cobrar.documentos f
         join cuentas_por_cobrar.documentos v on v.sustituido_por_id = f.id
        where f.documento_id = $1`,
      [segundaId],
    );

    expect(factura).toEqual({ ingresado: HOY, sustituido: HOY });
  });

  it('saldo, estado de cuenta y antigüedad dicen una sola vez la deuda a cualquier fecha', async () => {
    const deudas: [string, number[]][] = [];
    for (const corte of CORTES) deudas.push([corte, await deudaAl(corte)]);

    expect(deudas).toEqual(CORTES.map((corte) => [corte, Array(3).fill(corte < ENTREGA ? 0 : 112)]));
  });

  it('en la contabilidad, Clientes, el ingreso y el IVA tampoco se duplican', async () => {
    const { clientes, ingresos_por_ventas: ingresos } = cuentas;
    for (const corte of CORTES) {
      const pendiente = await saldoAl(cuentas.iva_pendiente_de_documentar, corte);
      const debito = await saldoAl(cuentas.iva_debito_fiscal, corte);
      const leido = [await saldoAl(clientes, corte), await saldoAl(ingresos, corte), pendiente + debito];

      // Entre la segunda factura y la anulación el IVA se ve cruzado entre sus dos cuentas, pero suma lo mismo.
      expect([corte, ...leido]).toEqual([corte, ...(corte < ENTREGA ? [0, 0, 0] : [11_200, -10_000, -1_200])]);
    }
    expect(await saldoAl(cuentas.iva_pendiente_de_documentar, HOY)).toBe(0);
  });
});
