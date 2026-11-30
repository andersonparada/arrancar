import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  InventarioConPendientes,
  InventarioEnCursoEnLaLocalidad,
  InventarioInvalido,
  InventarioNoEnCurso,
} from '../../../dominio/errores-de-inventario.js';
import {
  armarInventarios,
  LOCALIDAD_NORTE,
  LOCALIDAD_SUR,
  type EscenarioDeInventarios,
} from '../../../pruebas/escenario-de-inventarios.soporte.js';

let e: EscenarioDeInventarios;

beforeEach(() => {
  e = armarInventarios();
});

describe('AbrirInventario', () => {
  it('copia la lista esperada de la localidad, sin los activos de otra ni los dados de baja', async () => {
    const aqui = await e.activoEn(LOCALIDAD_NORTE);
    const grupo = await e.activoEn(LOCALIDAD_NORTE, 50);
    await e.activoEn(LOCALIDAD_SUR);
    const baja = await e.activoEn(LOCALIDAD_NORTE);
    await e.poner(baja);
    baja.darDeBaja('2027-06-01');

    const inventario = await e.abrir();

    expect(inventario).toMatchObject({ numero: 1, estado: 'en_curso', conteo: { esperados: 2, pendientes: 2 } });
    const esperadas = inventario.lineas.map((linea) => [linea.activoId, linea.cantidadEsperada]);
    expect(esperadas).toEqual(
      expect.arrayContaining([
        [aqui.id.valor, 1],
        [grupo.id.valor, 50],
      ]),
    );
  });

  it('sin localidad cuenta todos los activos de la empresa', async () => {
    await e.activoEn(LOCALIDAD_NORTE);
    await e.activoEn(LOCALIDAD_SUR);
    await e.activoEn(null);

    const inventario = await e.abrir({ localidadId: null });

    expect(inventario.conteo.esperados).toBe(3);
  });

  it('numera de corrido y no deja dos en curso para la misma localidad', async () => {
    const primero = await e.abrir();

    await expect(e.abrir()).rejects.toBeInstanceOf(InventarioEnCursoEnLaLocalidad);
    const otra = await e.abrir({ localidadId: LOCALIDAD_SUR });

    expect([primero.numero, otra.numero]).toEqual([1, 2]);
  });

  it('rechaza una localidad inexistente, fecha futura y participantes vacíos', async () => {
    await expect(e.abrir({ localidadId: crypto.randomUUID() })).rejects.toBeInstanceOf(RecursoNoEncontrado);
    await expect(e.abrir({ fechaDeInicio: '2027-12-01' })).rejects.toBeInstanceOf(InventarioInvalido);
    await expect(e.abrir({ participantes: ' ' })).rejects.toBeInstanceOf(InventarioInvalido);
  });
});

describe('ContarActivo', () => {
  it('cuenta por código (sin distinguir mayúsculas) y por id, y se puede recontar', async () => {
    const tractor = await e.activoEn(LOCALIDAD_NORTE);
    const inventario = await e.abrir();
    const { codigo } = tractor.instantanea();

    const porCodigo = await e.contar({
      inventarioId: inventario.id,
      codigo: codigo.toLowerCase(),
      estadoFisico: 'malo',
    });
    const porId = await e.contar({
      inventarioId: inventario.id,
      activoId: tractor.id.valor,
      resultado: 'no_encontrado',
    });

    expect(porCodigo).toMatchObject({ tipo: 'linea', linea: { resultado: 'encontrado', estadoFisico: 'malo' } });
    expect(porId).toMatchObject({ tipo: 'linea', conteo: { noEncontrados: 1, pendientes: 0 } });
  });

  it('en un grupo pide la cantidad encontrada', async () => {
    const sillas = await e.activoEn(LOCALIDAD_NORTE, 50);
    const inventario = await e.abrir();

    await expect(e.contar({ inventarioId: inventario.id, activoId: sillas.id.valor })).rejects.toBeInstanceOf(
      InventarioInvalido,
    );
    const contado = await e.contar({ inventarioId: inventario.id, activoId: sillas.id.valor, cantidadEncontrada: 48 });

    expect(contado).toMatchObject({ linea: { cantidadEsperada: 50, cantidadEncontrada: 48 } });
  });

  it('un activo de otra localidad queda como sobrante con su código y avisa de dónde es', async () => {
    const ajeno = await e.activoEn(LOCALIDAD_SUR);
    const inventario = await e.abrir();

    const resultado = await e.contar({ inventarioId: inventario.id, codigo: ajeno.instantanea().codigo });

    expect(resultado).toMatchObject({ tipo: 'sobrante', conteo: { sobrantes: 1 } });
    expect(resultado.tipo === 'sobrante' && resultado.aviso).toContain('Sur');
  });

  it('un código que no es de ningún activo también queda como sobrante', async () => {
    const inventario = await e.abrir();

    const resultado = await e.contar({ inventarioId: inventario.id, codigo: 'NO-EXISTE' });

    expect(resultado).toMatchObject({ tipo: 'sobrante', sobrante: { codigoLeido: 'NO-EXISTE' } });
    expect(resultado.tipo === 'sobrante' && resultado.aviso).toContain('NO-EXISTE');
  });

  it('en otra ubicación exige una localidad que exista', async () => {
    const tractor = await e.activoEn(LOCALIDAD_NORTE);
    const inventario = await e.abrir();
    const pedido = { inventarioId: inventario.id, activoId: tractor.id.valor, resultado: 'en_otra_ubicacion' } as const;

    await expect(e.contar(pedido)).rejects.toBeInstanceOf(InventarioInvalido);
    await expect(e.contar({ ...pedido, localidadEncontradaId: crypto.randomUUID() })).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
    await expect(e.contar({ ...pedido, localidadEncontradaId: LOCALIDAD_SUR })).resolves.toMatchObject({
      linea: { localidadEncontradaId: LOCALIDAD_SUR },
    });
  });

  it('pide el activo y no cuenta en un inventario cerrado', async () => {
    const tractor = await e.activoEn(LOCALIDAD_NORTE);
    const inventario = await e.abrir();

    await expect(e.contar({ inventarioId: inventario.id })).rejects.toBeInstanceOf(InventarioInvalido);
    await e.cerrar(inventario.id);
    await expect(e.contar({ inventarioId: inventario.id, activoId: tractor.id.valor })).rejects.toBeInstanceOf(
      InventarioNoEnCurso,
    );
  });
});

