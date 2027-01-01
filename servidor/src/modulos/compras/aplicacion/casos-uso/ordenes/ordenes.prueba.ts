import { describe, expect, it } from 'vitest';
import { escenarioDeOrdenes } from '../../../pruebas/dobles.js';
import { AnularOrden } from './anular-orden.js';
import { CerrarOrden } from './cerrar-orden.js';
import { CorregirOrden } from './corregir-orden.js';
import { CrearOrden } from './crear-orden.js';
import { EliminarOrden } from './eliminar-orden.js';
import { EnviarOrden } from './enviar-orden.js';

type Escenario = ReturnType<typeof escenarioDeOrdenes>;

const crear = (e: Escenario, cambios = {}) => new CrearOrden(e.dependencias).ejecutar(e.operador, e.solicitud(cambios));
const enviar = (e: Escenario, ordenId: string, revision = 1) =>
  new EnviarOrden(e.dependencias).ejecutar(e.operador, { ordenId, revision });
const corregir = (e: Escenario, ordenId: string, revision: number) =>
  new CorregirOrden(e.dependencias).ejecutar(e.operador, { ordenId, solicitud: { ...e.solicitud(), revision } });

describe('crear y enviar', () => {
  it('nace en borrador sin número y al enviarla toma número y deja su copia', async () => {
    const e = escenarioDeOrdenes();
    const creada = await crear(e);
    const enviada = await enviar(e, creada.id);

    expect(creada).toMatchObject({ estado: 'borrador', numero: null, totalConIva: '1120.00' });
    expect(enviada).toMatchObject({ estado: 'vigente', numero: 1, version: 1 });
    expect(e.memoria.fotos).toHaveLength(1);
  });

  it('el equivalente en quetzales sale del tipo oficial', async () => {
    const e = escenarioDeOrdenes();
    e.monedas.extranjeras = ['USD'];

    const orden = await crear(e, { moneda: 'USD', tipoDeCambioPactado: '1' });

    expect(orden).toMatchObject({ totalConIva: '1120.00', totalEnQuetzales: '8400.00' });
  });

  it('sin moneda disponible solo se pide en quetzales', async () => {
    await expect(crear(escenarioDeOrdenes(), { moneda: 'USD' })).rejects.toThrow('no está disponible');
  });

  it('sin bodega en la cuenta no se pide para ella', async () => {
    const e = escenarioDeOrdenes();
    const [linea] = e.solicitud().lineas;

    await expect(crear(e, { lineas: [{ ...linea!, destinoDelCosto: 'inventario' }] })).rejects.toThrow('bodega');
  });

  it('un proveedor inactivo no se elige ni se le envía', async () => {
    const e = escenarioDeOrdenes();
    const creada = await crear(e);
    e.catalogo.inactivos.add('proveedor');

    await expect(crear(e)).rejects.toThrow('inactivo');
    await expect(enviar(e, creada.id)).rejects.toThrow('inactivo');
  });

  it('con localidades en la empresa, quien no las alcanza todas dice cuál', async () => {
    const e = escenarioDeOrdenes();
    e.catalogo.usaLocalidades = true;

    await expect(crear(e)).rejects.toThrow('localidad');
    e.operador.recursosAlcanceTotal = ['empresas.localidades'];
    await expect(crear(e)).resolves.toBeDefined();
  });
});

describe('corregir, cerrar, anular y eliminar', () => {
  it('corregir una vigente sube la versión, copia y deja rastro; con una versión vieja se rechaza', async () => {
    const e = escenarioDeOrdenes();
    const { id } = await crear(e);
    await enviar(e, id);

    expect((await corregir(e, id, 2)).version).toBe(2);
    await expect(corregir(e, id, 2)).rejects.toThrow('cambió');
    expect(e.memoria.fotos.map((foto) => foto.version)).toEqual([1, 2]);
    expect(e.auditoria.acciones()).toEqual(['compras.ordenes:corregir']);
  });

  it('un borrador que otro guardó después de abrirlo no se pisa ni se envía', async () => {
    const e = escenarioDeOrdenes();
    const { id, revision } = await crear(e);
    const guardada = await corregir(e, id, revision);

    await expect(corregir(e, id, revision)).rejects.toThrow('cambió');
    await expect(enviar(e, id, revision)).rejects.toThrow('cambió');
    await expect(enviar(e, id, guardada.revision)).resolves.toMatchObject({ estado: 'vigente', version: 1 });
  });

  it('lo que se abrió en borrador no corrige la orden que ya se envió', async () => {
    const e = escenarioDeOrdenes();
    const { id, revision } = await crear(e);
    await enviar(e, id, revision);

    await expect(corregir(e, id, revision)).rejects.toThrow('cambió');
    expect(e.memoria.fotos).toHaveLength(1);
  });

  it('el borrador se corrige sin rastro y se elimina con él', async () => {
    const e = escenarioDeOrdenes();
    const { id } = await crear(e);
    await corregir(e, id, 1);
    await new EliminarOrden(e.dependencias).ejecutar(e.operador, { ordenId: id, revision: 2 });

    expect(e.auditoria.acciones()).toEqual(['compras.ordenes:eliminar']);
    expect(e.memoria.ordenes.size).toBe(0);
  });

  it('cerrar y anular dejan rastro con el motivo y exigen la revisión que se vio', async () => {
    const e = escenarioDeOrdenes();
    const primera = await crear(e);
    const segunda = await crear(e);
    await enviar(e, primera.id);
    const cerrar = (revision: number) =>
      new CerrarOrden(e.dependencias).ejecutar(e.operador, { ordenId: primera.id, motivo: 'm', revision });
    const anular = (revision: number) =>
      new AnularOrden(e.dependencias).ejecutar(e.operador, { ordenId: segunda.id, motivo: 'n', revision });
    const eliminar = new EliminarOrden(e.dependencias);

    await expect(cerrar(1)).rejects.toThrow('cambió');
    await expect(anular(9)).rejects.toThrow('cambió');
    await expect(eliminar.ejecutar(e.operador, { ordenId: segunda.id, revision: 9 })).rejects.toThrow('cambió');
    expect([(await cerrar(2)).estado, (await anular(1)).estado]).toEqual(['cerrada', 'anulada']);
    expect(e.auditoria.acciones()).toEqual(['compras.ordenes:cerrar', 'compras.ordenes:anular']);
    expect(e.cancelados).toEqual(['La orden se cerró.', 'La orden se anuló.']);
  });

  it('corregir una enviada saca de la cola el correo de la versión anterior', async () => {
    const e = escenarioDeOrdenes();
    const { id } = await crear(e);
    await corregir(e, id, 1);
    await enviar(e, id, 2);

    expect(e.cancelados).toEqual([]);
    await corregir(e, id, 3);
    expect(e.cancelados).toEqual(['La orden se corrigió.']);
  });
});
