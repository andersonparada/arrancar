/**
 * CU-5de, P-4: la unidad con que quedará el contrato se compara con la de cada renta vigente; con la de Inventarios en
 * los dos lados manda el identificador y con solo texto se pide confirmar lo que no coincide.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearTerceroDePrueba, RUTA_DE_CONTRATOS } from './soporte/escenario-de-contratos.js';
import { cicloConContratoDe, cuerpoDeRentaDe } from './soporte/escenario-de-renta-en-especie.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let contraparteId = '';
/** Artículos que se miden en libras y en quintales. */
let maiz = '';
let frijol = '';
let quintal = '';
let libra = '';

const propietario = () => propietarioDe(e);
const PORCENTAJE = {
  formaDeRenta: 'especie_porcentaje',
  periodicidad: 'por_cosecha',
  cantidadPorPeriodo: null,
  unidadDeEspecie: null,
  unidadDeEspecieId: null,
  porcentajeDeCosecha: '20',
};

const unidadLlamada = async (nombre: string, simbolo: string): Promise<string> => {
  const unidades = (await propietario().get('/api/inventarios/unidades')).cuerpo as { id: string; nombre: string }[];
  const existente = unidades.find((unidad) => unidad.nombre === nombre);
  if (existente) return existente.id;
  const creada = await propietario().post('/api/inventarios/unidades', { nombre, simbolo, magnitud: 'empaque' });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
};

/** Un contrato con una renta de mayo devengada, y cómo editarlo. */
async function conRenta(condiciones: Record<string, unknown> = {}, articuloId = maiz) {
  const { cicloId, contratoId, parcelaIds } = await cicloConContratoDe(e, contraparteId, condiciones);
  const renta = await propietario().post(
    `${RUTA}/renta-en-especie`,
    cuerpoDeRentaDe(e, { contratoId, cicloId, articuloId }),
  );
  expect(renta.estado, JSON.stringify(renta.cuerpo)).toBe(201);
  const editar = async (cambios: Record<string, unknown>) => {
    const ficha = (await propietario().get(`${RUTA_DE_CONTRATOS}/${contratoId}`)).cuerpo;
    const parcelas = parcelaIds.map((parcelaId: string) => ({ parcelaId }));
    return propietario().put(`${RUTA_DE_CONTRATOS}/${contratoId}`, { ...ficha, ...cambios, parcelas });
  };
  return { contratoId, rentaId: renta.cuerpo.id as string, editar };
}

const codigoDe = (respuesta: { cuerpo: { error?: { codigo: string } } }) => respuesta.cuerpo.error?.codigo;

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'rentaunidad');
  const referencias = await crearReferencias(propietario());
  [quintal, libra] = [await unidadLlamada('Quintal', 'qq'), await unidadLlamada('Libra', 'lb')];
  const producto = { tipoDeInventario: 'producto_terminado' };
  maiz = await crearArticuloDe(e.siembras.cuenta, referencias, producto);
  frijol = await crearArticuloDe(e.siembras.cuenta, referencias, {
    ...producto,
    codigo: 'FRIJOL',
    nombre: 'Frijol',
    unidadBaseId: quintal,
  });
  contraparteId = await crearTerceroDePrueba(propietario(), 'Dueño del terreno, S. A.');
});

describe('del texto a la unidad de Inventarios', () => {
  it('la misma unidad pasa; escrita de otro modo pide confirmar y queda en la auditoría', async () => {
    const igual = await conRenta({ unidadDeEspecie: 'quintal' });
    const otra = await conRenta({ unidadDeEspecie: 'quintales' });

    const pasa = await igual.editar({ unidadDeEspecieId: quintal });
    const sinConfirmar = await otra.editar({ unidadDeEspecieId: quintal });
    const confirmada = await otra.editar({ unidadDeEspecieId: quintal, confirmarMismaUnidad: true });

    expect(pasa.estado, JSON.stringify(pasa.cuerpo)).toBe(200);
    expect(codigoDe(sinConfirmar)).toBe('unidad_de_renta_por_confirmar');
    expect(sinConfirmar.cuerpo.error.mensaje).toBe(
      'El contrato tiene renta devengada en «quintales» y quedaría en «Quintal». Confirme que es la misma unidad.',
    );
    expect(confirmada.estado, JSON.stringify(confirmada.cuerpo)).toBe(200);
    const [entrada] = await comoPropietario<{ motivo: string }>(
      "select motivo from core.auditoria where registro_id = $1 and accion = 'corregir'",
      [otra.contratoId],
    );
    expect(entrada?.motivo).toContain('es la misma de lo ya devengado');
  });
});

