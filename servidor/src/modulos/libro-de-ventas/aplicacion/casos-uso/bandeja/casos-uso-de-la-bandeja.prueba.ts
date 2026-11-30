import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { DteNoEstaDescartado, DteNoEstaPendiente } from '../../../dominio/bandeja/errores-de-bandeja.js';
import { TransicionDeDteInvalida } from '../../../dominio/bandeja/estado-de-dte.js';
import {
  AutorizacionesEnMemoria,
  ConsultasDeLaBandejaEnMemoria,
  RepositorioDeDteEmitidosEnMemoria,
} from '../../../pruebas/dobles-de-la-bandeja.soporte.js';
import { filaDePrueba } from '../../../pruebas/datos-de-dte.soporte.js';
import { CatalogosEnMemoria } from '../../../pruebas/vecinos-de-ventas-en-memoria.soporte.js';
import { CompletarDteEmitidos } from './completar-dte-emitidos.js';
import { DescartarDteEmitidos, RestaurarDteEmitido } from './descartar-y-restaurar-dte-emitidos.js';
import { EnlaceDeLaBandeja } from './enlace-de-la-bandeja.js';

const operador = operadorDePrueba();
const CLIENTE = '44444444-4444-4444-8444-444444444444';
const CONCEPTO = '22222222-2222-4222-8222-222222222222';

let filas: RepositorioDeDteEmitidosEnMemoria;
let auditoria: AuditoriaEnMemoria;
const agregar = async (cambios: Parameters<typeof filaDePrueba>[0] = {}) => {
  const fila = filaDePrueba(cambios);
  await filas.agregar(fila);
  return fila;
};

beforeEach(() => {
  filas = new RepositorioDeDteEmitidosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
});

describe('EnlaceDeLaBandeja', () => {
  it('pasa a registrado la fila con esa autorización, también una descartada', async () => {
    const pendiente = await agregar();
    const descartada = await agregar();
    descartada.descartar({ motivo: 'No', por: crypto.randomUUID(), en: new Date() });
    const enlace = new EnlaceDeLaBandeja(filas);

    await enlace.enlazar(pendiente.instantanea().autorizacionFel, 'doc-1');
    await enlace.enlazar(descartada.instantanea().autorizacionFel, 'doc-2');

    expect(pendiente.instantanea()).toMatchObject({ estado: 'registrado', documentoId: 'doc-1' });
    expect(descartada.instantanea()).toMatchObject({
      estado: 'registrado',
      documentoId: 'doc-2',
      motivoDeDescarte: null,
    });
  });

  it('una fila ya registrada y una autorización sin fila no cambian', async () => {
    const registrada = await agregar();
    registrada.registrar('doc-1');
    const enlace = new EnlaceDeLaBandeja(filas);

    await enlace.enlazar(registrada.instantanea().autorizacionFel, 'doc-2');
    await enlace.enlazar(crypto.randomUUID(), 'doc-3');

    expect(registrada.instantanea().documentoId).toBe('doc-1');
    expect(filas.guardadas).toEqual([]);
  });

  it('soltar devuelve a pendiente la fila del documento, y sin fila no hace nada', async () => {
    const fila = await agregar();
    fila.registrar('doc-1');
    const enlace = new EnlaceDeLaBandeja(filas);

    await enlace.soltar('doc-1');
    await enlace.soltar('doc-sin-fila');

    expect(fila.instantanea()).toMatchObject({ estado: 'pendiente', documentoId: null });
    expect(filas.guardadas).toHaveLength(1);
  });
});