describe('CerrarInventario', () => {
  it('pide confirmar los activos sin contar y los deja como no encontrados', async () => {
    const tractor = await e.activoEn(LOCALIDAD_NORTE);
    const inventario = await e.abrir();

    await expect(e.cerrar(inventario.id, false)).rejects.toBeInstanceOf(InventarioConPendientes);
    const cerrado = await e.cerrar(inventario.id, true);

    expect(cerrado).toMatchObject({ estado: 'cerrado', conteo: { noEncontrados: 1, pendientes: 0 } });
    expect(cerrado.propuestas).toEqual([
      expect.objectContaining({ tipo: 'baja', activoId: tractor.id.valor, cantidad: 1, divide: false }),
    ]);
  });

  it('propone dividir 2 de 50 sillas, trasladar lo hallado en otra localidad y anota las unidades de más', async () => {
    const sillas = await e.activoEn(LOCALIDAD_NORTE, 50);
    const mesas = await e.activoEn(LOCALIDAD_NORTE, 10);
    const taladro = await e.activoEn(LOCALIDAD_NORTE);
    const inventario = await e.abrir();
    await e.contar({ inventarioId: inventario.id, activoId: sillas.id.valor, cantidadEncontrada: 48 });
    await e.contar({ inventarioId: inventario.id, activoId: mesas.id.valor, cantidadEncontrada: 12 });
    await e.contar({
      ...{ inventarioId: inventario.id, activoId: taladro.id.valor },
      ...{ resultado: 'en_otra_ubicacion', localidadEncontradaId: LOCALIDAD_SUR },
    });

    const cerrado = await e.cerrar(inventario.id);

    expect(cerrado.propuestas).toEqual([
      expect.objectContaining({ tipo: 'baja', activoId: sillas.id.valor, cantidad: 2, divide: true }),
      expect.objectContaining({ tipo: 'traslado', activoId: taladro.id.valor, localidadDestinoId: LOCALIDAD_SUR }),
    ]);
    expect(cerrado.sobrantes).toEqual([
      expect.objectContaining({ descripcion: expect.stringContaining('2 unidades de más') }),
    ]);
  });

  it('un inventario cerrado no se cierra otra vez ni se anula', async () => {
    const inventario = await e.abrir();
    await e.cerrar(inventario.id);

    await expect(e.cerrar(inventario.id)).rejects.toBeInstanceOf(InventarioNoEnCurso);
    await expect(e.anular(inventario.id)).rejects.toBeInstanceOf(InventarioNoEnCurso);
  });
});

describe('RegistrarSobrante y AnularInventario', () => {
  it('anota un sobrante a mano y rechaza la descripción vacía', async () => {
    const inventario = await e.abrir();

    const sobrante = await e.registrarSobrante(inventario.id, 'Una escalera sin etiqueta');

    expect(sobrante.descripcion).toBe('Una escalera sin etiqueta');
    await expect(e.registrarSobrante(inventario.id, '  ')).rejects.toBeInstanceOf(InventarioInvalido);
  });

  it('anula un inventario en curso, deja la auditoría con el conteo y libera la localidad', async () => {
    await e.activoEn(LOCALIDAD_NORTE);
    const inventario = await e.abrir();

    const anulado = await e.anular(inventario.id, 'Se abrió por error');

    expect(anulado).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Se abrió por error' });
    expect(e.auditoria.entradas).toMatchObject([
      { recurso: 'activos-fijos.inventarios', registroId: inventario.id, accion: 'anular' },
    ]);
    expect(e.auditoria.entradas[0]!.anterior).toMatchObject({ estado: 'en_curso', conteo: { esperados: 1 } });
    await expect(e.abrir()).resolves.toMatchObject({ estado: 'en_curso' });
  });

  it('anular pide el motivo', async () => {
    const inventario = await e.abrir();

    await expect(e.anular(inventario.id, ' ')).rejects.toBeInstanceOf(InventarioInvalido);
  });
});
