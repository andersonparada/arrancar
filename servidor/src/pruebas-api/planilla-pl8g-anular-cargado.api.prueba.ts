/**
 * PL-8g (§37.27, 1): anular por error un anticipo cargado por Excel no pregunta por la caja; si se manda la respuesta o
 * el correcto se rechaza, y cargar a la otra persona por Excel deja a A en cero y a B con su saldo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { cargarAnticipo } from './planilla-anticipos-cargados.soporte.js';
import { RUTA_DE_DESCUENTOS as RUTA, crearDescuento, prestamoDe, recibosDe } from './planilla-descuentos.soporte.js';
import {
  calcular,
  escenarioNuevo,
  finiquito,
  ordinariaAprobada,
  prepararCuenta,
  terminar,
  type Contexto,
} from './planilla-pl8d-terminar.soporte.js';
import type { EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let contexto: Contexto;

beforeAll(async () => {
  contexto = await prepararCuenta(entorno, 'anularcargado');
});

const anticipo = (trabajadorId: string, cambios: Record<string, unknown> = {}) => ({
  trabajadorId,
  clase: 'anticipo',
  forma: 'cuota',
  cuota: '100.00',
  montoTotal: '500.00',
  fechaDeInicio: '2026-03-02',
  ...cambios,
});

const anular = (id: string, datos: Record<string, unknown> = {}) =>
  contexto.cuenta.propietario.post(`${RUTA}/${id}/anular`, {
    motivo: 'Se cargó a la persona equivocada',
    causa: 'registro_por_error',
    ...datos,
  });

const estadoDe = async (id: string) => (await contexto.cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo.estado;

const correctoPara = (trabajadorId: string) => ({
  trabajadorId,
  monto: '500.00',
  pagador: 'Caja',
  constancia: 'firma',
});

describe('lo que no se pregunta no se descarta en silencio', () => {
  it('en un anticipo cargado, con la respuesta o con el correcto se rechaza y sigue vigente', async () => {
    const [a, b] = [await escenarioNuevo(contexto), await escenarioNuevo(contexto)];
    const { id } = await cargarAnticipo(contexto.cuenta.propietario, anticipo(a.trabajadorId));

    const conRespuesta = await anular(id, { dineroDeLaCaja: 'no_salio' });
    const conCorrecto = await anular(id, { correcto: correctoPara(b.trabajadorId) });

    expect(conRespuesta.cuerpo.error.codigo).toBe('datos_de_la_caja_no_aplican');
    expect(conCorrecto.cuerpo.error.codigo).toBe('datos_de_la_caja_no_aplican');
    expect(await estadoDe(id)).toBe('vigente');
  });

  it('en una deuda con el patrono también', async () => {
    const a = await escenarioNuevo(contexto);
    const { id } = await crearDescuento(
      contexto.cuenta.propietario,
      prestamoDe(a, {
        clase: 'deuda_con_el_patrono',
        subtipoDeDeuda: 'prestamo',
        constanciaTipo: 'documento_firmado',
        constanciaFecha: '2026-03-02',
        montoTotal: '500.00',
        beneficiarioTerceroId: null,
      }),
    );

    const respuesta = await anular(id, { dineroDeLaCaja: 'no_salio' });

    expect(respuesta.cuerpo.error.codigo).toBe('datos_de_la_caja_no_aplican');
    expect(await estadoDe(id)).toBe('vigente');
  });
});

const lineasDe = async (planillaId: string) =>
  (await recibosDe(contexto.cuenta.propietario, planillaId)).flatMap(({ lineas }) => lineas);

const montoEn = async (planillaId: string, descuentoId: string) =>
  (await lineasDe(planillaId)).find((linea) => linea.descuentoProgramadoId === descuentoId)?.monto;

/** La planilla ordinaria siguiente y el finiquito de la persona, con lo que cada uno toma de ese descuento. */
async function ordinariaYFiniquito(persona: EscenarioDePlanilla, descuentoId: string) {
  const fin = '2026-03-06';
  await terminar(contexto, persona, fin);
  const ordinaria = await ordinariaAprobada(contexto, persona, 0);
  const liquidacion = await finiquito(contexto, persona, { desde: fin, hasta: fin });
  await calcular(contexto, liquidacion);
  return [await montoEn(ordinaria, descuentoId), await montoEn(liquidacion, descuentoId)];
}

describe('anular a A y cargar a B por Excel', () => {
  it('A queda en cero y sin descuento, B debe su saldo y la caja no se mueve', async () => {
    const [a, b] = [await escenarioNuevo(contexto), await escenarioNuevo(contexto)];
    const deA = await cargarAnticipo(contexto.cuenta.propietario, anticipo(a.trabajadorId));

    const respuesta = await anular(deA.id);
    const deB = await cargarAnticipo(
      contexto.cuenta.propietario,
      anticipo(b.trabajadorId, { montoTotal: '300.00', cuota: '60.00' }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const codigos = respuesta.cuerpo.advertencias.map(({ codigo }: { codigo: string }) => codigo);
    expect(codigos).toEqual(expect.arrayContaining(['saldo_en_la_apertura', 'cargar_anticipo_de_otra_persona']));
    expect(await ordinariaYFiniquito(a, deA.id)).toEqual([undefined, undefined]);
    // B debe su saldo: la ordinaria toma su cuota y el finiquito retiene lo que alcanza del resto.
    expect(await ordinariaYFiniquito(b, deB.id)).toEqual(['60.00', expect.any(String)]);
    const eventos = await comoPropietario(
      `select 1 from core.registro_de_eventos where datos->>'descuentoId' = any($1::text[])
        and nombre in ('planilla.anticipo_pagado', 'planilla.anticipo_anulado')`,
      [[deA.id, deB.id]],
    );
    expect(eventos).toEqual([]);
  });
});
