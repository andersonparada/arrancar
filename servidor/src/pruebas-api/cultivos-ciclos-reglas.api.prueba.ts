import { beforeAll, describe, expect, it } from 'vitest';
import { BASE_DE_CULTIVOS, auditoriaDe } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS as RUTA,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let frijolId: string;
let contador = 0;

const usuario = () => escenario.cuenta.propietario;
const parcela = () => crearParcelaSembrable(escenario, { codigo: `RG-${(contador += 1)}`, uso: 'cultivo_anual' });
const crear = (parcelaId: string, cambios: Record<string, unknown> = {}) =>
  usuario().post(RUTA, cuerpoDeCiclo(escenario, parcelaId, { codigo: `RGC-${(contador += 1)}`, ...cambios }));
/** El cuerpo de edición: lo mismo que el de creación sin lo que no se puede cambiar. */
const edicion = (parcelaId: string, cambios: Record<string, unknown> = {}) => {
  const {
    codigo: _c,
    clase: _k,
    localidadId: _l,
    cultivoId: _u,
    plantacionId: _p,
    ...resto
  } = cuerpoDeCiclo(escenario, parcelaId, cambios);
  return resto;
};

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietarioreglas');
  const frijol = await usuario().post(`${BASE_DE_CULTIVOS}/cultivos`, {
    nombre: 'Frijol',
    clase: 'anual',
    activo: true,
  });
  frijolId = frijol.cuerpo.id;
});

describe('catálogos en uso por ciclos y plantaciones', () => {
  it('el cultivo, la variedad y el destino con ciclos no se eliminan, pero se inactivan', async () => {
    const variedad = await usuario().post(`${BASE_DE_CULTIVOS}/cultivos/${escenario.anualId}/variedades`, {
      nombre: 'Criolla',
    });
    const destino = await usuario().post(`${BASE_DE_CULTIVOS}/destinos`, { nombre: 'Mercado' });
    await crear(await parcela(), { variedadId: variedad.cuerpo.id, destinoId: destino.cuerpo.id });

    const respuestas = [
      await usuario().delete(`${BASE_DE_CULTIVOS}/cultivos/${escenario.anualId}`),
      await usuario().delete(`${BASE_DE_CULTIVOS}/cultivos/${escenario.anualId}/variedades/${variedad.cuerpo.id}`),
      await usuario().delete(`${BASE_DE_CULTIVOS}/destinos/${destino.cuerpo.id}`),
    ];

    expect(respuestas.map((r) => r.cuerpo.error.codigo)).toEqual([
      'cultivo_en_uso',
      'variedad_en_uso',
      'destino_en_uso',
    ]);
    const inactivo = await usuario().put(`${BASE_DE_CULTIVOS}/destinos/${destino.cuerpo.id}`, {
      nombre: 'Mercado',
      activo: false,
    });
    expect(inactivo.estado).toBe(200);
  });

  it('el cultivo con una plantación no se elimina', async () => {
    const parcelaId = await crearParcelaSembrable(escenario, {
      codigo: `RG-${(contador += 1)}`,
      uso: 'cultivo_permanente',
    });
    const plantacion = await usuario().post('/api/cultivos/plantaciones', {
      codigo: `PL-${contador}`,
      nombre: 'Café nuevo',
      localidadId: escenario.localidadId,
      cultivoId: escenario.permanenteId,
      fechaDeSiembra: '2026-03-01',
      parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
    });
    expect(plantacion.estado).toBe(201);

    const eliminar = await usuario().delete(`${BASE_DE_CULTIVOS}/cultivos/${escenario.permanenteId}`);

    expect(eliminar.cuerpo.error.codigo).toBe('cultivo_en_uso');
  });

  it('un cultivo con ciclos no cambia de clase', async () => {
    await crear(await parcela());

    const cambio = await usuario().put(`${BASE_DE_CULTIVOS}/cultivos/${escenario.anualId}`, {
      nombre: 'Maíz',
      clase: 'permanente',
      tratamientoDeSiembra: 'plantacion',
      activo: true,
    });

    expect(cambio.estado).toBe(422);
    expect(cambio.cuerpo.error.codigo).toBe('clase_de_cultivo_en_uso');
  });
});