describe('los caminos por los que se rodeaba la regla', () => {
  it('guardar sin la unidad pasa, y elegir otra después se rechaza', async () => {
    const { editar } = await conRenta({ unidadDeEspecieId: quintal });

    const sinUnidad = await editar({ unidadDeEspecieId: null });
    const otra = await editar({ unidadDeEspecieId: libra, confirmarMismaUnidad: true });

    expect(sinUnidad.estado, JSON.stringify(sinUnidad.cuerpo)).toBe(200);
    expect(codigoDe(otra)).toBe('contrato_con_renta_devengada');
    expect(otra.cuerpo.error.mensaje).toContain('El contrato ya tiene renta devengada en Quintal.');
  });

  it('del texto «quintales» a Libra, o de un texto a otro, pide confirmar', async () => {
    const aLibra = await conRenta({ unidadDeEspecie: 'quintales' });
    const aTexto = await conRenta({ unidadDeEspecie: 'quintal' });

    expect(codigoDe(await aLibra.editar({ unidadDeEspecieId: libra }))).toBe('unidad_de_renta_por_confirmar');
    expect(codigoDe(await aTexto.editar({ unidadDeEspecie: 'libra' }))).toBe('unidad_de_renta_por_confirmar');
  });

  it('pasar a porcentaje compara con la unidad base del artículo, y volver con otra unidad se rechaza', async () => {
    const enLibras = await conRenta({ unidadDeEspecieId: quintal });
    const enQuintales = await conRenta({ unidadDeEspecieId: quintal }, frijol);

    const rechazada = await enLibras.editar(PORCENTAJE);
    const pasa = await enQuintales.editar(PORCENTAJE);
    const deVuelta = await enQuintales.editar({
      ...PORCENTAJE,
      formaDeRenta: 'especie_cantidad',
      periodicidad: 'mensual',
      cantidadPorPeriodo: '10',
      porcentajeDeCosecha: null,
      unidadDeEspecie: 'Libra',
      unidadDeEspecieId: libra,
    });

    expect(codigoDe(rechazada)).toBe('contrato_con_renta_devengada');
    expect(pasa.estado, JSON.stringify(pasa.cuerpo)).toBe(200);
    expect(codigoDe(deVuelta)).toBe('contrato_con_renta_devengada');
  });
});

describe('lo que no pregunta', () => {
  it('una renta anulada no cuenta', async () => {
    const { rentaId, editar } = await conRenta({ unidadDeEspecieId: quintal });
    await propietario().post(`${RUTA}/${rentaId}/anular`, { motivo: 'Error' });

    const otra = await editar({ unidadDeEspecieId: libra });

    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(200);
  });

  it('editar otra cosa y terminar el contrato no preguntan', async () => {
    const { contratoId, editar } = await conRenta({ unidadDeEspecie: 'quintales' });

    const editado = await editar({ observaciones: 'Se paga en la finca' });
    const terminado = await propietario().post(`${RUTA_DE_CONTRATOS}/${contratoId}/terminar`, {
      fecha: '2026-11-30',
      motivo: 'Fin del trato',
    });

    expect(editado.estado, JSON.stringify(editado.cuerpo)).toBe(200);
    expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);
  });
});

describe('la unidad guardada en la renta', () => {
  it('es la del contrato, y no se puede eliminar mientras la use', async () => {
    const costal = await unidadLlamada('Costal', 'cos');
    const { rentaId, editar } = await conRenta({ unidadDeEspecieId: costal });
    expect((await editar({ unidadDeEspecieId: null })).estado).toBe(200);

    const [fila] = await comoPropietario<{ unidad_id: string }>(
      'select unidad_id from cultivos.asignaciones where id = $1',
      [rentaId],
    );
    const borrada = await propietario().delete(`/api/inventarios/unidades/${costal}`);

    expect(fila?.unidad_id).toBe(costal);
    expect(borrada.estado).toBe(409);
    expect(borrada.cuerpo.error.mensaje).toContain('Alguna renta en especie de Cultivos usa esta unidad');
  });
});