describe('descartar y restaurar', () => {
  const autorizaciones = () => new AutorizacionesEnMemoria();
  const descartar = () =>
    new DescartarDteEmitidos({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      filas,
      auditoria,
      autorizaciones: autorizaciones(),
    });
  const restaurar = (fuera = autorizaciones()) =>
    new RestaurarDteEmitido({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      filas,
      auditoria,
      autorizaciones: fuera,
    });

  it('descarta con motivo, audita cada fila con cómo estaba y no repite ids', async () => {
    const a = await agregar();
    const b = await agregar();
    const ids = [a.id.valor, b.id.valor, a.id.valor];

    const descartadas = await descartar().ejecutar(operador, { ids, motivo: 'Es de otra sucursal' });

    expect(descartadas.map((fila) => fila.estado)).toEqual(['descartado', 'descartado']);
    expect(a.instantanea()).toMatchObject({
      motivoDeDescarte: 'Es de otra sucursal',
      descartadoPor: operador.usuarioId,
    });
    expect(auditoria.acciones()).toEqual([
      'libro-de-ventas.dte-emitidos:descartar',
      'libro-de-ventas.dte-emitidos:descartar',
    ]);
    expect(auditoria.entradas[0]).toMatchObject({ motivo: 'Es de otra sucursal', anterior: { estado: 'pendiente' } });
  });

  it('descartar es todo o nada: una fila registrada o inexistente lo rechaza', async () => {
    const registrada = await agregar();
    registrada.registrar('doc-1');

    await expect(descartar().ejecutar(operador, { ids: [registrada.id.valor], motivo: 'x' })).rejects.toThrow(
      TransicionDeDteInvalida,
    );
    await expect(descartar().ejecutar(operador, { ids: [crypto.randomUUID()], motivo: 'x' })).rejects.toThrow(
      RecursoNoEncontrado,
    );
  });

  it('restaurar devuelve a pendiente y audita; una fila no descartada se rechaza', async () => {
    const fila = await agregar();
    await expect(restaurar().ejecutar(operador, fila.id.valor)).rejects.toThrow(DteNoEstaDescartado);
    await descartar().ejecutar(operador, { ids: [fila.id.valor], motivo: 'x' });

    const restaurada = await restaurar().ejecutar(operador, fila.id.valor);

    expect(restaurada).toMatchObject({ estado: 'pendiente', motivoDeDescarte: null });
    expect(auditoria.acciones()).toContain('libro-de-ventas.dte-emitidos:reactivar');
  });

  it('restaurar vuelve a bloquear una compra y lo que otra empresa de la cuenta ya registró', async () => {
    const compra = await agregar({ tipoDte: 'FESP' });
    const ajena = await agregar();
    for (const fila of [compra, ajena]) fila.descartar({ motivo: 'x', por: 'u', en: new Date() });
    const fuera = new AutorizacionesEnMemoria();
    fuera.fuera.add(ajena.instantanea().autorizacionFel);

    await restaurar(fuera).ejecutar(operador, compra.id.valor);
    await restaurar(fuera).ejecutar(operador, ajena.id.valor);

    expect(compra.instantanea()).toMatchObject({ estado: 'bloqueado', motivoDeBloqueo: 'factura_especial_de_compra' });
    expect(ajena.instantanea()).toMatchObject({ estado: 'bloqueado', motivoDeBloqueo: 'registrado_en_otra_empresa' });
  });
});

describe('CompletarDteEmitidos', () => {
  let catalogos: CatalogosEnMemoria;
  let consultas: ConsultasDeLaBandejaEnMemoria;
  const caso = () =>
    new CompletarDteEmitidos({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      filas,
      catalogos,
      consultasDeLaBandeja: consultas,
      repositorioDeDocumentos: { buscar: async () => null },
    });

  beforeEach(() => {
    catalogos = new CatalogosEnMemoria();
    catalogos.clientes.set(CLIENTE, { id: CLIENTE, nombre: 'Quiroa', nit: '576937K', dpi: null, activo: true });
    catalogos.conceptosDeIngreso.set(CONCEPTO, { id: CONCEPTO, tipo: 'servicio', activo: true, claveDeSistema: null });
    consultas = new ConsultasDeLaBandejaEnMemoria();
    consultas.primerConcepto = { id: CONCEPTO, tipo: 'servicio' };
    consultas.clientes.set('576937K', { id: CLIENTE, activo: true });
  });

  it('guarda lo que escribe el usuario y devuelve la propuesta de cada fila', async () => {
    const fila = await agregar();

    const [dto] = await caso().ejecutar(operador, {
      ids: [fila.id.valor],
      cambios: { conceptoDeIngresoId: CONCEPTO, destino: 'ninguno' },
      aplicarPropuestas: [],
    });

    expect(dto?.borrador).toMatchObject({ conceptoDeIngresoId: CONCEPTO, destino: 'ninguno', tipoDeLinea: null });
    expect(dto?.propuesta).toMatchObject({ clienteId: CLIENTE, claseFiscal: 'gravada' });
  });

  it('llena con la propuesta los campos que se piden, con el tipo del concepto propuesto', async () => {
    const fila = await agregar();

    const [dto] = await caso().ejecutar(operador, {
      ids: [fila.id.valor],
      cambios: {},
      aplicarPropuestas: ['clienteId', 'conceptoDeIngresoId', 'claseFiscal'],
    });

    expect(dto?.borrador).toMatchObject({
      clienteId: CLIENTE,
      conceptoDeIngresoId: CONCEPTO,
      tipoDeLinea: 'servicio',
      claseFiscal: 'gravada',
    });
  });

  it('rechaza un cliente o concepto inexistente o inactivo y lo que no es pendiente, sin cambiar nada', async () => {
    const fila = await agregar();
    catalogos.conceptosDeIngreso.set(CONCEPTO, { id: CONCEPTO, tipo: 'bien', activo: false, claveDeSistema: null });

    await expect(
      caso().ejecutar(operador, {
        ids: [fila.id.valor],
        cambios: { conceptoDeIngresoId: CONCEPTO },
        aplicarPropuestas: [],
      }),
    ).rejects.toThrow('inactivo');
    await expect(
      caso().ejecutar(operador, {
        ids: [fila.id.valor],
        cambios: { clienteId: crypto.randomUUID() },
        aplicarPropuestas: [],
      }),
    ).rejects.toThrow(RecursoNoEncontrado);
    fila.registrar('doc-1');
    await expect(
      caso().ejecutar(operador, { ids: [fila.id.valor], cambios: { claseFiscal: 'exenta' }, aplicarPropuestas: [] }),
    ).rejects.toThrow(DteNoEstaPendiente);
    expect(filas.guardadas).toEqual([]);
  });
});