describe('editar y sembrar un ciclo', () => {
  it('editar un ciclo en curso deja la corrección en la auditoría', async () => {
    const parcelaId = await parcela();
    const ciclo = await crear(parcelaId);
    await usuario().post(`${RUTA}/${ciclo.cuerpo.id}/siembra`, { fecha: '2026-06-01' });

    const editado = await usuario().put(`${RUTA}/${ciclo.cuerpo.id}`, edicion(parcelaId, { nombre: 'Maíz corregido' }));

    expect(editado.cuerpo).toMatchObject({ nombre: 'Maíz corregido', estado: 'en_curso' });
    expect((await auditoriaDe(ciclo.cuerpo.id)).map((a) => a.accion)).toContain('corregir');
  });

  it('la siembra no puede ser futura y vuelve a revisar el uso de la parcela en esa fecha', async () => {
    const ciclo = await crear(await parcela());

    const futura = await usuario().post(`${RUTA}/${ciclo.cuerpo.id}/siembra`, { fecha: '2999-01-01' });
    const sinUso = await usuario().post(`${RUTA}/${ciclo.cuerpo.id}/siembra`, { fecha: '2025-06-01' });
    const buena = await usuario().post(`${RUTA}/${ciclo.cuerpo.id}/siembra`, { fecha: '2026-06-01' });

    expect(futura.cuerpo.error.codigo).toBe('ciclo_invalido');
    expect(sinUso.cuerpo.error.codigo).toBe('parcela_sin_uso_de_cultivo');
    expect(buena.cuerpo).toMatchObject({ estado: 'en_curso', fechaDeSiembra: '2026-06-01' });
  });
});

describe('siembra después de la cosecha esperada', () => {
  it('se rechaza sembrar después de la cosecha esperada', async () => {
    const ciclo = await crear(await parcela(), { fechaDeCosechaEsperada: '2026-07-01' });

    const tarde = await usuario().post(`${RUTA}/${ciclo.cuerpo.id}/siembra`, { fecha: '2026-08-01' });

    expect(tarde.estado).toBe(400);
    expect(tarde.cuerpo.error.codigo).toBe('ciclo_invalido');
  });
});

describe('ciclo asociado', () => {
  const asociado = (parcelaId: string, principalId: string, cambios: Record<string, unknown> = {}) =>
    crear(parcelaId, { cultivoId: frijolId, asociadoACicloId: principalId, ...cambios });

  it('comparte parcela y área del principal sin sumar al área ocupada', async () => {
    const parcelaId = await parcela();
    const principal = await crear(parcelaId, { parcelas: [{ parcelaId, cantidad: '0.8', unidad: 'manzana' }] });

    const intercalado = await asociado(parcelaId, principal.cuerpo.id, {
      parcelas: [{ parcelaId, cantidad: '0.8', unidad: 'manzana' }],
    });
    const otro = await crear(parcelaId, { parcelas: [{ parcelaId, cantidad: '0.3', unidad: 'manzana' }] });

    expect(intercalado.estado).toBe(201);
    expect(otro.cuerpo.error.codigo).toBe('area_sembrada_mayor_que_util');
  });

  it('el factor de ocupación vale 0 en un asociado y 1 en un ciclo propio si no se escribe, y se respeta al escribirlo', async () => {
    const parcelaId = await parcela();
    const parcelas = [{ parcelaId, cantidad: '0.8', unidad: 'manzana' }];
    const principal = await crear(parcelaId, { parcelas });
    const sinFactor = await asociado(parcelaId, principal.cuerpo.id, { parcelas });
    const conFactor = await usuario().put(
      `${RUTA}/${sinFactor.cuerpo.id}`,
      edicion(parcelaId, {
        asociadoACicloId: principal.cuerpo.id,
        parcelas: [{ parcelaId, cantidad: '0.8', unidad: 'manzana', factorDeOcupacion: '0.5' }],
      }),
    );

    expect(principal.cuerpo.parcelas[0].factorDeOcupacion).toBe('1.00');
    expect(sinFactor.cuerpo.parcelas[0].factorDeOcupacion).toBe('0.00');
    expect(conFactor.cuerpo.parcelas[0].factorDeOcupacion).toBe('0.50');
  });

  it('rechaza más área que la del principal, otra parcela, el mismo cultivo y encadenar asociados', async () => {
    const parcelaId = await parcela();
    const otraParcela = await parcela();
    const principal = await crear(parcelaId, { parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }] });
    const id = principal.cuerpo.id as string;

    const masArea = await asociado(parcelaId, id, { parcelas: [{ parcelaId, cantidad: '0.6', unidad: 'manzana' }] });
    const enOtra = await asociado(otraParcela, id);
    const mismoCultivo = await crear(parcelaId, { asociadoACicloId: id });
    const buena = await asociado(parcelaId, id);
    const encadenado = await crear(parcelaId, { asociadoACicloId: buena.cuerpo.id });

    const respuestas = [masArea, enOtra, mismoCultivo, encadenado];
    expect(respuestas.map((r) => r.cuerpo.error.codigo)).toEqual(Array(4).fill('ciclo_invalido'));
    expect(buena.estado).toBe(201);
  });

  it('un ciclo no se asocia a sí mismo ni un principal pasa a ser asociado', async () => {
    const parcelaId = await parcela();
    const principal = await crear(parcelaId);
    await asociado(parcelaId, principal.cuerpo.id);
    const id = principal.cuerpo.id as string;

    const consigoMismo = await usuario().put(`${RUTA}/${id}`, edicion(parcelaId, { asociadoACicloId: id }));
    const otro = await crear(await parcela());
    const conAsociados = await usuario().put(`${RUTA}/${id}`, edicion(parcelaId, { asociadoACicloId: otro.cuerpo.id }));

    expect([consigoMismo.estado, conAsociados.estado]).toEqual([400, 400]);
    expect(consigoMismo.cuerpo.error.codigo).toBe('ciclo_invalido');
  });
});

