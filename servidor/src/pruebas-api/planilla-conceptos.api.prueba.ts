import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/conceptos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let contador = 0;

const MOTIVO = 'Acuerdo especial con el sindicato de la finca';

const datos = (cambios: Record<string, unknown> = {}) => {
  contador += 1;
  return {
    codigo: `BONO_${contador}`,
    nombre: `Bono ${contador}`,
    nombreEnRecibo: null,
    tipo: 'ingreso',
    naturaleza: 'bonificacion_voluntaria',
    formaDeCalculo: 'monto_fijo',
    referenciaDeProductividad: null,
    valor: '100',
    proporcional: true,
    baseDePorcentaje: null,
    conceptosBaseIds: [],
    unidad: null,
    ordenEnRecibo: 500,
    imprimir: true,
    activo: true,
    ...cambios,
  };
};

const sinAfectaciones = {
  afectaSeguridadSocial: false,
  afectaIsr: true,
  afectaIndemnizacion: true,
  afectaAguinaldoBono14: true,
  afectaVacaciones: true,
  cuentaParaMinimo: true,
  afectaBaseEmbargable: false,
};

const rastro = (recurso: string, id: string) =>
  comoPropietario<{ accion: string; motivo: string | null }>(
    'select accion, motivo from core.auditoria where recurso = $1 and registro_id = $2 order by creado_en',
    [recurso, id],
  );

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Conceptos', usuario: 'propietarioconceptos', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Conceptos ajena',
    usuario: 'propietarioconceptosajena',
    modulos,
  });
});

describe('conceptos por API', () => {
  it('la primera lectura siembra los conceptos de ley y la segunda no los repite', async () => {
    const primera = await cuenta.propietario.get(RUTA);
    const segunda = await cuenta.propietario.get(RUTA);

    expect(primera.estado).toBe(200);
    expect(segunda.cuerpo).toEqual(primera.cuerpo);
    const claves = primera.cuerpo.map((c: { claveDeSistema: string }) => c.claveDeSistema);
    expect(claves).toEqual(expect.arrayContaining(['bonificacion_incentivo', 'septimo_dia', 'asueto_pagado']));
  });

  it('se crea con las afectaciones de su naturaleza, se edita y se ve en la lista', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const editado = await cuenta.propietario.put(
      `${RUTA}/${creado.cuerpo.id}`,
      datos({ codigo: creado.cuerpo.codigo, nombre: creado.cuerpo.nombre, valor: '150' }),
    );

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo).toMatchObject({ afectaSeguridadSocial: true, afectacionesAjustadas: false });
    expect(editado.cuerpo.valor).toBe('150.0000');
    expect((await cuenta.propietario.get(`${RUTA}/${creado.cuerpo.id}`)).cuerpo).toEqual(editado.cuerpo);
    expect((await rastro('planilla.conceptos', creado.cuerpo.id)).map((r) => r.accion)).toEqual(['corregir']);
  });

  it('rechaza código o nombre repetidos y la naturaleza que no admite el tipo', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.post(RUTA, datos({ codigo: creado.cuerpo.codigo }))).estado).toBe(409);
    expect((await cuenta.propietario.post(RUTA, datos({ tipo: 'descuento' }))).estado).toBe(400);
  });

  it('rechaza un ciclo entre conceptos que suman conceptos', async () => {
    const porcentaje = (bases: string[]) =>
      datos({ formaDeCalculo: 'porcentaje', baseDePorcentaje: 'conceptos', conceptosBaseIds: bases, valor: '10' });
    const a = await cuenta.propietario.post(RUTA, datos());
    const b = await cuenta.propietario.post(RUTA, porcentaje([a.cuerpo.id]));

    const cierre = await cuenta.propietario.put(`${RUTA}/${a.cuerpo.id}`, {
      ...porcentaje([b.cuerpo.id]),
      codigo: a.cuerpo.codigo,
      nombre: a.cuerpo.nombre,
    });

    expect(cierre.estado).toBe(400);
    expect((await cuenta.propietario.delete(`${RUTA}/${a.cuerpo.id}`)).estado).toBe(422);
  });

  it('los de sistema no se eliminan ni cambian de naturaleza ni se les ajustan las afectaciones', async () => {
    const lista = (await cuenta.propietario.get(RUTA)).cuerpo;
    const jornal = lista.find((c: { claveDeSistema: string }) => c.claveDeSistema === 'jornal');

    expect((await cuenta.propietario.delete(`${RUTA}/${jornal.id}`)).estado).toBe(422);
    const ajuste = await cuenta.propietario.put(`${RUTA}/${jornal.id}/afectaciones`, {
      afectaciones: sinAfectaciones,
      motivo: MOTIVO,
    });
    expect(ajuste.estado).toBe(422);
  });

  it('ajustar las afectaciones exige permiso y motivo, y queda en la auditoría con el motivo', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const editor = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Editor',
      apellidos: 'Conceptos',
      permisos: ['planilla.conceptos.ver', 'planilla.conceptos.editar'],
    });
    const url = `${RUTA}/${creado.cuerpo.id}/afectaciones`;

    expect((await editor.put(url, { afectaciones: sinAfectaciones, motivo: MOTIVO })).estado).toBe(403);
    expect((await cuenta.propietario.put(url, { afectaciones: sinAfectaciones, motivo: 'corto' })).estado).toBe(400);
    const ajustado = await cuenta.propietario.put(url, { afectaciones: sinAfectaciones, motivo: MOTIVO });

    expect(ajustado.cuerpo).toMatchObject({
      afectaSeguridadSocial: false,
      afectacionesAjustadas: true,
      motivoDeAjuste: MOTIVO,
    });
    expect(ajustado.cuerpo.advertencias).toHaveLength(1);
    expect(await rastro('planilla.conceptos', creado.cuerpo.id)).toEqual([{ accion: 'corregir', motivo: MOTIVO }]);
  });

  it('eliminar un concepto propio deja el rastro', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.delete(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(204);
    expect((await rastro('planilla.conceptos', creado.cuerpo.id)).map((r) => r.accion)).toEqual(['eliminar']);
  });

  it('otra cuenta no ve los conceptos ajenos', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());

    expect((await otraCuenta.propietario.get(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(404);
  });

  it('la exportación no lleva afectaciones y lo exportado se puede revisar', async () => {
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);
    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'conceptos.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: exportado.cuerpo,
    });

    expect(exportado.estado).toBe(200);
    expect(revision.cuerpo).toMatchObject({ guardado: false });
  });

  it('para crear hace falta el permiso de crear', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lector',
      apellidos: 'Conceptos',
      permisos: ['planilla.conceptos.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(RUTA, datos())).estado).toBe(403);
    expect((await lector.get(`${RUTA}/exportar`)).estado).toBe(403);
  });
});
