/**
 * Renta en especie y el contrato de Parcelas (CU-5d): la aparcería no se devenga como costo, y un contrato con renta
 * vigente no se anula, termina antes de tiempo ni edita dejándola sin sustento (aviso `parcelas.contrato_por_cambiar`).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  armarEscenarioDeAsignaciones,
  nuevoCicloDe,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearTerceroDePrueba, cuerpoDeContrato, RUTA_DE_CONTRATOS } from './soporte/escenario-de-contratos.js';
import {
  CONDICIONES_EN_ESPECIE,
  cicloConContratoDe,
  cuerpoDeRentaDe,
} from './soporte/escenario-de-renta-en-especie.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let articuloId = '';
let contraparteId = '';

const propietario = () => propietarioDe(e);
const devengar = (contratoId: string, cicloId: string, cambios: Record<string, unknown> = {}) =>
  propietario().post(`${RUTA}/renta-en-especie`, cuerpoDeRentaDe(e, { contratoId, articuloId, cicloId }, cambios));

/** Un contrato con la renta de mayo ya devengada en su ciclo. */
async function contratoConRenta() {
  const datos = await cicloConContratoDe(e, contraparteId);
  const renta = await devengar(datos.contratoId, datos.cicloId);
  expect(renta.estado, JSON.stringify(renta.cuerpo)).toBe(201);
  return { ...datos, rentaId: renta.cuerpo.id as string };
}

const editar = (contratoId: string, parcelaIds: string[], cambios: Record<string, unknown> = {}) =>
  propietario().put(
    `${RUTA_DE_CONTRATOS}/${contratoId}`,
    cuerpoDeContrato(
      { localidadId: e.siembras.localidadId, contraparteId, parcelaIds },
      { ...CONDICIONES_EN_ESPECIE, ...cambios },
    ),
  );

const estadoDe = async (contratoId: string) =>
  (await propietario().get(`${RUTA_DE_CONTRATOS}/${contratoId}`)).cuerpo.estado;

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'rentacontrato');
  const referencias = await crearReferencias(propietario());
  articuloId = await crearArticuloDe(e.siembras.cuenta, referencias, { tipoDeInventario: 'producto_terminado' });
  contraparteId = await crearTerceroDePrueba(propietario(), 'Dueño de la Tierra, S. A.');
});

describe('la aparcería no se devenga como costo', () => {
  it('rechaza devengar la renta de un contrato de aparcería y no avisa en los costos', async () => {
    const { cicloId, contratoId } = await cicloConContratoDe(e, contraparteId, { clase: 'aparceria' });

    const respuesta = await devengar(contratoId, cicloId);
    const costos = (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error).toMatchObject({ codigo: 'contrato_sin_renta_en_especie' });
    expect(costos.avisos).toEqual([]);
  });
});