describe('ciclo principal con asociados abiertos', () => {
  const principalConAsociado = async () => {
    const parcelaId = await parcela();
    const principal = await crear(parcelaId);
    const asociado = await crear(parcelaId, { cultivoId: frijolId, asociadoACicloId: principal.cuerpo.id });
    expect(asociado.estado).toBe(201);
    return { parcelaId, principalId: principal.cuerpo.id as string, asociadoId: asociado.cuerpo.id as string };
  };

  it('no se anula mientras tenga un asociado abierto, y sí cuando el asociado ya se anuló', async () => {
    const { principalId, asociadoId } = await principalConAsociado();

    const negada = await usuario().post(`${RUTA}/${principalId}/anular`, { motivo: 'Prueba' });
    await usuario().post(`${RUTA}/${asociadoId}/anular`, { motivo: 'Prueba' });
    const permitida = await usuario().post(`${RUTA}/${principalId}/anular`, { motivo: 'Prueba' });

    expect(negada.estado).toBe(422);
    expect(negada.cuerpo.error.codigo).toBe('ciclo_con_asociados_abiertos');
    expect(permitida.estado).toBe(200);
  });

  it('no pierde la parcela ni área del asociado, pero sí puede crecer o cambiar otros datos', async () => {
    const { parcelaId, principalId } = await principalConAsociado();
    const otraParcela = await parcela();

    const sinParcela = await usuario().put(`${RUTA}/${principalId}`, edicion(otraParcela));
    const menosArea = await usuario().put(
      `${RUTA}/${principalId}`,
      edicion(parcelaId, { parcelas: [{ parcelaId, cantidad: '0.3', unidad: 'manzana' }] }),
    );
    const masArea = await usuario().put(
      `${RUTA}/${principalId}`,
      edicion(parcelaId, { parcelas: [{ parcelaId, cantidad: '0.7', unidad: 'manzana' }] }),
    );
    const otroNombre = await usuario().put(`${RUTA}/${principalId}`, edicion(parcelaId, { nombre: 'Otro nombre' }));

    expect(sinParcela.cuerpo.error.codigo).toBe('ciclo_con_asociados_abiertos');
    expect(menosArea.cuerpo.error.codigo).toBe('ciclo_con_asociados_abiertos');
    expect([masArea.estado, otroNombre.estado]).toEqual([200, 200]);
  });

  it('anular el principal y crearle un asociado a la vez: no queda un asociado abierto sobre un principal anulado', async () => {
    const parcelaId = await parcela();
    const principal = await crear(parcelaId);
    const principalId = principal.cuerpo.id as string;

    const [anulacion, nuevo] = await Promise.all([
      usuario().post(`${RUTA}/${principalId}/anular`, { motivo: 'Prueba' }),
      crear(parcelaId, { cultivoId: frijolId, asociadoACicloId: principalId }),
    ]);

    expect([anulacion.estado, nuevo.estado].sort()).not.toEqual([200, 201]);
  });
});