describe('la prórroga automática del contrato', () => {
  const costosDe = async (cicloId: string) => (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;

  it('con prórroga, el aviso de R-11 sigue saliendo después de su fecha de fin; sin ella, no', async () => {
    const conProrroga = await cicloConContratoDe(e, contraparteId, {
      fechaDeFin: '2026-06-30',
      prorrogaAutomatica: true,
    });
    const sinProrroga = await cicloConContratoDe(e, contraparteId, { fechaDeFin: '2026-06-30' });

    expect((await costosDe(conProrroga.cicloId)).avisos).toEqual([
      expect.objectContaining({ codigo: 'renta_en_especie_sin_devengar' }),
    ]);
    expect((await costosDe(sinProrroga.cicloId)).avisos).toEqual([]);
  });

  it('editar un contrato con prórroga y renta devengada después de su fin no la deja sin sustento', async () => {
    const { contratoId, cicloId, parcelaIds } = await cicloConContratoDe(e, contraparteId, {
      fechaDeFin: '2026-05-31',
      prorrogaAutomatica: true,
    });
    await devengar(contratoId, cicloId, { mes: '2026-08-01' });

    const editado = await editar(contratoId, parcelaIds, { fechaDeFin: '2026-05-31', prorrogaAutomatica: true });

    expect(editado.estado, JSON.stringify(editado.cuerpo)).toBe(200);
  });
});

describe('anular un contrato con renta devengada', () => {
  it('lo rechaza, queda vigente y se anula cuando la renta se anula', async () => {
    const { contratoId, rentaId } = await contratoConRenta();

    const rechazada = await propietario().post(`${RUTA_DE_CONTRATOS}/${contratoId}/anular`, { motivo: 'Por error' });
    expect(rechazada.estado).toBe(422);
    expect(rechazada.cuerpo.error).toMatchObject({ codigo: 'contrato_con_renta_devengada' });
    expect(await estadoDe(contratoId)).toBe('vigente');

    await propietario().post(`${RUTA}/${rentaId}/anular`, { motivo: 'Se corrige' });
    const anulado = await propietario().post(`${RUTA_DE_CONTRATOS}/${contratoId}/anular`, { motivo: 'Por error' });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
  });
});

describe('terminar un contrato con renta devengada', () => {
  it('rechaza una fecha anterior al mes devengado y acepta la del mismo mes', async () => {
    const { contratoId } = await contratoConRenta();

    const antes = await propietario().post(`${RUTA_DE_CONTRATOS}/${contratoId}/terminar`, {
      fecha: '2026-04-30',
      motivo: 'Fin anticipado',
    });
    const mismoMes = await propietario().post(`${RUTA_DE_CONTRATOS}/${contratoId}/terminar`, {
      fecha: '2026-05-15',
      motivo: 'Fin anticipado',
    });

    expect(antes.cuerpo.error).toMatchObject({ codigo: 'contrato_con_renta_devengada' });
    expect(mismoMes.estado, JSON.stringify(mismoMes.cuerpo)).toBe(200);
  });
});

describe('editar un contrato con renta devengada', () => {
  it('rechaza pasarlo a dinero, bajar la cantidad pactada o quitar las parcelas del ciclo', async () => {
    const { contratoId, parcelaIds } = await contratoConRenta();
    const otrasParcelas = (await propietario().get(`${RUTA_DE_CICLOS}/${await nuevoCicloDe(e)}`)).cuerpo.parcelas.map(
      ({ parcelaId }: { parcelaId: string }) => parcelaId,
    );

    const aDinero = await editar(contratoId, parcelaIds, {
      formaDeRenta: 'dinero',
      montoPorPeriodo: '1500',
      moneda: 'GTQ',
      montoIncluyeIva: false,
      cantidadPorPeriodo: null,
      unidadDeEspecie: null,
      producto: null,
    });
    const menosCantidad = await editar(contratoId, parcelaIds, { cantidadPorPeriodo: '5' });
    const sinParcelas = await editar(contratoId, otrasParcelas);

    for (const respuesta of [aDinero, menosCantidad, sinParcelas]) {
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
      expect(respuesta.cuerpo.error).toMatchObject({ codigo: 'contrato_con_renta_devengada' });
    }
  });

  it('acepta un cambio que no toca la renta devengada', async () => {
    const { contratoId, parcelaIds } = await contratoConRenta();

    const subida = await editar(contratoId, parcelaIds, { cantidadPorPeriodo: '12' });

    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
    expect(subida.cuerpo.cantidadPorPeriodo).toBe('12.000');
  });
});

describe('editar un ciclo con renta en especie devengada', () => {
  const editarCiclo = async (cicloId: string, parcelaIds: string[]) => {
    const ficha = (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo;
    return propietario().put(
      `${RUTA_DE_CICLOS}/${cicloId}`,
      cuerpoDeCiclo(e.siembras, parcelaIds[0]!, {
        codigo: ficha.codigo,
        parcelas: parcelaIds.map((parcelaId) => ({ parcelaId, cantidad: '0.5', unidad: 'manzana' })),
      }),
    );
  };

  it('rechaza quitarle todas las parcelas del contrato y acepta conservar una', async () => {
    const { cicloId, parcelaIds } = await contratoConRenta();
    const otra = await crearParcelaSembrable(e.siembras, { codigo: 'OTRA-RENTA', uso: 'cultivo_anual' });

    const sinLaDelContrato = await editarCiclo(cicloId, [otra]);
    const conAmbas = await editarCiclo(cicloId, [...parcelaIds, otra]);

    expect(sinLaDelContrato.estado, JSON.stringify(sinLaDelContrato.cuerpo)).toBe(422);
    expect(sinLaDelContrato.cuerpo.error).toMatchObject({ codigo: 'ciclo_con_renta_en_especie' });
    expect(conAmbas.estado, JSON.stringify(conAmbas.cuerpo)).toBe(200);
  });

  it('con la renta anulada ya puede cambiar de parcela', async () => {
    const { cicloId, rentaId } = await contratoConRenta();
    const otra = await crearParcelaSembrable(e.siembras, { codigo: 'OTRA-LIBRE', uso: 'cultivo_anual' });
    await propietario().post(`${RUTA}/${rentaId}/anular`, { motivo: 'Se corrige' });

    const cambio = await editarCiclo(cicloId, [otra]);

    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(200);
  });
});
